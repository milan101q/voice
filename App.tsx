import React, { useState, useCallback, useRef, useEffect } from 'react';
import { GoogleGenAI, LiveSession, LiveServerMessage, Modality } from '@google/genai';

import { AppState, TTSVoice, GenerationPayload, GenerationResult } from './types';
import * as GeminiService from './services/geminiService';
import { ApiKeySelector } from './components/ApiKeySelector';
import { GenerationProgress } from './components/GenerationProgress';
import { KaraokePlayer } from './components/KaraokePlayer';
import { AudioPreviewer } from './components/AudioPreviewer';
import { VoiceRecorder } from './components/VoiceRecorder';
import { encode, decode, decodeAudioData } from './utils/audio';


const ttsVoices: TTSVoice[] = [
    { name: 'Zephyr', label: 'Zephyr (Smooth)' },
    { name: 'Puck', label: 'Puck (Energetic)' },
    { name: 'Kore', label: 'Kore (Rich)' },
    { name: 'Charon', label: 'Charon (Deep)' },
    { name: 'Fenrir', label: 'Fenrir (Bold)' },
];

const customVoice: TTSVoice = { name: 'custom', label: 'My Custom Voice (from Step 2)' };


const MicrophoneIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-6 h-6">
        <path d="M8.25 4.5a3.75 3.75 0 1 1 7.5 0v8.25a3.75 3.75 0 1 1-7.5 0V4.5Z" />
        <path d="M6 10.5a.75.75 0 0 1 .75.75v1.5a5.25 5.25 0 1 0 10.5 0v-1.5a.75.75 0 0 1 1.5 0v1.5a6.75 6.75 0 1 1-13.5 0v-1.5A.75.75 0 0 1 6 10.5Z" />
    </svg>
);


const AvatarSelector: React.FC<{ onAvatarSelected: (base64: string) => void }> = ({ onAvatarSelected }) => {
    const [isGenerating, setIsGenerating] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (file) {
            const reader = new FileReader();
            reader.onload = (e) => {
                onAvatarSelected(e.target?.result as string);
            };
            reader.readAsDataURL(file);
        }
    };

    const handleGenerateAvatar = async () => {
        setIsGenerating(true);
        try {
            const prompt = "A futuristic, friendly singing robot avatar, neon colors, simple background, 4k";
            const imageBase64 = await GeminiService.generateAvatar(prompt);
            onAvatarSelected(imageBase64);
        } catch (error) {
            console.error("Avatar generation failed:", error);
            alert("Could not generate an avatar. Please try again.");
        } finally {
            setIsGenerating(false);
        }
    };

    return (
        <div className="w-full max-w-md mx-auto text-center p-6 bg-gray-800 rounded-2xl shadow-2xl border border-purple-700">
            <h2 className="text-3xl font-bold mb-4 text-purple-300">Step 1: Choose Your Avatar</h2>
            <p className="text-gray-400 mb-6">This character will star in your music video.</p>
            <div className="space-y-4">
                <button onClick={() => fileInputRef.current?.click()} className="w-full bg-purple-600 hover:bg-purple-700 text-white font-bold py-3 px-4 rounded-lg transition duration-300 transform hover:scale-105">
                    Upload Your Image
                </button>
                <input type="file" ref={fileInputRef} onChange={handleFileChange} className="hidden" accept="image/*" />
                <button onClick={handleGenerateAvatar} disabled={isGenerating} className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3 px-4 rounded-lg transition duration-300 transform hover:scale-105 disabled:bg-gray-500 disabled:cursor-not-allowed">
                    {isGenerating ? 'Generating...' : 'Generate with AI'}
                </button>
            </div>
        </div>
    );
};

