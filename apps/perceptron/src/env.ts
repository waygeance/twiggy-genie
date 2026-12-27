import dotenv from 'dotenv';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

dotenv.config({ path: resolve(dirname(fileURLToPath(import.meta.url)), '../../../.env') });

export const env = {
  NODE_ENV: process.env.NODE_ENV as string,
  PERCEPTRON_PORT: process.env.PERCEPTRON_PORT ?? '4030',
  DB_URL: process.env.DB_URL as string,
  DB_NAME: process.env.DB_NAME ?? 'twiggy',
  JWT_SECRET: process.env.JWT_SECRET as string,
  GENIE_UI_URL: process.env.GENIE_UI_URL ?? 'http://localhost:5173',
  CLOUDFLARE_ACCOUNT_ID: process.env.CLOUDFLARE_ACCOUNT_ID as string,
  CLOUDFLARE_API_TOKEN: process.env.CLOUDFLARE_API_TOKEN as string,
  CLOUDFLARE_AI_MODEL: process.env.CLOUDFLARE_AI_MODEL ?? '@cf/meta/llama-3.3-70b-instruct-fp8-fast',
  // USD per million tokens, used by the evals to estimate cost (Workers AI llama-3.3-70b-fp8-fast list price).
  AI_INPUT_USD_PER_M: Number(process.env.AI_INPUT_USD_PER_M ?? 0.29),
  AI_OUTPUT_USD_PER_M: Number(process.env.AI_OUTPUT_USD_PER_M ?? 2.25),
  LIVEKIT_URL: process.env.LIVEKIT_URL as string,
  LIVEKIT_API_KEY: process.env.LIVEKIT_API_KEY as string,
  LIVEKIT_API_SECRET: process.env.LIVEKIT_API_SECRET as string,
  SARVAM_API_KEY: process.env.SARVAM_API_KEY as string,
  SARVAM_TTS_SPEAKER: process.env.SARVAM_TTS_SPEAKER as string,
};
