
import React from 'react';

interface GenerationProgressProps {
  progressMessage: string;
}

const loadingSteps = [
    "Warming up the vocal cords...",
    "Finding the perfect key...",
    "Transcribing the melody...",
    "Tuning the AI voice...",
    "Directing the music video...",
    "Finalizing the master track...",
];

export const GenerationProgress: React.FC<GenerationProgressProps> = ({ progressMessage }) => {
    const [stepIndex, setStepIndex] = React.useState(0);

    React.useEffect(() => {
        const interval = setInterval(() => {
            setStepIndex((prev) => (prev + 1) % loadingSteps.length);
        }, 3000);
        return () => clearInterval(interval);
    }, []);

    return (
        <div className="fixed inset-0 bg-black bg-opacity-80 backdrop-blur-sm flex flex-col items-center justify-center z-40 space-y-8">
            <div className="w-24 h-24 border-8 border-dashed rounded-full animate-spin border-purple-500"></div>
            <div className="text-center">
                <h2 className="text-3xl font-bold text-purple-300 mb-2">Creating Your Masterpiece</h2>
                <p className="text-lg text-gray-300 px-4">{progressMessage}</p>
                <p className="text-md text-gray-400 mt-4 animate-pulse">{loadingSteps[stepIndex]}</p>
            </div>
        </div>
    );
};
