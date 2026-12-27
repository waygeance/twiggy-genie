import { Ban, CheckCircle2, Flame } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { Dish } from '@/lib/types'

export function VegDot({ type }: { type: Dish['vegType'] }) {
  const color = type === 'veg' ? 'border-emerald-600 bg-emerald-600' : type === 'egg' ? 'border-amber-500 bg-amber-500' : 'border-red-600 bg-red-600'
  return (
    <span title={type} className={cn('inline-flex size-3.5 shrink-0 items-center justify-center rounded-[3px] border-2 bg-transparent', color.split(' ')[0])}>
      <span className={cn('size-1.5 rounded-full', color.split(' ')[1])} />
    </span>
  )
}

export function Spice({ level }: { level: number }) {
  return (
    <span className="inline-flex items-center" title={`Spice ${level}/5`}>
      {Array.from({ length: 5 }, (_, i) => <Flame key={i} className={cn('size-3', i < level ? 'text-app-primary' : 'text-app-border')} />)}
    </span>
  )
}

export function AllowedBadge({ dish }: { dish: Dish }) {
  if (dish.allowed === undefined) return null
  return dish.allowed ? (
    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-400"><CheckCircle2 className="size-3" />Allowed for you</span>
  ) : (
    <span className="inline-flex items-center gap-1 rounded-full bg-red-500/10 px-2 py-0.5 text-[11px] font-medium text-red-700 dark:text-red-400" title={dish.blockedReason}><Ban className="size-3" />{dish.blockedReason ?? 'Blocked'}</span>
  )
}
