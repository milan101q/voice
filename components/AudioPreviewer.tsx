import React from 'react';

interface AudioPreviewerProps {
  audioUrl: string;
  lyrics: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export const AudioPreviewer: React.FC<AudioPreviewerProps> = ({ audioUrl, lyrics, onConfirm, onCancel }) => {
  return (
    <div className="w-full max-w-2xl mx-auto p-6 bg-gray-800 rounded-2xl shadow-2xl border border-purple-700">
      <h2 className="text-3xl font-bold text-center mb-4 text-purple-300">Step 4: Preview Your AI Vocals</h2>
      <p className="text-gray-400 text-center mb-6">Listen to the generated audio. If you like it, proceed to create the video!</p>

      <div className="mb-6">
        <audio src={audioUrl} controls className="w-full" />
      </div>

      <div className="bg-gray-900 p-4 rounded-lg max-h-60 overflow-y-auto border border-gray-700 mb-6">
        <h3 className="text-xl font-semibold mb-2 text-purple-400">Lyrics</h3>
        <p className="text-gray-300 whitespace-pre-wrap leading-relaxed">
          {lyrics}
        </p>
      </div>

      <div className="flex justify-center space-x-4">
        <button
          onClick={onCancel}
          className="bg-gray-600 hover:bg-gray-700 text-white font-bold py-3 px-8 rounded-full transition duration-300 transform hover:scale-105"
        >
          Go Back
        </button>
        <button
          onClick={onConfirm}
          className="bg-green-600 hover:bg-green-700 text-white font-bold py-3 px-8 rounded-full transition duration-300 transform hover:scale-105"
        >
          ✨ Generate Video
        </button>
      </div>
    </div>
  );
};