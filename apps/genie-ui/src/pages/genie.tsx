import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { ArrowUp, Check, Mic, Pencil, ShieldCheck, Sparkles, Square, TriangleAlert } from 'lucide-react'
import { toast } from 'sonner'
import { env } from '@/env'
import { commerce, postSSE } from '@/lib/api'
import { inr, type Cart } from '@/lib/types'
import { cn } from '@/lib/utils'
import { useSession } from '@/hooks/use-session'
import { TwiggyMark } from '@/components/brand'
import { PageHeader } from '@/components/layout/page-header'
import { CartPanel } from '@/components/genie/cart-panel'
import { OrderTracker } from '@/components/genie/order-tracker'
import { ToolTrace, type ToolStep } from '@/components/genie/tool-trace'
import { VoicePanel } from '@/components/genie/voice-panel'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'

type Preview = { confirmationId?: string; total?: number; subtotal?: number; deliveryFee?: number; etaMinutes?: number; requiresHighValueConfirmation?: boolean; overBudget?: boolean; warnings?: string[] }
type Msg = { id: string; role: 'user' | 'assistant'; content: string; tools: ToolStep[]; preview?: Preview; orderId?: string; streaming?: boolean }

const SUGGESTIONS = [
  'Something spicy and veg under ₹300, fast',
  'Kuch halka sa dinner, 30 min mein',
  'Order my usual from last time',
  'Best biryani near me with 4+ rating',
]
const uid = () => Math.random().toString(36).slice(2)
const obj = (d: unknown) => (d && typeof d === 'object' ? (d as Record<string, unknown>) : {})

function extractOrderId(r: unknown): string | undefined {
  const o = obj(r); const inner = obj(o.order ?? o.structuredContent)
  const id = (o.orderId ?? o._id ?? inner._id ?? inner.orderId) as string | undefined
  return typeof id === 'string' && id.startsWith('ord_') ? id : undefined
}

