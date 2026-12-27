// Spoken confirmation gate, in code: place_order only runs when the user said yes in the turn right after a preview.
// Above ₹2,000 it needs a second yes, and only then is highValueAcknowledged sent to placeOrder.

const YES = /\b(yes|yeah|yep|yup|sure|ok|okay|confirm|confirmed|go ahead|place it|haan|haa|han|ha ji|haan ji|ji haan|theek hai|thik hai|kar do|kardo|karo|chalo|bilkul|done)\b/i;
const NO = /\b(no|nope|nahi|nahin|mat|cancel|ruko|wait|ruk)\b/i;

export function isYes(text: string) {
  return YES.test(text) && !NO.test(text);
}

type Preview = { confirmationId: string; highValue: boolean; yesCount: number; turn: number };

export class ConfirmGate {
  private preview: Preview | null = null;
  private turn = 0;

  // Called at the start of every user turn with what they said.
  newTurn(userText: string) {
    this.turn++;
    if (!this.preview) return;
    if (isYes(userText) && this.preview.turn === this.turn - 1) {
      this.preview.yesCount++;
      this.preview.turn = this.turn;
    } else if (this.preview.turn < this.turn) {
      // Anything other than an immediate yes means the user is still editing, so the old preview no longer counts.
      this.preview = null;
    }
  }

  // Remembers a preview_order result.
  previewed(result: unknown) {
    const r = result as { confirmationId?: string; requiresHighValueConfirmation?: boolean } | null;
    if (!r?.confirmationId) return;
    this.preview = { confirmationId: r.confirmationId, highValue: !!r.requiresHighValueConfirmation, yesCount: 0, turn: this.turn };
  }

  // Decides whether place_order may run now; returns the args to send, or the reason it may not.
  checkPlace(): { ok: true; args: { confirmationId: string; highValueAcknowledged?: boolean } } | { ok: false; reason: string } {
    const p = this.preview;
    if (!p) return { ok: false, reason: 'No current preview. Call preview_order, read it out, and ask the user to confirm.' };
    if (p.yesCount < 1) return { ok: false, reason: 'The user has not said yes to this preview yet. Read the preview out and ask "Order kar doon?".' };
    if (p.highValue && p.yesCount < 2) return { ok: false, reason: 'The total is above 2000 rupees. Tell the user and ask for a second explicit yes.' };
    return { ok: true, args: { confirmationId: p.confirmationId, ...(p.highValue ? { highValueAcknowledged: true } : {}) } };
  }

  placed() {
    this.preview = null;
  }
}