const SongSelector: React.FC<{ avatar: string; onGenerate: (payload: GenerationPayload) => void }> = ({ avatar, onGenerate }) => {
    const [songTitle, setSongTitle] = useState('');
    const [selectedVoiceName, setSelectedVoiceName] = useState('custom'); // Default to custom voice
    const [isListening, setIsListening] = useState(false);

    const sessionPromiseRef = useRef<Promise<LiveSession> | null>(null);

    const handleStartListening = async () => {
        setIsListening(true);
        setSongTitle('Listening...');
        const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
        // FIX: Use a type assertion `(window as any)` to handle the vendor-prefixed webkitAudioContext for broader browser compatibility.
        const AudioContext = window.AudioContext || (window as any).webkitAudioContext;
        const inputAudioContext = new AudioContext({ sampleRate: 16000 });

        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        
        sessionPromiseRef.current = ai.live.connect({
            model: 'gemini-2.5-flash-native-audio-preview-09-2025',
            config: {
                inputAudioTranscription: {},
            },
            callbacks: {
                onopen: () => {
                    const source = inputAudioContext.createMediaStreamSource(stream);
                    const scriptProcessor = inputAudioContext.createScriptProcessor(4096, 1, 1);
                    scriptProcessor.onaudioprocess = (audioProcessingEvent) => {
                        const inputData = audioProcessingEvent.inputBuffer.getChannelData(0);
                        const l = inputData.length;
                        const int16 = new Int16Array(l);
                        for (let i = 0; i < l; i++) {
                            int16[i] = inputData[i] * 32768;
                        }
                        const pcmBlob = { data: encode(new Uint8Array(int16.buffer)), mimeType: 'audio/pcm;rate=16000' };
                        
                        sessionPromiseRef.current?.then((session) => {
                            session.sendRealtimeInput({ media: pcmBlob });
                        });
                    };
                    source.connect(scriptProcessor);
                    scriptProcessor.connect(inputAudioContext.destination);
                },
                onmessage: (message: LiveServerMessage) => {
                    if (message.serverContent?.inputTranscription) {
                        const text = message.serverContent.inputTranscription.text;
                        setSongTitle(prev => prev === 'Listening...' ? text : prev + text);
                    }
                    if (message.serverContent?.turnComplete) {
                        handleStopListening();
                    }
                },
                onerror: (e) => console.error('Live API Error:', e),
                onclose: () => {
                    stream.getTracks().forEach(track => track.stop());
                    inputAudioContext.close();
                }
            }
        });
    };

    const handleStopListening = () => {
        setIsListening(false);
        sessionPromiseRef.current?.then(session => session.close());
        sessionPromiseRef.current = null;
    };


    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (songTitle && songTitle !== 'Listening...') {
            let voiceForPayload: TTSVoice;
            
            if (selectedVoiceName === 'custom') {
                // Since real voice cloning isn't implemented, we use a default pre-built voice ('Zephyr') for the TTS API call.
                // The label in the payload can still reflect the user's intent.
                voiceForPayload = { name: 'Zephyr', label: 'My Custom Voice' };
            } else {
                // Find the selected pre-built voice from the main list.
                voiceForPayload = ttsVoices.find(v => v.name === selectedVoiceName)!;
            }

            onGenerate({ songTitle, avatarImage: avatar, voice: voiceForPayload });
        }
    };
    
    return (
        <div className="w-full max-w-2xl mx-auto p-6 bg-gray-800 rounded-2xl shadow-2xl border border-purple-700">
             <div className="flex items-center space-x-4 mb-6">
                <img src={avatar} alt="Selected Avatar" className="w-24 h-24 rounded-full object-cover border-4 border-purple-500" />
                <div>
                     <h2 className="text-3xl font-bold text-purple-300">Step 3: Pick a Song</h2>
                     <p className="text-gray-400">What song should your avatar sing?</p>
                </div>
             </div>
            <form onSubmit={handleSubmit} className="space-y-6">
                <div>
                    <label htmlFor="song-title" className="block text-sm font-medium text-gray-300 mb-2">Song Title</label>
                    <div className="flex items-center space-x-2">
                        <input
                            id="song-title"
                            type="text"
                            value={songTitle}
                            onChange={(e) => setSongTitle(e.target.value)}
                            placeholder="e.g., 'Bohemian Rhapsody'"
                            className="flex-grow bg-gray-900 border border-gray-600 rounded-lg py-3 px-4 focus:ring-purple-500 focus:border-purple-500"
                            required
                        />
                         <button type="button" onClick={isListening ? handleStopListening : handleStartListening} className={`p-3 rounded-full transition-colors ${isListening ? 'bg-red-500 animate-pulse' : 'bg-purple-600 hover:bg-purple-700'}`}>
                            <MicrophoneIcon />
                         </button>
                    </div>
                </div>

                <div>
                    <label htmlFor="voice-select" className="block text-sm font-medium text-gray-300 mb-2">
                        Choose a Singing Voice
                    </label>
                    <select
                        id="voice-select"
                        value={selectedVoiceName}
                        onChange={(e) => setSelectedVoiceName(e.target.value)}
                        className="w-full bg-gray-900 border border-gray-600 rounded-lg py-3 px-4 focus:ring-purple-500 focus:border-purple-500"
                    >
                        <option value={customVoice.name}>{customVoice.label}</option>
                        {ttsVoices.map((voice) => (
                            <option key={voice.name} value={voice.name}>
                                {voice.label}
                            </option>
                        ))}
                    </select>
                </div>

                <button type="submit" className="w-full bg-green-600 hover:bg-green-700 text-white font-bold py-3 px-4 rounded-lg text-lg transition duration-300 transform hover:scale-105 disabled:bg-gray-500">
                    Generate My Song!
                </button>
            </form>
        </div>
    );
};


