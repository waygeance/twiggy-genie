import type { voice } from '@livekit/agents';

// Plays text through Sarvam TTS and waits until it has finished, throwing if the speech failed.
export async function speak(session: voice.AgentSession, text: string) {
  const speech = session.say(text);
  await speech.waitForPlayout();
  const error = speech.exception();
  if (error !== undefined) throw error;
}
