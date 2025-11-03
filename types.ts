export enum AppState {
  API_KEY_CHECK,
  SELECTING_AVATAR,
  RECORDING_VOICE,
  AWAITING_SONG,
  GENERATING_AUDIO,
  AUDIO_PREVIEW,
  GENERATING_VIDEO,
  PLAYING,
  ERROR,
}

export interface TTSVoice {
  name: string;
  label: string;
}

export interface GenerationPayload {
  songTitle: string;
  avatarImage: string; // base64
  voice: TTSVoice;
}

export interface GenerationResult {
  videoUrl: string;
  audioUrl: string;
  lyrics: string;
}