import { useEffect, useState } from 'react'
import { Bike, Check, ChefHat, CircleX, ClipboardCheck, PackageCheck, Receipt } from 'lucide-react'
import { env } from '@/env'
import { getSSE, commerce } from '@/lib/api'
import { inr, STATUS_LABEL, STATUS_STEPS, type Order, type OrderStatus } from '@/lib/types'
import { cn } from '@/lib/utils'

const ICONS = { PLACED: Receipt, ACCEPTED: ClipboardCheck, PREPARING: ChefHat, OUT_FOR_DELIVERY: Bike, DELIVERED: PackageCheck, CANCELLED: CircleX }

/** Live order tracking card: subscribes to perceptron's order SSE stream. */
export function OrderTracker({ orderId, initial, compact }: { orderId: string; initial?: Partial<Order>; compact?: boolean }) {
  const [order, setOrder] = useState<Partial<Order>>(initial ?? {})
  const [status, setStatus] = useState<OrderStatus>(initial?.status ?? 'PLACED')

  useEffect(() => {
    const ac = new AbortController()
    if (!initial?.total) commerce<{ order?: Order } & Order>(`/api/orders/${orderId}`).then((r) => { const o = r.order ?? r; setOrder(o); setStatus(o.status) }).catch(() => {})
    getSSE(`${env.apiUrl}/api/genie/orders/${orderId}/stream`, (_e, data) => {
      const s = (data as { status?: OrderStatus })?.status
      if (s) setStatus(s)
    }, ac.signal).catch(() => {})
    return () => ac.abort()
  }, [orderId, initial?.total])

  const cancelled = status === 'CANCELLED'
  const idx = STATUS_STEPS.indexOf(status)
  return (
    <div className="rounded-xl border border-app-border bg-app-surface p-4 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <div>
          <div className="text-xs text-app-muted">Order <span className="font-mono">{orderId}</span></div>
          <div className={cn('font-semibold', cancelled ? 'text-app-danger' : status === 'DELIVERED' ? 'text-emerald-600' : 'text-app-primary')}>{STATUS_LABEL[status]}</div>
        </div>
        <div className="text-right text-xs text-app-muted">
          {order.total != null && <div className="text-sm font-semibold text-app-ink">{inr(order.total)}</div>}
          {order.etaMinutes != null && !cancelled && status !== 'DELIVERED' && <div>ETA ~{order.etaMinutes} min</div>}
        </div>
      </div>
      {!cancelled && (
        <ol className={cn('mt-4 grid grid-cols-5 gap-1', compact && 'mt-3')}>
          {STATUS_STEPS.map((s, i) => {
            const Icon = ICONS[s]; const done = i < idx; const cur = i === idx
            return (
              <li key={s} className="flex flex-col items-center gap-1.5 text-center">
                <div className="relative flex w-full items-center">
                  <div className={cn('h-0.5 flex-1', i === 0 ? 'bg-transparent' : i <= idx ? 'bg-app-primary' : 'bg-app-border')} />
                  <div className={cn('flex size-8 shrink-0 items-center justify-center rounded-full border-2 transition-colors',
                    done ? 'border-app-primary bg-app-primary text-app-primary-foreground' : cur ? 'border-app-primary bg-app-primary-muted text-app-primary' : 'border-app-border text-app-muted')}>
                    {done ? <Check className="size-4" /> : <Icon className={cn('size-4', cur && s !== 'DELIVERED' && 'animate-pulse')} />}
                  </div>
                  <div className={cn('h-0.5 flex-1', i === STATUS_STEPS.length - 1 ? 'bg-transparent' : i < idx ? 'bg-app-primary' : 'bg-app-border')} />
                </div>
                <span className={cn('text-[10px] leading-tight', cur ? 'font-semibold text-app-ink' : 'text-app-muted')}>{STATUS_LABEL[s]}</span>
              </li>
            )
          })}
        </ol>
      )}
    </div>
  )
}
