import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { commerce, getToken, setToken } from '@/lib/api'
import type { User } from '@/lib/types'

type Session = {
  user: User | null; loading: boolean
  login: (email: string, password: string) => Promise<void>
  signup: (body: Record<string, unknown>) => Promise<void>
  logout: () => void
  refresh: () => Promise<void>
  setUser: (u: User) => void
}
const Ctx = createContext<Session | null>(null)
const unwrap = (r: { user?: User } & Partial<User>) => (r.user ?? r) as User

export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async () => {
    if (!getToken()) { setUser(null); setLoading(false); return }
    try { setUser(unwrap(await commerce('/api/auth/me'))) }
    catch { setToken(null); setUser(null) }
    finally { setLoading(false) }
  }, [])
  useEffect(() => { void refresh() }, [refresh])

  const finish = async (r: { token: string; user?: User }) => {
    setToken(r.token)
    if (r.user) setUser(r.user)
    else await refresh()
  }
  const login = async (email: string, password: string) =>
    finish(await commerce('/api/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }))
  const signup = async (body: Record<string, unknown>) =>
    finish(await commerce('/api/auth/signup', { method: 'POST', body: JSON.stringify(body) }))
  const logout = () => { setToken(null); setUser(null) }

  return <Ctx.Provider value={{ user, loading, login, signup, logout, refresh, setUser }}>{children}</Ctx.Provider>
}

export function useSession() {
  const s = useContext(Ctx)
  if (!s) throw new Error('useSession outside SessionProvider')
  return s
}
