import React, { useState, useRef, useEffect } from 'react';

interface VoiceRecorderProps {
  onVoiceRecorded: () => void;
}

type RecordingStatus = 'idle' | 'recording' | 'finished' | 'error';

const RecordIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-8 h-8">
        <path fillRule="evenodd" d="M8.25 4.5a3.75 3.75 0 1 1 7.5 0v8.25a3.75 3.75 0 1 1-7.5 0V4.5Z" clipRule="evenodd" />
        <path d="M6 10.5a.75.75 0 0 1 .75.75v1.5a5.25 5.25 0 1 0 10.5 0v-1.5a.75.75 0 0 1 1.5 0v1.5a6.75 6.75 0 1 1-13.5 0v-1.5A.75.75 0 0 1 6 10.5Z" />
    </svg>
);

const StopIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-8 h-8">
        <path fillRule="evenodd" d="M4.5 7.5a3 3 0 0 1 3-3h9a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3h-9a3 3 0 0 1-3-3v-9Z" clipRule="evenodd" />
    </svg>
);


export const VoiceRecorder: React.FC<VoiceRecorderProps> = ({ onVoiceRecorded }) => {
    const [status, setStatus] = useState<RecordingStatus>('idle');
    const [audioUrl, setAudioUrl] = useState<string | null>(null);
    const mediaRecorderRef = useRef<MediaRecorder | null>(null);
    const audioChunksRef = useRef<Blob[]>([]);

    const handleStartRecording = async () => {
        setStatus('recording');
        audioChunksRef.current = [];
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            mediaRecorderRef.current = new MediaRecorder(stream);
            mediaRecorderRef.current.ondataavailable = (event) => {
                audioChunksRef.current.push(event.data);
            };
            mediaRecorderRef.current.onstop = () => {
                const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/wav' });
                const url = URL.createObjectURL(audioBlob);
                setAudioUrl(url);
                setStatus('finished');
                stream.getTracks().forEach(track => track.stop());
            };
            mediaRecorderRef.current.start();
        } catch (error) {
            console.error("Error accessing microphone:", error);
            setStatus('error');
        }
    };

    const handleStopRecording = () => {
        if (mediaRecorderRef.current && status === 'recording') {
            mediaRecorderRef.current.stop();
        }
    };

    const handleConfirm = () => {
        // Here you would typically upload the audio blob to a server
        // to create a voice embedding. For this demo, we'll just proceed.
        onVoiceRecorded();
    };

    const handleReset = () => {
        setStatus('idle');
        setAudioUrl(null);
        audioChunksRef.current = [];
    }

    return (
        <div className="w-full max-w-md mx-auto p-6 bg-gray-800 rounded-2xl shadow-2xl border border-purple-700 text-center">
            <h2 className="text-3xl font-bold mb-4 text-purple-300">Step 2: Create Your Voice Profile</h2>
            <p className="text-gray-400 mb-6">Record a short sample. This will be used to create your unique AI singing voice.</p>
            
            {status === 'error' && (
                <div className="p-4 mb-4 text-sm text-red-400 bg-red-900 bg-opacity-30 rounded-lg" role="alert">
                    Could not access microphone. Please check your browser permissions and try again.
                </div>
            )}

            <div className="my-8 flex justify-center items-center h-24">
                {status === 'idle' && (
                    <button onClick={handleStartRecording} className="p-6 bg-green-600 rounded-full text-white hover:bg-green-700 transition-all transform hover:scale-110">
                        <RecordIcon />
                    </button>
                )}
                {status === 'recording' && (
                    <button onClick={handleStopRecording} className="p-6 bg-red-600 rounded-full text-white animate-pulse transition-all transform hover:scale-110">
                        <StopIcon />
                    </button>
                )}
                {status === 'finished' && audioUrl && (
                    <audio src={audioUrl} controls className="w-full" />
                )}
            </div>

            {status === 'finished' ? (
                <div className="flex justify-center space-x-4">
                    <button onClick={handleReset} className="bg-gray-600 hover:bg-gray-700 text-white font-bold py-3 px-6 rounded-full transition duration-300">
                        Record Again
                    </button>
                    <button onClick={handleConfirm} className="bg-purple-600 hover:bg-purple-700 text-white font-bold py-3 px-6 rounded-full transition duration-300 transform hover:scale-105">
                        Confirm Voice
                    </button>
                </div>
            ) : (
                 <p className="text-gray-500 text-sm h-10">
                    {status === 'recording' ? 'Recording... Click stop when you are done.' : 'Click the button to start recording.'}
                </p>
            )}
        </div>
    );
};