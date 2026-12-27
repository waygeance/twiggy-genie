import { useState } from 'react'
import { X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import type { Diet } from '@/lib/types'

export const CITIES = ['Bengaluru', 'Mumbai', 'Delhi', 'Hyderabad', 'Chennai', 'Pune', 'Kolkata']
const DIETS: { value: Diet; label: string; hint: string }[] = [
  { value: 'veg', label: 'Veg', hint: 'No meat, fish or egg' },
  { value: 'jain', label: 'Jain', hint: 'Veg, no root vegetables' },
  { value: 'eggetarian', label: 'Eggetarian', hint: 'Veg plus egg' },
  { value: 'nonveg', label: 'Non-veg', hint: 'Everything' },
]
export const COMMON_ALLERGENS = ['peanut', 'tree nut', 'dairy', 'gluten', 'soy', 'egg', 'shellfish', 'sesame']

export function DietPicker({ value, onChange }: { value: Diet; onChange: (d: Diet) => void }) {
  return (
    <div className="grid grid-cols-2 gap-2">
      {DIETS.map((d) => (
        <button key={d.value} type="button" onClick={() => onChange(d.value)}
          className={cn('rounded-lg border px-3 py-2 text-left transition-colors', value === d.value ? 'border-app-primary bg-app-primary-muted' : 'border-app-border hover:bg-app-surface-muted')}>
          <div className="text-sm font-medium">{d.label}</div>
          <div className="text-xs text-app-muted">{d.hint}</div>
        </button>
      ))}
    </div>
  )
}

export function CityPicker({ value, onChange }: { value: string; onChange: (c: string) => void }) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className="w-full"><SelectValue placeholder="City" /></SelectTrigger>
      <SelectContent>{CITIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
    </Select>
  )
}

export function AllergenChips({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const [draft, setDraft] = useState('')
  const toggle = (a: string) => onChange(value.includes(a) ? value.filter((x) => x !== a) : [...value, a])
  const add = () => { const a = draft.trim().toLowerCase(); if (a && !value.includes(a)) onChange([...value, a]); setDraft('') }
  const extras = value.filter((v) => !COMMON_ALLERGENS.includes(v))
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {[...COMMON_ALLERGENS, ...extras].map((a) => {
          const on = value.includes(a)
          return (
            <button key={a} type="button" onClick={() => toggle(a)}
              className={cn('inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-medium capitalize transition-colors', on ? 'border-app-danger/40 bg-app-danger/10 text-app-danger' : 'border-app-border text-app-muted hover:bg-app-surface-muted')}>
              {a}{on && <X className="size-3" />}
            </button>
          )
        })}
      </div>
      <Input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Add another allergen and press Enter"
        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add() } }} />
    </div>
  )
}
