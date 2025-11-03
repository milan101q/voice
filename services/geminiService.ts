import { GoogleGenAI, Type, Modality } from "@google/genai";

// Helper to create a new AI client instance.
// This is important for Veo to ensure the latest API key is used.
const getAIClient = () => new GoogleGenAI({ apiKey: process.env.API_KEY });

/**
 * Fetches lyrics for a given song title using Google Search grounding.
 */
export const getLyrics = async (songTitle: string) => {
  const ai = getAIClient();
  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash",
    contents: `Find the full lyrics for the song "${songTitle}".`,
    config: {
      tools: [{ googleSearch: {} }],
    },
  });
  return response.text;
};

/**
 * Analyzes lyrics and adds prosodic annotations for more expressive TTS.
 * Uses gemini-2.5-pro with thinking mode for complex analysis.
 */
export const getMelodyAnnotations = async (lyrics: string) => {
  const ai = getAIClient();
    const revisedPrompt = `
    Your task is to prepare song lyrics for a text-to-speech (TTS) engine to make the delivery more expressive and song-like.
    Do not use any special characters, markdown, or SSML tags. Your output must be a single block of plain text.
    For each line or phrase, add a short, simple instruction at the beginning to guide the emotional tone, pace, and delivery.
    
    Example:
    Original Lyric: "And I will always love you"
    Processed for TTS: "Tenderly and with a rising pitch, I will always love you"

    Use simple, natural language cues. Here are the lyrics to process:
    ---
    ${lyrics}
  `;

  const response = await ai.models.generateContent({
    model: "gemini-2.5-pro",
    contents: revisedPrompt,
    config: {
      thinkingConfig: { thinkingBudget: 32768 },
    },
  });
  return response.text;
};

/**
 * Generates speech from text using a specified voice.
 */
export const generateSpeech = async (annotatedLyrics: string, voiceName: string) => {
  const ai = getAIClient();
  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash-preview-tts",
    contents: [{ parts: [{ text: annotatedLyrics }] }],
    config: {
      responseModalities: [Modality.AUDIO],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName: voiceName },
        },
      },
    },
  });
  const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
  if (!base64Audio) {
    console.error("TTS Response was empty. Full response:", JSON.stringify(response, null, 2));
    throw new Error("Audio generation failed.");
  }
  return `data:audio/wav;base64,${base64Audio}`;
};

/**
 * Generates an avatar image from a text prompt.
 */
export const generateAvatar = async (prompt: string) => {
    const ai = getAIClient();
    const response = await ai.models.generateImages({
        model: 'imagen-4.0-generate-001',
        prompt: prompt,
        config: {
          numberOfImages: 1,
          outputMimeType: 'image/jpeg',
          aspectRatio: '1:1',
        },
    });

    const base64ImageBytes = response.generatedImages[0].image.imageBytes;
    if (!base64ImageBytes) {
        throw new Error("Avatar generation failed.");
    }
    return `data:image/jpeg;base64,${base64ImageBytes}`;
}

/**
 * Generates a video of a character singing, using a start image.
 */
export const generateSingingVideo = async (avatarImageBase64: string, onProgress: (message: string) => void) => {
    const ai = getAIClient();
    const base64Data = avatarImageBase64.split(',')[1];

    onProgress("Initializing video generation with Veo...");
    let operation = await ai.models.generateVideos({
        model: 'veo-3.1-fast-generate-preview',
        prompt: 'Animate this character to look like they are singing expressively. Their lips should sync with audio and their head should move naturally.',
        image: {
            imageBytes: base64Data,
            mimeType: 'image/jpeg',
        },
        config: {
            numberOfVideos: 1,
            resolution: '720p',
            aspectRatio: '16:9'
        }
    });

    onProgress("Video processing... This may take a few minutes.");
    while (!operation.done) {
        await new Promise(resolve => setTimeout(resolve, 10000));
        onProgress("Checking video status...");
        operation = await ai.operations.getVideosOperation({ operation: operation });
    }

    const downloadLink = operation.response?.generatedVideos?.[0]?.video?.uri;
    if (!downloadLink) {
        throw new Error("Video generation failed to return a download link.");
    }

    onProgress("Fetching generated video...");
    const videoResponse = await fetch(`${downloadLink}&key=${process.env.API_KEY}`);
    if (!videoResponse.ok) {
        throw new Error("Failed to download the generated video.");
    }

    const videoBlob = await videoResponse.blob();
    return URL.createObjectURL(videoBlob);
}