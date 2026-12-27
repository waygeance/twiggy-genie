import { voice } from '@livekit/agents';
import * as sarvam from '@livekit/agents-plugin-sarvam';
import * as silero from '@livekit/agents-plugin-silero';
import { voiceEnv, voiceSettings } from './config.js';

// Builds the ears and mouth: Silero VAD hears when the person speaks, Sarvam STT writes it down (Hinglish codemix), Sarvam TTS talks back.
// No LLM is attached here: GenieVoiceAgent answers each finished turn itself with the Genie tool loop, so guardrails stay in our code.
export async function createSession() {
  const { vad, stt, tts } = voiceSettings;
  return new voice.AgentSession({
    vad: await silero.VAD.load({
      forceCPU: true,
      activationThreshold: vad.activationThreshold,
      minSpeechDuration: vad.minSpeechDuration,
      minSilenceDuration: vad.minSilenceDuration,
    }),
    stt: new sarvam.STT({
      apiKey: voiceEnv.SARVAM_API_KEY,
      model: stt.model,
      languageCode: stt.languageCode,
      mode: stt.mode,
      highVadSensitivity: stt.highVadSensitivity,
    } as ConstructorParameters<typeof sarvam.STT>[0]),
    // The plugin's option types are narrower than what Sarvam accepts, so the options object is cast.
    tts: new sarvam.TTS({
      apiKey: voiceEnv.SARVAM_API_KEY,
      model: tts.model,
      speaker: voiceEnv.SARVAM_TTS_SPEAKER,
      targetLanguageCode: tts.targetLanguageCode,
      pace: tts.pace,
      temperature: tts.temperature,
    } as ConstructorParameters<typeof sarvam.TTS>[0]),
    turnHandling: {
      endpointing: { minDelay: voiceSettings.endpointingMinDelay },
      interruption: { enabled: true, mode: 'vad', minDuration: 400, minWords: 0, resumeFalseInterruption: false },
    },
  } as ConstructorParameters<typeof voice.AgentSession>[0]);
}
