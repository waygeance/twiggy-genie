import { Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { commerce } from '@/lib/api'
import { inr, type Cart } from '@/lib/types'
import { Button } from '@/components/ui/button'

export function CartPanel({ cart, onChange, onCheckout, busy }: { cart: Cart | null; onChange: (c: Cart) => void; onCheckout: () => void; busy: boolean }) {
  const items = cart?.items ?? []
  const subtotal = cart?.subtotal ?? items.reduce((s, i) => s + i.price * i.quantity, 0)

  async function update(dishId: string, quantity: number) {
    try { const r = await commerce<{ cart?: Cart } & Cart>('/api/cart', { method: 'PATCH', body: JSON.stringify({ dishId, quantity }) }); onChange(r.cart ?? r) }
    catch (e) { toast.error((e as Error).message) }
  }
  async function clear() {
    try { await commerce('/api/cart', { method: 'DELETE' }); onChange({ restaurantId: null, items: [] }) }
    catch (e) { toast.error((e as Error).message) }
  }

  return (
    <aside className="flex w-80 shrink-0 flex-col border-l border-app-border bg-app-canvas/50 max-lg:hidden">
      <div className="flex items-center justify-between border-b border-app-border px-4 py-3">
        <div className="flex items-center gap-2 font-semibold"><ShoppingBag className="size-4 text-app-primary" />Cart</div>
        {items.length > 0 && <button onClick={clear} className="text-app-muted hover:text-app-danger" title="Clear cart"><Trash2 className="size-4" /></button>}
      </div>
      {items.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 p-6 text-center text-sm text-app-muted">
          <ShoppingBag className="size-8 opacity-40" />Your cart is empty.<span className="text-xs">Ask Genie to add something.</span>
        </div>
      ) : (
        <>
          <div className="px-4 pt-3 text-xs text-app-muted">From <span className="font-medium text-app-ink">{cart?.restaurantName ?? cart?.restaurantId}</span></div>
          <ul className="flex-1 space-y-2 overflow-y-auto p-4">
            {items.map((i) => (
              <li key={i.dishId} className="rounded-lg border border-app-border bg-app-surface p-3">
                <div className="flex justify-between gap-2 text-sm"><span className="font-medium">{i.name}</span><span>{inr(i.price * i.quantity)}</span></div>
                <div className="mt-2 flex items-center gap-2">
                  <button className="rounded-md border border-app-border p-1 hover:bg-app-surface-muted" onClick={() => update(i.dishId, i.quantity - 1)}><Minus className="size-3" /></button>
                  <span className="w-6 text-center text-sm">{i.quantity}</span>
                  <button className="rounded-md border border-app-border p-1 hover:bg-app-surface-muted" onClick={() => update(i.dishId, i.quantity + 1)}><Plus className="size-3" /></button>
                  <span className="ml-auto text-xs text-app-muted">{inr(i.price)} each</span>
                </div>
              </li>
            ))}
          </ul>
          <div className="space-y-3 border-t border-app-border p-4">
            <div className="flex justify-between text-sm"><span className="text-app-muted">Subtotal</span><span className="font-semibold">{inr(subtotal)}</span></div>
            <p className="text-xs text-app-muted">Delivery fee and ETA are shown in the preview.</p>
            <Button className="w-full" onClick={onCheckout} disabled={busy}>Preview order with Genie</Button>
          </div>
        </>
      )}
    </aside>
  )
}
