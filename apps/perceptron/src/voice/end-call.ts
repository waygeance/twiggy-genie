import { voice, type JobContext } from '@livekit/agents';

// When the session closes or a provider fails, shut the job down so the worker frees the slot.
export function endCall(ctx: JobContext, session: voice.AgentSession) {
  session.on(voice.AgentSessionEventTypes.Close, () => ctx.shutdown('Call ended'));
  session.on(voice.AgentSessionEventTypes.Error, ({ error }) => {
    console.error('[voice] provider error', error);
    ctx.shutdown('Voice provider failed');
  });
}
