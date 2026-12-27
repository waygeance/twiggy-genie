import { useState, type FormEvent } from 'react'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { useSession } from '@/hooks/use-session'
import { TwiggyMark } from '@/components/brand'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { DietPicker, CityPicker } from '@/components/profile-fields'
import type { Diet } from '@/lib/types'

export default function AuthPage() {
  const { login, signup } = useSession()
  const [mode, setMode] = useState<'login' | 'signup'>('login')
  const [busy, setBusy] = useState(false)
  const [form, setForm] = useState({ name: '', email: '', password: '', city: 'Bengaluru', line: '', diet: 'veg' as Diet })
  const set = (k: keyof typeof form) => (v: string) => setForm((f) => ({ ...f, [k]: v }))

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    try {
      if (mode === 'login') await login(form.email, form.password)
      else await signup({ name: form.name, email: form.email, password: form.password, diet: form.diet, city: form.city, address: { line: form.line, city: form.city } })
    } catch (err) {
      toast.error((err as Error).message)
    } finally { setBusy(false) }
  }

  return (
    <div className="grid h-full lg:grid-cols-2">
      <div className="relative hidden flex-col justify-between overflow-hidden bg-app-primary p-10 text-white lg:flex">
        <div className="absolute -top-24 -right-24 size-96 rounded-full bg-white/10" />
        <div className="absolute -bottom-32 -left-16 size-80 rounded-full bg-black/10" />
        <div className="relative flex items-center gap-3"><TwiggyMark className="bg-white text-app-primary" /><span className="app-heading text-xl font-bold">Twiggy Genie</span></div>
        <div className="relative max-w-md space-y-4">
          <h2 className="text-4xl leading-tight font-bold">“Kuch spicy veg under ₹300, jaldi.”</h2>
          <p className="text-white/80">Tell Genie what you crave, by text or voice, in English or Hinglish. It respects your diet and allergies, previews every order, and only places it when you say yes.</p>
        </div>
        <div className="relative text-sm text-white/70">Works with any AI assistant over MCP.</div>
      </div>
      <div className="flex items-center justify-center overflow-y-auto p-6">
        <form onSubmit={submit} className="w-full max-w-sm space-y-5">
          <div className="space-y-1">
            <div className="mb-6 lg:hidden"><TwiggyMark /></div>
            <h1 className="text-2xl font-bold">{mode === 'login' ? 'Welcome back' : 'Create your account'}</h1>
            <p className="text-sm text-app-muted">{mode === 'login' ? 'Sign in to order with Genie.' : 'Set up your taste profile in a minute.'}</p>
          </div>
          {mode === 'signup' && (
            <div className="space-y-1.5"><Label>Name</Label><Input required value={form.name} onChange={(e) => set('name')(e.target.value)} placeholder="Asha Rao" /></div>
          )}
          <div className="space-y-1.5"><Label>Email</Label><Input required type="email" value={form.email} onChange={(e) => set('email')(e.target.value)} placeholder="you@example.com" /></div>
          <div className="space-y-1.5"><Label>Password</Label><Input required type="password" minLength={6} value={form.password} onChange={(e) => set('password')(e.target.value)} /></div>
          {mode === 'signup' && (
            <>
              <div className="space-y-1.5"><Label>City</Label><CityPicker value={form.city} onChange={set('city')} /></div>
              <div className="space-y-1.5"><Label>Address</Label><Input value={form.line} onChange={(e) => set('line')(e.target.value)} placeholder="Flat, street, area" /></div>
              <div className="space-y-1.5"><Label>Diet</Label><DietPicker value={form.diet} onChange={(d) => set('diet')(d)} /></div>
            </>
          )}
          <Button type="submit" className="w-full" disabled={busy}>{busy && <Loader2 className="animate-spin" />}{mode === 'login' ? 'Sign in' : 'Create account'}</Button>
          <p className="text-center text-sm text-app-muted">
            {mode === 'login' ? 'New to Twiggy?' : 'Already have an account?'}{' '}
            <button type="button" className="font-medium text-app-primary hover:underline" onClick={() => setMode(mode === 'login' ? 'signup' : 'login')}>
              {mode === 'login' ? 'Create an account' : 'Sign in'}
            </button>
          </p>
        </form>
      </div>
    </div>
  )
}
