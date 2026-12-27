import { config } from 'dotenv';
import { fileURLToPath } from 'node:url';

// The voice worker is its own process, so it loads the root .env itself (apps/perceptron/src/voice -> repo root).
config({ path: fileURLToPath(new URL('../../../../.env', import.meta.url)), quiet: true });

export const voiceEnv = {
  DB_URL: process.env.DB_URL as string,
  DB_NAME: process.env.DB_NAME || 'twiggy',
  LIVEKIT_URL: process.env.LIVEKIT_URL as string,
  LIVEKIT_API_KEY: process.env.LIVEKIT_API_KEY as string,
  LIVEKIT_API_SECRET: process.env.LIVEKIT_API_SECRET as string,
  SARVAM_API_KEY: process.env.SARVAM_API_KEY as string,
  SARVAM_TTS_SPEAKER: process.env.SARVAM_TTS_SPEAKER || 'shubh',
  CLOUDFLARE_ACCOUNT_ID: process.env.CLOUDFLARE_ACCOUNT_ID as string,
  CLOUDFLARE_API_TOKEN: process.env.CLOUDFLARE_API_TOKEN as string,
  CLOUDFLARE_AI_MODEL: process.env.CLOUDFLARE_AI_MODEL as string,
};

// Hinglish settings: Sarvam STT in codemix mode writes Hindi and English mixed in one sentence; the voice speaks en-IN.
export const voiceSettings = {
  stt: { model: 'saaras:v3', languageCode: 'unknown', mode: 'codemix', highVadSensitivity: false },
  tts: { model: 'bulbul:v3', targetLanguageCode: 'en-IN', pace: 1, temperature: 0.6 },
  vad: { activationThreshold: 0.5, minSpeechDuration: 50, minSilenceDuration: 550 },
  endpointingMinDelay: 500,
  maxToolRounds: 5,
  historyLimit: 30,
  openingLine: 'Namaste! Main Genie hoon, Twiggy se. Aaj kya khaana mangwaana hai?',
};
