import { useEffect, useState } from 'react'
import { Loader2, Package } from 'lucide-react'
import { toast } from 'sonner'
import { commerce } from '@/lib/api'
import { inr, STATUS_LABEL, type Order } from '@/lib/types'
import { PageHeader } from '@/components/layout/page-header'
import { OrderTracker } from '@/components/genie/order-tracker'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'

const LIVE = ['PLACED', 'ACCEPTED', 'PREPARING', 'OUT_FOR_DELIVERY']

export default function OrdersPage() {
  const [orders, setOrders] = useState<Order[] | null>(null)
  const load = () => commerce<Order[] | { orders: Order[] }>('/api/orders').then((r) => setOrders(Array.isArray(r) ? r : r.orders)).catch((e) => { toast.error(e.message); setOrders([]) })
  useEffect(() => { void load() }, [])

  async function cancel(id: string) {
    try { await commerce(`/api/orders/${id}/cancel`, { method: 'POST' }); toast.success('Order cancelled'); void load() }
    catch (e) { toast.error((e as Error).message) }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <PageHeader title="Orders" description="Your order history and live deliveries." />
      <div className="flex-1 overflow-y-auto p-6">
        {!orders ? <div className="flex justify-center py-16"><Loader2 className="animate-spin text-app-primary" /></div>
          : orders.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-20 text-app-muted"><Package className="size-10" />No orders yet. Ask Genie for something tasty.</div>
          ) : (
            <div className="mx-auto max-w-3xl space-y-4">
              {orders.map((o) => (
                <div key={o._id} className="space-y-3 rounded-xl border border-app-border p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="font-semibold">{o.restaurantName ?? o.restaurantId}</div>
                      <div className="text-xs text-app-muted">{new Date(o.placedAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })} · <span className="font-mono">{o._id}</span></div>
                    </div>
                    <div className="text-right">
                      <div className="font-semibold">{inr(o.total)}</div>
                      <Badge variant={o.status === 'DELIVERED' ? 'success' : o.status === 'CANCELLED' ? 'danger' : 'warning'}>{STATUS_LABEL[o.status]}</Badge>
                    </div>
                  </div>
                  <div className="text-sm text-app-muted">{o.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}</div>
                  {LIVE.includes(o.status) && <OrderTracker orderId={o._id} initial={o} compact />}
                  {['PLACED', 'ACCEPTED'].includes(o.status) && <Button size="sm" variant="outline" onClick={() => cancel(o._id)}>Cancel order</Button>}
                </div>
              ))}
            </div>
          )}
      </div>
    </div>
  )
}
