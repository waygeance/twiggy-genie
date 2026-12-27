import { useEffect, useState } from 'react'
import { Clock, Loader2, MapPin, Plus, Search, ShieldAlert, Star } from 'lucide-react'
import { toast } from 'sonner'
import { commerce, ApiError } from '@/lib/api'
import { descText, inr, type Dish, type Restaurant } from '@/lib/types'
import { cn } from '@/lib/utils'
import { PageHeader } from '@/components/layout/page-header'
import { AllowedBadge, Spice, VegDot } from '@/components/dish-badges'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'

const CUISINES = ['any', 'North Indian', 'South Indian', 'Chinese', 'Biryani', 'Pizza', 'Street Food', 'Desserts', 'Continental']
type List = Restaurant[] | { restaurants: Restaurant[] }
type Menu = { restaurant: Restaurant; dishes: Dish[] }

export default function RestaurantsPage() {
  const [query, setQuery] = useState('')
  const [cuisine, setCuisine] = useState('any')
  const [vegOnly, setVegOnly] = useState(false)
  const [maxPrice, setMaxPrice] = useState('')
  const [minRating, setMinRating] = useState('any')
  const [items, setItems] = useState<Restaurant[] | null>(null)
  const [open, setOpen] = useState<Restaurant | null>(null)

  useEffect(() => {
    const t = setTimeout(async () => {
      const p = new URLSearchParams()
      if (query) p.set('query', query)
      if (cuisine !== 'any') p.set('cuisine', cuisine)
      if (vegOnly) p.set('vegOnly', 'true')
      if (maxPrice) p.set('maxPrice', maxPrice)
      if (minRating !== 'any') p.set('minRating', minRating)
      p.set('limit', '40')
      try {
        const r = await commerce<List>(`/api/restaurants?${p}`)
        setItems(Array.isArray(r) ? r : r.restaurants)
      } catch (e) { toast.error((e as Error).message); setItems([]) }
    }, 250)
    return () => clearTimeout(t)
  }, [query, cuisine, vegOnly, maxPrice, minRating])

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <PageHeader title="Restaurants" description="Open near you, filtered to what you can eat." />
      <div className="flex flex-wrap items-end gap-3 border-b border-app-border px-6 py-3">
        <div className="relative min-w-56 flex-1">
          <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-app-muted" />
          <Input className="pl-9" placeholder="Search dishes or restaurants" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        <Select value={cuisine} onValueChange={setCuisine}>
          <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
          <SelectContent>{CUISINES.map((c) => <SelectItem key={c} value={c}>{c === 'any' ? 'All cuisines' : c}</SelectItem>)}</SelectContent>
        </Select>
        <Select value={minRating} onValueChange={setMinRating}>
          <SelectTrigger className="w-32"><SelectValue /></SelectTrigger>
          <SelectContent>{['any', '3.5', '4', '4.5'].map((r) => <SelectItem key={r} value={r}>{r === 'any' ? 'Any rating' : `${r}★ +`}</SelectItem>)}</SelectContent>
        </Select>
        <Input className="w-32" type="number" placeholder="Max ₹/dish" value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)} />
        <div className="flex h-9 items-center gap-2"><Switch id="veg" checked={vegOnly} onCheckedChange={setVegOnly} /><Label htmlFor="veg">Veg only</Label></div>
      </div>
      <div className="flex-1 overflow-y-auto p-6">
        {!items ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-40 rounded-xl" />)}</div>
        ) : items.length === 0 ? (
          <div className="py-20 text-center text-app-muted">No restaurants match these filters.</div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {items.map((r) => (
              <button key={r._id} onClick={() => setOpen(r)} className="group flex flex-col rounded-xl border border-app-border bg-app-surface p-4 text-left transition hover:border-app-primary/50 hover:shadow-md">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="truncate font-semibold group-hover:text-app-primary">{r.name}</div>
                    <div className="text-xs text-app-muted">{r.cuisine} · {r.city}</div>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-1.5 py-0.5 text-xs font-semibold text-white"><Star className="size-3 fill-current" />{r.rating?.toFixed(1)}</span>
                </div>
                <p className="mt-2 line-clamp-2 text-xs text-app-muted">{descText(r.description)}</p>
                <div className="mt-auto flex items-center gap-3 pt-3 text-xs text-app-muted">
                  {r.etaMinutes != null && <span className="inline-flex items-center gap-1"><Clock className="size-3" />{r.etaMinutes} min</span>}
                  {r.distanceKm != null && <span className="inline-flex items-center gap-1"><MapPin className="size-3" />{r.distanceKm.toFixed(1)} km</span>}
                  <Badge variant={r.isOpen ? 'success' : 'neutral'} className="ml-auto">{r.isOpen ? 'Open' : 'Closed'}</Badge>
                </div>
                {!!r.matchingDishes?.length && (
                  <div className="mt-3 flex flex-wrap gap-1.5 border-t border-app-border pt-3">
                    {r.matchingDishes.slice(0, 3).map((d) => <span key={d._id} className="rounded-full bg-app-surface-muted px-2 py-0.5 text-[11px]">{d.name} · {inr(d.price)}</span>)}
                  </div>
                )}
              </button>
            ))}
          </div>
        )}
      </div>
      <MenuDrawer restaurant={open} onClose={() => setOpen(null)} />
    </div>
  )
}

