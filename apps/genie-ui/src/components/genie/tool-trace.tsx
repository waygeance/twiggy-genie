import { useState } from 'react'
import { CheckCircle2, ChevronRight, Loader2, Wrench, XCircle } from 'lucide-react'
import { cn } from '@/lib/utils'

export type ToolStep = { id: string; name: string; args?: unknown; result?: unknown; error?: boolean; done: boolean }

const LABELS: Record<string, string> = {
  search_restaurants: 'Searched restaurants', get_menu: 'Read menu', add_to_cart: 'Added to cart',
  update_cart_item: 'Updated cart', view_cart: 'Checked cart', preview_order: 'Previewed order',
  place_order: 'Placed order', track_order: 'Tracked order', cancel_order: 'Cancelled order',
  get_profile: 'Read your profile', past_orders: 'Checked past orders', clear_cart: 'Cleared cart',
}

function summary(args: unknown) {
  if (!args || typeof args !== 'object') return ''
  return Object.entries(args as Record<string, unknown>)
    .filter(([, v]) => v !== undefined && v !== null && v !== '')
    .slice(0, 3)
    .map(([k, v]) => `${k}: ${typeof v === 'object' ? JSON.stringify(v) : String(v)}`)
    .join(' · ')
}

export function ToolTrace({ steps }: { steps: ToolStep[] }) {
  const [open, setOpen] = useState(false)
  if (!steps.length) return null
  const running = steps.some((s) => !s.done)
  return (
    <div className="mb-2">
      <button onClick={() => setOpen(!open)} className="inline-flex items-center gap-1.5 rounded-full border border-app-border bg-app-surface-muted px-2.5 py-1 text-xs text-app-muted hover:text-app-ink">
        {running ? <Loader2 className="size-3 animate-spin text-app-primary" /> : <Wrench className="size-3" />}
        {running ? `Working… ${LABELS[steps.at(-1)!.name] ?? steps.at(-1)!.name}` : `${steps.length} tool call${steps.length > 1 ? 's' : ''}`}
        <ChevronRight className={cn('size-3 transition-transform', open && 'rotate-90')} />
      </button>
      {!open && (
        <div className="mt-1.5 flex flex-wrap gap-1">
          {steps.map((s) => (
            <span key={s.id} className={cn('inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px]', s.error ? 'bg-red-500/10 text-red-600' : 'bg-app-primary-muted text-app-primary')}>
              {!s.done ? <Loader2 className="size-3 animate-spin" /> : s.error ? <XCircle className="size-3" /> : <CheckCircle2 className="size-3" />}
              {LABELS[s.name] ?? s.name}
            </span>
          ))}
        </div>
      )}
      {open && (
        <ol className="mt-2 space-y-1.5 border-l-2 border-app-border pl-3">
          {steps.map((s) => (
            <li key={s.id} className="text-xs">
              <div className="flex items-center gap-1.5 font-medium">
                {!s.done ? <Loader2 className="size-3 animate-spin text-app-primary" /> : s.error ? <XCircle className="size-3 text-red-500" /> : <CheckCircle2 className="size-3 text-emerald-600" />}
                <span>{LABELS[s.name] ?? s.name}</span><code className="text-[10px] text-app-muted">{s.name}</code>
              </div>
              {summary(s.args) && <div className="mt-0.5 text-app-muted">{summary(s.args)}</div>}
              {s.result !== undefined && (
                <details className="mt-0.5">
                  <summary className="cursor-pointer text-app-muted hover:text-app-ink">result</summary>
                  <pre className="mt-1 max-h-48 overflow-auto rounded-md bg-app-surface-muted p-2 text-[10px] leading-snug">{JSON.stringify(s.result, null, 2)}</pre>
                </details>
              )}
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}
