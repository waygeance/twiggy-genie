import '../env.js';
import OpenAI from 'openai';

// One LLM client for Genie (web) and the voice agent. LLM_PROVIDER picks the backend:
// 'sarvam' (default when SARVAM_API_KEY is set; Hinglish-native, OpenAI-compatible with tool calling)
// or 'cloudflare' (Workers AI). Both speak the OpenAI chat-completions API.
const provider = (process.env.LLM_PROVIDER ?? (process.env.SARVAM_API_KEY ? 'sarvam' : 'cloudflare')).toLowerCase();

export const llmProvider = provider;
export const llmModel =
  provider === 'sarvam'
    ? (process.env.SARVAM_LLM_MODEL ?? 'sarvam-105b-conversations')
    : (process.env.CLOUDFLARE_AI_MODEL as string);

export const llmClient =
  provider === 'sarvam'
    ? new OpenAI({
        apiKey: process.env.SARVAM_API_KEY as string,
        baseURL: 'https://api.sarvam.ai/v1',
        defaultHeaders: { 'api-subscription-key': process.env.SARVAM_API_KEY as string },
      })
    : new OpenAI({
        apiKey: process.env.CLOUDFLARE_API_TOKEN as string,
        baseURL: `https://api.cloudflare.com/client/v4/accounts/${process.env.CLOUDFLARE_ACCOUNT_ID}/ai/v1`,
      });
