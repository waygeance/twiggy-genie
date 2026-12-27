import { setTimeout } from 'node:timers/promises';
import OpenAI from 'openai';
import type { ChatCompletionMessageParam } from 'openai/resources/chat/completions';
import { StopResponse, voice, type llm } from '@livekit/agents';
import { openAiTools, runGenieTool } from '../services/genie/tools.js';
import { voiceEnv, voiceSettings } from './config.js';
import { ConfirmGate } from './confirm.js';
import { speak } from './speak.js';

// Cloudflare Workers AI through its OpenAI-compatible endpoint, the same model as the web Genie.
const client = new OpenAI({
  apiKey: voiceEnv.CLOUDFLARE_API_TOKEN,
  baseURL: `https://api.cloudflare.com/client/v4/accounts/${voiceEnv.CLOUDFLARE_ACCOUNT_ID}/ai/v1`,
});

type GenieUser = Parameters<typeof runGenieTool>[0];

// Answers each finished user turn with the Genie tool loop (the same tools and lib guardrails as chat and MCP), then speaks the reply.
export class GenieVoiceAgent extends voice.Agent {
  readonly history: ChatCompletionMessageParam[] = [];
  private gate = new ConfirmGate();
  private heard = false;

  constructor(private user: GenieUser, private systemPrompt: string) {
    super({ instructions: systemPrompt });
  }

  // Waits a moment for the user to speak first; if they stay silent, greets them.
  async greetIfSilent(seconds: number) {
    await setTimeout(seconds * 1000);
    if (this.heard || this.session.userState === 'speaking') return;
    this.history.push({ role: 'assistant', content: voiceSettings.openingLine });
    await speak(this.session, voiceSettings.openingLine);
  }

  override async onUserTurnCompleted(_chatCtx: llm.ChatContext, message: llm.ChatMessage) {
    const userText = message.textContent?.trim();
    if (!userText) throw new StopResponse();
    this.heard = true;
    try {
      this.gate.newTurn(userText);
      this.history.push({ role: 'user', content: userText });
      const reply = await this.reply();
      this.history.push({ role: 'assistant', content: reply });
      this.history.splice(0, Math.max(0, this.history.length - voiceSettings.historyLimit));
      await speak(this.session, reply);
    } catch (error) {
      console.error('[voice] turn failed', error);
      await speak(this.session, 'Sorry, main samajh nahi paaya. Ek baar phir se bolenge?');
    }
    throw new StopResponse();
  }

  // Tool loop: lets the model call Genie tools for a few rounds, then returns its spoken answer.
  private async reply() {
    const conversation: ChatCompletionMessageParam[] = [{ role: 'system', content: this.systemPrompt }, ...this.history];
    for (let round = 0; round < voiceSettings.maxToolRounds; round++) {
      const completion = await client.chat.completions.create({
        model: voiceEnv.CLOUDFLARE_AI_MODEL,
        messages: conversation,
        tools: openAiTools(),
        max_completion_tokens: 600,
      });
      const msg = completion.choices[0]?.message;
      const calls = msg?.tool_calls?.filter((call) => call.type === 'function');
      if (!msg) break;
      if (!calls?.length) return cleanForSpeech(msg.content ?? '') || 'Ji, bataiye.';

      // Workers AI rejects a null assistant content, which tool-call turns usually have.
      conversation.push({ role: 'assistant', content: msg.content ?? '', tool_calls: calls });
      for (const call of calls) {
        const content = await this.runTool(call.function.name, call.function.arguments);
        conversation.push({ role: 'tool', tool_call_id: call.id, content });
      }
    }
    conversation.push({ role: 'system', content: 'Tools are finished. Reply to the user now in 1-3 short spoken sentences.' });
    const final = await client.chat.completions.create({ model: voiceEnv.CLOUDFLARE_AI_MODEL, messages: conversation, max_completion_tokens: 300 });
    return cleanForSpeech(final.choices[0]?.message?.content ?? '') || 'Ji, bataiye.';
  }

  // Runs one tool; place_order goes through the spoken confirmation gate first, and its args come from the gate, not the model.
  private async runTool(name: string, rawArgs: string) {
    try {
      let args = JSON.parse(rawArgs || '{}') as Record<string, unknown>;
      if (name === 'place_order') {
        const check = this.gate.checkPlace();
        if (!check.ok) return JSON.stringify({ error: 'CONFIRMATION_REQUIRED', message: check.reason });
        args = check.args;
      }
      const result = await runGenieTool(this.user, name, args);
      if (name === 'preview_order') this.gate.previewed(result);
      if (name === 'place_order') this.gate.placed();
      return typeof result === 'string' ? result : JSON.stringify(result);
    } catch (error) {
      const e = error as { code?: string; message?: string };
      return JSON.stringify({ error: e.code ?? 'TOOL_FAILED', message: e.message ?? 'The tool failed.' });
    }
  }
}

// TTS reads symbols literally, so markdown and the rupee sign are turned into speech-friendly text.
function cleanForSpeech(text: string) {
  return text
    .replace(/<think>[\s\S]*?<\/think>/g, '')
    .replace(/[*_#`>|]/g, '')
    .replace(/₹\s?(\d[\d,]*)/g, '$1 rupees')
    .replace(/\s+/g, ' ')
    .trim();
}
