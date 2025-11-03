
import React, { useState, useEffect } from 'react';

interface ApiKeySelectorProps {
  onKeySelected: () => void;
}

// FIX: Removed declare global to avoid type conflicts with other potential declarations of window.aistudio.
// The properties will be accessed using a type assertion `(window as any)`.

export const ApiKeySelector: React.FC<ApiKeySelectorProps> = ({ onKeySelected }) => {
  const [showSelector, setShowSelector] = useState(false);

  useEffect(() => {
    const checkKey = async () => {
      // FIX: Use `(window as any)` to safely access aistudio without a conflicting global type declaration.
      if ((window as any).aistudio) {
        const hasKey = await (window as any).aistudio.hasSelectedApiKey();
        if (!hasKey) {
          setShowSelector(true);
        } else {
          onKeySelected();
        }
      } else {
        // Fallback for environments where aistudio is not available
        console.warn("aistudio context not found. Assuming API key is set.");
        onKeySelected();
      }
    };
    checkKey();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSelectKey = async () => {
    try {
      // FIX: Use `(window as any)` to call the API key selector function.
      await (window as any).aistudio.openSelectKey();
      // Assume success and proceed. The service calls will fail if the key is invalid.
      setShowSelector(false);
      onKeySelected();
    } catch (error) {
      console.error("Error opening API key selector:", error);
    }
  };

  if (!showSelector) {
    return null;
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-70 flex items-center justify-center z-50">
      <div className="bg-gray-800 p-8 rounded-lg shadow-2xl max-w-md text-center border border-purple-500">
        <h2 className="text-2xl font-bold mb-4 text-purple-300">API Key Required for Video Generation</h2>
        <p className="mb-6 text-gray-300">
          This app uses the Veo video generation model, which requires you to select your own API key.
          Your key is used only for your session and is not stored.
        </p>
        <button
          onClick={handleSelectKey}
          className="w-full bg-purple-600 hover:bg-purple-700 text-white font-bold py-3 px-4 rounded-lg transition duration-300 transform hover:scale-105"
        >
          Select API Key
        </button>
        <p className="mt-4 text-xs text-gray-400">
          For more information on billing, please visit the{' '}
          <a
            href="https://ai.google.dev/gemini-api/docs/billing"
            target="_blank"
            rel="noopener noreferrer"
            className="text-purple-400 hover:underline"
          >
            official documentation
          </a>.
        </p>
      </div>
    </div>
  );
};
