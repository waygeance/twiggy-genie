import { fileURLToPath } from 'node:url';
import { ServerOptions, cli, defineAgent, type JobContext } from '@livekit/agents';
import { connectDB, User } from './deps.js';
import { voiceEnv } from './config.js';
import { endCall } from './end-call.js';
import { buildVoicePrompt } from './prompt.js';
import { createSession } from './session.js';
import { GenieVoiceAgent } from './user-turn.js';

// Reads the Twiggy user id from the participant's token metadata ({"userId": "..."}, set by POST /api/voice/token).
function userIdOf(metadata: string | undefined) {
  try {
    return (JSON.parse(metadata || '{}') as { userId?: string }).userId;
  } catch {
    return undefined;
  }
}

/*
 * Joins the user's room, loads their profile from the token metadata, and runs Genie by voice
 * (Silero VAD + Sarvam Hinglish STT/TTS, Workers AI tool loop over the same Genie tools and guardrails).
 */
async function runVoiceAgent(ctx: JobContext) {
  await connectDB();
  await ctx.connect();
  const participant = await ctx.waitForParticipant();
  const userId = userIdOf(participant.metadata);
  const user = userId ? await User.findById(userId) : null;
  if (!user) {
    console.error('[voice] no Twiggy user on participant', participant.identity);
    ctx.shutdown('Unknown user');
    return;
  }

  const session = await createSession();
  endCall(ctx, session);
  const prompt = buildVoicePrompt(user.name, user.diet, user.allergens ?? [], user.defaultBudget, user.address?.city ?? '');
  const agent = new GenieVoiceAgent(user as never, prompt);
  await session.start({ agent, room: ctx.room, inputOptions: { participantIdentity: participant.identity } });
  await agent.greetIfSilent(1.5);
}

export default defineAgent({ entry: runVoiceAgent });

// Starts the worker when this file is run directly: `pnpm --filter perceptron workers`.
// No agentName, so LiveKit dispatches the worker to every new room automatically.
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  cli.runApp(new ServerOptions({
    agent: fileURLToPath(import.meta.url),
    wsURL: voiceEnv.LIVEKIT_URL,
    apiKey: voiceEnv.LIVEKIT_API_KEY,
    apiSecret: voiceEnv.LIVEKIT_API_SECRET,
  }));
}
