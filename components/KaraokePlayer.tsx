import React, { useRef, useEffect } from 'react';
import { GenerationResult } from '../types';

interface KaraokePlayerProps {
  result: GenerationResult;
  onFinish: () => void;
}

export const KaraokePlayer: React.FC<KaraokePlayerProps> = ({ result, onFinish }) => {
  const audioRef = useRef<HTMLAudioElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const audio = audioRef.current;
    const video = videoRef.current;

    const syncPlayback = () => {
      if (audio && video) {
        video.play();
        audio.play();
      }
    };
    
    // Attempt to start playback when component mounts and data is ready
    syncPlayback();
    
    return () => {
        if(audio) audio.pause();
        if(video) video.pause();
    }

  }, [result]);

  return (
    <div className="w-full max-w-4xl mx-auto p-4 md:p-6 bg-gray-800 rounded-2xl shadow-2xl border border-purple-700">
      <h2 className="text-3xl font-bold text-center mb-4 text-purple-300">Step 5: Your Performance is Ready!</h2>
      <div className="aspect-video bg-black rounded-lg overflow-hidden mb-6 shadow-lg">
        <video
          ref={videoRef}
          src={result.videoUrl}
          muted
          loop
          className="w-full h-full object-cover"
        />
        <audio ref={audioRef} src={result.audioUrl} />
      </div>

      <div className="bg-gray-900 p-4 rounded-lg max-h-60 overflow-y-auto border border-gray-700">
        <h3 className="text-xl font-semibold mb-2 text-purple-400">Lyrics</h3>
        <p className="text-gray-300 whitespace-pre-wrap leading-relaxed">
          {result.lyrics}
        </p>
      </div>

      <div className="mt-6 text-center">
        <button
          onClick={onFinish}
          className="bg-purple-600 hover:bg-purple-700 text-white font-bold py-3 px-8 rounded-full transition duration-300 transform hover:scale-105"
        >
          Create Another Song
        </button>
      </div>
    </div>
  );
};