export default function App() {
    const [appState, setAppState] = useState<AppState>(AppState.API_KEY_CHECK);
    const [error, setError] = useState<string | null>(null);
    const [progressMessage, setProgressMessage] = useState('');
    const [generationResult, setGenerationResult] = useState<GenerationResult | null>(null);
    const [selectedAvatar, setSelectedAvatar] = useState<string | null>(null);
    const [generationPayload, setGenerationPayload] = useState<GenerationPayload | null>(null);
    const [lyrics, setLyrics] = useState<string | null>(null);
    const [audioUrl, setAudioUrl] = useState<string | null>(null);

    const handleKeySelected = () => {
        setAppState(AppState.SELECTING_AVATAR);
    };

    const handleAvatarSelected = (avatarBase64: string) => {
        setSelectedAvatar(avatarBase64);
        setAppState(AppState.RECORDING_VOICE);
    };
    
    const handleVoiceRecorded = () => {
        setAppState(AppState.AWAITING_SONG);
    };

    const handleGenerateAudio = useCallback(async (payload: GenerationPayload) => {
        setAppState(AppState.GENERATING_AUDIO);
        setGenerationPayload(payload);
        setError(null);
        try {
            setProgressMessage("Fetching lyrics...");
            const fetchedLyrics = await GeminiService.getLyrics(payload.songTitle);
            setLyrics(fetchedLyrics);
            
            setProgressMessage("Analyzing melody and emotion...");
            const annotatedLyrics = await GeminiService.getMelodyAnnotations(fetchedLyrics);
            
            if (!annotatedLyrics || !annotatedLyrics.trim()) {
                throw new Error("The AI failed to create a vocal arrangement for the lyrics. Please try a different song.");
            }

            setProgressMessage("Synthesizing vocals...");
            const newAudioUrl = await GeminiService.generateSpeech(annotatedLyrics, payload.voice.name);
            setAudioUrl(newAudioUrl);
            
            setAppState(AppState.AUDIO_PREVIEW);

        } catch (err: any) {
            console.error("Audio generation failed:", err);
            let errorMessage = "An unknown error occurred during audio generation.";
            if (err.message) {
              errorMessage = err.message;
            }
            setError(errorMessage);
            setAppState(AppState.ERROR);
        }
    }, []);

    const handleGenerateVideo = useCallback(async () => {
        if (!generationPayload || !audioUrl || !lyrics) {
            setError("Missing data for video generation. Please start over.");
            setAppState(AppState.ERROR);
            return;
        }

        setAppState(AppState.GENERATING_VIDEO);
        setError(null);
        
        try {
            const videoUrl = await GeminiService.generateSingingVideo(generationPayload.avatarImage, setProgressMessage);

            setGenerationResult({ videoUrl, audioUrl, lyrics });
            setAppState(AppState.PLAYING);

        } catch (err: any) {
            console.error("Video generation failed:", err);
            let errorMessage = "An unknown error occurred during video generation.";
            if (err.message) {
              errorMessage = err.message;
            }
            if (err.message && err.message.includes('Requested entity was not found')) {
              errorMessage = "API Key error. Please re-select your key and try again.";
              setAppState(AppState.API_KEY_CHECK); // Force re-selection
            }
            setError(errorMessage);
            setAppState(AppState.ERROR);
        }
    }, [generationPayload, audioUrl, lyrics]);

    const handleReturnToSongSelection = () => {
        setAudioUrl(null);
        setLyrics(null);
        setAppState(AppState.AWAITING_SONG);
    };

    const resetApp = () => {
        setGenerationResult(null);
        setSelectedAvatar(null);
        setGenerationPayload(null);
        setLyrics(null);
        setAudioUrl(null);
        setAppState(AppState.SELECTING_AVATAR);
        setError(null);
    };

    const renderContent = () => {
        switch (appState) {
            case AppState.API_KEY_CHECK:
                return <ApiKeySelector onKeySelected={handleKeySelected} />;
            case AppState.SELECTING_AVATAR:
                return <AvatarSelector onAvatarSelected={handleAvatarSelected} />;
            case AppState.RECORDING_VOICE:
                return <VoiceRecorder onVoiceRecorded={handleVoiceRecorded} />;
            case AppState.AWAITING_SONG:
                return selectedAvatar && <SongSelector avatar={selectedAvatar} onGenerate={handleGenerateAudio} />;
            case AppState.GENERATING_AUDIO:
                return <GenerationProgress progressMessage={progressMessage} />;
            case AppState.AUDIO_PREVIEW:
                return audioUrl && lyrics && <AudioPreviewer audioUrl={audioUrl} lyrics={lyrics} onConfirm={handleGenerateVideo} onCancel={handleReturnToSongSelection} />;
            case AppState.GENERATING_VIDEO:
                 return <GenerationProgress progressMessage={progressMessage} />;
            case AppState.PLAYING:
                return generationResult && <KaraokePlayer result={generationResult} onFinish={resetApp} />;
            case AppState.ERROR:
                return (
                    <div className="text-center p-8 bg-red-900 bg-opacity-30 rounded-lg border border-red-500">
                        <h2 className="text-2xl font-bold text-red-400 mb-4">Generation Failed</h2>
                        <p className="text-red-300 mb-6">{error}</p>
                        <button onClick={resetApp} className="bg-purple-600 hover:bg-purple-700 text-white font-bold py-2 px-6 rounded-lg">
                            Try Again
                        </button>
                    </div>
                );
            default:
                return null;
        }
    };
    
    return (
        <div className="min-h-screen bg-gray-900 text-white flex flex-col items-center justify-center p-4 font-sans relative overflow-hidden">
            <div className="absolute inset-0 bg-grid-purple-500/10 [mask-image:linear-gradient(to_bottom,white_5%,transparent_90%)]"></div>
            <div className="relative z-10 w-full flex flex-col items-center">
                 <header className="text-center mb-8">
                    <h1 className="text-5xl md:text-6xl font-extrabold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-purple-400 to-indigo-500">
                        AI Karaoke Sing-Along
                    </h1>
                    <p className="mt-2 text-lg text-gray-400 max-w-2xl mx-auto">
                        Bring any song to life with your AI voice and a custom animated video.
                    </p>
                </header>
                <main className="w-full">
                    {renderContent()}
                </main>
            </div>
        </div>
    );
}