export default function GeniePage() {
  const { user } = useSession()
  const [msgs, setMsgs] = useState<Msg[]>([])
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [cart, setCart] = useState<Cart | null>(null)
  const [voice, setVoice] = useState(false)
  const sessionId = useRef<string | undefined>(undefined)
  const abort = useRef<AbortController | null>(null)
  const endRef = useRef<HTMLDivElement>(null)

  const loadCart = useCallback(() => commerce<{ cart?: Cart } & Cart>('/api/cart').then((r) => setCart(r.cart ?? r)).catch(() => {}), [])
  useEffect(() => { void loadCart() }, [loadCart])
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth' }) }, [msgs])

  const patch = (id: string, fn: (m: Msg) => Msg) => setMsgs((all) => all.map((m) => (m.id === id ? fn(m) : m)))

  async function send(text: string) {
    text = text.trim()
    if (!text || busy) return
    setInput('')
    const aid = uid()
    setMsgs((m) => [...m.map((x) => ({ ...x, preview: undefined })), { id: uid(), role: 'user', content: text, tools: [] }, { id: aid, role: 'assistant', content: '', tools: [], streaming: true }])
    setBusy(true)
    const ac = new AbortController(); abort.current = ac
    try {
      await postSSE(`${env.apiUrl}/api/genie/chat`, { message: text, sessionId: sessionId.current }, (event, data) => {
        const d = obj(data)
        switch (event) {
          case 'token': {
            const t = typeof data === 'string' ? data : ((d.text ?? d.delta ?? d.token ?? d.content ?? '') as string)
            patch(aid, (m) => ({ ...m, content: m.content + t })); break
          }
          case 'tool_call': {
            const id = String(d.id ?? d.callId ?? uid())
            patch(aid, (m) => ({ ...m, tools: [...m.tools, { id, name: String(d.name ?? 'tool'), args: d.args ?? d.arguments ?? d.input, done: false }] })); break
          }
          case 'tool_result': {
            const name = String(d.name ?? '')
            const result = d.result ?? d.output ?? d.content ?? data
            const error = Boolean(d.error) || d.ok === false || Boolean(obj(result).error)
            patch(aid, (m) => {
              const idx = d.id != null ? m.tools.findIndex((t) => t.id === String(d.id)) : m.tools.findIndex((t) => !t.done && (!name || t.name === name))
              const tools = [...m.tools]
              if (idx >= 0) tools[idx] = { ...tools[idx], result, error, done: true }
              else tools.push({ id: uid(), name, result, error, done: true })
              const toolName = name || tools[idx]?.name
              const next = { ...m, tools }
              if (toolName === 'preview_order' && !error) next.preview = obj(result) as Preview
              if (toolName === 'place_order' && !error) { next.preview = undefined; next.orderId = extractOrderId(result) ?? next.orderId }
              return next
            }); break
          }
          case 'cart': setCart((d.cart ?? d) as Cart); break
          case 'done': {
            if (d.sessionId) sessionId.current = String(d.sessionId)
            if (d.orderId) patch(aid, (m) => ({ ...m, orderId: String(d.orderId) }))
            if (typeof d.text === 'string' || typeof d.content === 'string') patch(aid, (m) => ({ ...m, content: m.content || String(d.text ?? d.content) }))
            break
          }
          case 'error': toast.error(String(d.message ?? 'Genie hit an error')); break
        }
      }, ac.signal)
    } catch (e) {
      if ((e as Error).name !== 'AbortError') { toast.error((e as Error).message); patch(aid, (m) => ({ ...m, content: m.content || 'Sorry, I could not reach Genie just now.' })) }
    } finally {
      patch(aid, (m) => ({ ...m, streaming: false, tools: m.tools.map((t) => ({ ...t, done: true })) }))
      setBusy(false); abort.current = null
      void loadCart()
    }
  }

  const submit = (e: FormEvent) => { e.preventDefault(); void send(input) }
  const closeVoice = useCallback(() => { setVoice(false); void loadCart() }, [loadCart])
  const lastPreview = [...msgs].reverse().find((m) => m.role === 'assistant')?.preview

  return (
    <div className="flex min-h-0 flex-1">
      <div className="relative flex min-w-0 flex-1 flex-col">
        <PageHeader title="Genie" description={user ? `Ordering for ${user.name || user.email} · ${user.diet}${user.allergens?.length ? ` · avoids ${user.allergens.join(', ')}` : ''}` : undefined}
          actions={<Button variant="outline" onClick={() => setVoice(true)}><Mic className="text-app-primary" />Voice</Button>} />
        <div className="flex-1 overflow-y-auto">
          <div className="mx-auto max-w-3xl space-y-6 px-6 py-6">
            {msgs.length === 0 && (
              <div className="flex flex-col items-center gap-4 pt-16 text-center">
                <TwiggyMark className="size-14 rounded-2xl" />
                <div>
                  <h2 className="text-2xl font-bold">What are you craving?</h2>
                  <p className="mt-1 text-sm text-app-muted">English or Hinglish. Genie checks your diet and allergies on every dish and never orders without your yes.</p>
                </div>
                <div className="grid w-full max-w-xl gap-2 sm:grid-cols-2">
                  {SUGGESTIONS.map((s) => (
                    <button key={s} onClick={() => send(s)} className="rounded-xl border border-app-border p-3 text-left text-sm transition hover:border-app-primary/50 hover:bg-app-primary-muted">
                      <Sparkles className="mb-1 size-4 text-app-primary" />{s}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {msgs.map((m) => m.role === 'user' ? (
              <div key={m.id} className="flex justify-end">
                <div className="max-w-[80%] rounded-2xl rounded-br-md bg-app-primary px-4 py-2.5 text-sm whitespace-pre-wrap text-app-primary-foreground">{m.content}</div>
              </div>
            ) : (
              <div key={m.id} className="flex gap-3">
                <TwiggyMark className="size-7 shrink-0 rounded-lg" />
                <div className="min-w-0 flex-1 space-y-3">
                  <ToolTrace steps={m.tools} />
                  {m.content ? (
                    <div className="prose-genie text-sm leading-relaxed"><ReactMarkdown remarkPlugins={[remarkGfm]}>{m.content}</ReactMarkdown>{m.streaming && <span className="ml-0.5 inline-block h-4 w-1.5 animate-pulse bg-app-primary align-middle" />}</div>
                  ) : m.streaming && !m.tools.length ? (
                    <div className="flex gap-1 py-2">{[0, 1, 2].map((i) => <span key={i} className="size-1.5 animate-bounce rounded-full bg-app-muted" style={{ animationDelay: `${i * 120}ms` }} />)}</div>
                  ) : null}
                  {m.preview && !m.streaming && <PreviewCard p={m.preview} />}
                  {m.orderId && <OrderTracker orderId={m.orderId} />}
                </div>
              </div>
            ))}
            <div ref={endRef} />
          </div>
        </div>
        <div className="border-t border-app-border px-6 py-4">
          <div className="mx-auto max-w-3xl space-y-2">
            {lastPreview && !busy && (
              <div className="flex flex-wrap items-center gap-2">
                <Button onClick={() => send(lastPreview.requiresHighValueConfirmation ? `Yes, place it. I confirm the high-value order of ${inr(lastPreview.total)}.` : 'Yes, place the order.')}>
                  <Check />{lastPreview.requiresHighValueConfirmation ? `Yes, confirm ${inr(lastPreview.total)}` : 'Yes, place order'}
                </Button>
                <Button variant="outline" onClick={() => { setInput('Change my order: '); document.getElementById('genie-input')?.focus() }}><Pencil />Edit</Button>
                <span className="text-xs text-app-muted">Nothing is ordered until you confirm.</span>
              </div>
            )}
            <form onSubmit={submit} className="flex items-end gap-2 rounded-2xl border border-app-border bg-app-surface p-2 shadow-sm focus-within:border-app-primary/60">
              <Textarea id="genie-input" value={input} onChange={(e) => setInput(e.target.value)} rows={1}
                onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void send(input) } }}
                placeholder="Ask Genie… e.g. “2 masala dosa aur ek filter coffee”" className="max-h-40 min-h-10 flex-1 resize-none border-0 bg-transparent shadow-none focus-visible:ring-0" />
              <Button type="button" variant="ghost" size="icon" onClick={() => setVoice(true)} title="Voice mode"><Mic /></Button>
              {busy ? <Button type="button" size="icon" variant="secondary" onClick={() => abort.current?.abort()} title="Stop"><Square /></Button>
                : <Button type="submit" size="icon" disabled={!input.trim()} title="Send"><ArrowUp /></Button>}
            </form>
          </div>
        </div>
        {voice && <VoicePanel onClose={closeVoice} />}
      </div>
      <CartPanel cart={cart} onChange={setCart} busy={busy} onCheckout={() => send('Preview my order please.')} />
    </div>
  )
}

function PreviewCard({ p }: { p: Preview }) {
  return (
    <div className={cn('rounded-xl border p-4', p.requiresHighValueConfirmation ? 'border-amber-500/40 bg-amber-500/5' : 'border-app-primary/30 bg-app-primary-muted/50')}>
      <div className="mb-2 flex items-center gap-2 text-sm font-semibold"><ShieldCheck className="size-4 text-app-primary" />Order preview · waiting for your yes</div>
      <dl className="grid grid-cols-2 gap-y-1 text-sm">
        <dt className="text-app-muted">Subtotal</dt><dd className="text-right">{inr(p.subtotal)}</dd>
        <dt className="text-app-muted">Delivery</dt><dd className="text-right">{inr(p.deliveryFee)}</dd>
        <dt className="font-semibold">Total</dt><dd className="text-right font-semibold">{inr(p.total)}</dd>
        {p.etaMinutes != null && <><dt className="text-app-muted">ETA</dt><dd className="text-right">~{p.etaMinutes} min</dd></>}
      </dl>
      {(p.requiresHighValueConfirmation || p.overBudget || !!p.warnings?.length) && (
        <ul className="mt-3 space-y-1 text-xs text-amber-700 dark:text-amber-400">
          {p.requiresHighValueConfirmation && <li className="flex gap-1"><TriangleAlert className="size-3.5 shrink-0" />High-value order (over ₹2,000): needs an explicit second confirmation.</li>}
          {p.overBudget && <li className="flex gap-1"><TriangleAlert className="size-3.5 shrink-0" />Over your default budget.</li>}
          {p.warnings?.map((w) => <li key={w} className="flex gap-1"><TriangleAlert className="size-3.5 shrink-0" />{w}</li>)}
        </ul>
      )}
    </div>
  )
}
