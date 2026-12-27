import { useState } from 'react'
import { Loader2, Save } from 'lucide-react'
import { toast } from 'sonner'
import { useSession } from '@/hooks/use-session'
import { commerce } from '@/lib/api'
import type { User } from '@/lib/types'
import { PageHeader } from '@/components/layout/page-header'
import { AllergenChips, CityPicker, DietPicker } from '@/components/profile-fields'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

export default function ProfilePage() {
  const { user, setUser } = useSession()
  const [form, setForm] = useState(() => ({
    name: user?.name ?? '', phone: user?.phone ?? '', line: user?.address?.line ?? '', city: user?.address?.city ?? 'Bengaluru',
    diet: user?.diet ?? 'veg', allergens: user?.allergens ?? [], defaultBudget: user?.defaultBudget ?? 500,
  }))
  const [busy, setBusy] = useState(false)

  async function save() {
    setBusy(true)
    try {
      const r = await commerce<{ user?: User } & Partial<User>>('/api/profile', {
        method: 'PATCH',
        body: JSON.stringify({ name: form.name, phone: form.phone, diet: form.diet, allergens: form.allergens, defaultBudget: Number(form.defaultBudget), address: { line: form.line, city: form.city } }),
      })
      setUser((r.user ?? r) as User)
      toast.success('Profile saved. Genie will use it from your next message.')
    } catch (e) { toast.error((e as Error).message) } finally { setBusy(false) }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <PageHeader title="Profile" description="Genie filters every search and order through these preferences."
        actions={<Button onClick={save} disabled={busy}>{busy ? <Loader2 className="animate-spin" /> : <Save />}Save changes</Button>} />
      <div className="flex-1 overflow-y-auto p-6">
        <div className="mx-auto grid max-w-4xl gap-5 md:grid-cols-2">
          <Card className="space-y-4 p-5">
            <h3 className="font-semibold">Account & delivery</h3>
            <div className="space-y-1.5"><Label>Name</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
            <div className="space-y-1.5"><Label>Email</Label><Input value={user?.email ?? ''} disabled /></div>
            <div className="space-y-1.5"><Label>Phone</Label><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
            <div className="space-y-1.5"><Label>City</Label><CityPicker value={form.city} onChange={(city) => setForm({ ...form, city })} /></div>
            <div className="space-y-1.5"><Label>Address</Label><Input value={form.line} onChange={(e) => setForm({ ...form, line: e.target.value })} /></div>
          </Card>
          <Card className="space-y-4 p-5">
            <h3 className="font-semibold">Food preferences</h3>
            <div className="space-y-1.5"><Label>Diet</Label><DietPicker value={form.diet} onChange={(diet) => setForm({ ...form, diet })} /></div>
            <div className="space-y-1.5"><Label>Allergens (always blocked)</Label><AllergenChips value={form.allergens} onChange={(allergens) => setForm({ ...form, allergens })} /></div>
            <div className="space-y-1.5">
              <Label>Default budget per order (₹)</Label>
              <Input type="number" min={0} value={form.defaultBudget} onChange={(e) => setForm({ ...form, defaultBudget: Number(e.target.value) })} />
              <p className="text-xs text-app-muted">Genie warns you when a cart goes over this. Orders above ₹2,000 always need a second confirmation.</p>
            </div>
          </Card>
        </div>
      </div>
    </div>
  )
}