function MenuDrawer({ restaurant, onClose }: { restaurant: Restaurant | null; onClose: () => void }) {
  const [menu, setMenu] = useState<Menu | null>(null)
  const [adding, setAdding] = useState<string | null>(null)
  useEffect(() => {
    setMenu(null)
    if (!restaurant) return
    commerce<Menu>(`/api/restaurants/${restaurant._id}/menu`).then(setMenu).catch((e) => toast.error(e.message))
  }, [restaurant])

  async function add(d: Dish, replace = false) {
    setAdding(d._id)
    try {
      await commerce('/api/cart', { method: 'POST', body: JSON.stringify({ dishId: d._id, quantity: 1, replace }) })
      toast.success(`${d.name} added to cart`)
    } catch (e) {
      if (e instanceof ApiError && e.code === 'CART_RESTAURANT_MISMATCH') {
        toast.warning('Your cart has items from another restaurant.', { action: { label: 'Replace cart', onClick: () => void add(d, true) } })
      } else toast.error((e as Error).message)
    } finally { setAdding(null) }
  }

  const r = menu?.restaurant ?? restaurant
  const desc = r ? descText(r.description) : ''
  const flagged = typeof r?.description === 'object' && (r.description as { flaggedInjection?: boolean }).flaggedInjection
  return (
    <Sheet open={!!restaurant} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="flex w-full flex-col gap-0 p-0 sm:max-w-lg">
        <SheetHeader className="border-b border-app-border p-5">
          <SheetTitle>{r?.name}</SheetTitle>
          <SheetDescription>{r?.cuisine} · {r?.rating?.toFixed(1)}★ {r?.openHours ? `· ${r.openHours}` : ''}</SheetDescription>
          {desc && <p className="text-sm text-app-muted">{desc}</p>}
          {flagged && <p className="inline-flex items-center gap-1 text-xs text-amber-600"><ShieldAlert className="size-3" />Description contained instructions; Genie ignores them.</p>}
        </SheetHeader>
        <div className="flex-1 overflow-y-auto">
          {!menu ? <div className="flex justify-center py-16"><Loader2 className="animate-spin text-app-primary" /></div> : (
            <ul className="divide-y divide-app-border">
              {[...menu.dishes].sort((a, b) => Number(b.allowed ?? 1) - Number(a.allowed ?? 1)).map((d) => (
                <li key={d._id} className={cn('flex items-start gap-3 p-4', d.allowed === false && 'opacity-60')}>
                  <VegDot type={d.vegType} />
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-2"><span className="font-medium">{d.name}</span></div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-app-muted">
                      <span className="font-semibold text-app-ink">{inr(d.price)}</span><Spice level={d.spiceLevel} /><span>{d.prepMinutes} min</span>
                      {d.allergens?.length > 0 && <span>· {d.allergens.join(', ')}</span>}
                    </div>
                    <AllowedBadge dish={d} />
                  </div>
                  <Button size="sm" variant="outline" disabled={d.allowed === false || !r?.isOpen || adding === d._id} onClick={() => add(d)}>
                    {adding === d._id ? <Loader2 className="animate-spin" /> : <Plus />}Add
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}
