import { NavLink, useLocation } from 'react-router-dom'
import { useTheme } from 'next-themes'
import { LogOut, Moon, Package, Sparkles, Store, Sun, UserRound } from 'lucide-react'
import { useSession } from '@/hooks/use-session'
import { Wordmark } from '@/components/brand'
import { Badge } from '@/components/ui/badge'
import {
  Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupContent, SidebarGroupLabel,
  SidebarHeader, SidebarMenu, SidebarMenuButton, SidebarMenuItem,
} from '@/components/ui/sidebar'

const NAV = [
  { to: '/', label: 'Genie', icon: Sparkles },
  { to: '/restaurants', label: 'Restaurants', icon: Store },
  { to: '/orders', label: 'Orders', icon: Package },
  { to: '/profile', label: 'Profile', icon: UserRound },
]

export function AppSidebar() {
  const { user, logout } = useSession()
  const { resolvedTheme, setTheme } = useTheme()
  const { pathname } = useLocation()
  const dark = resolvedTheme === 'dark'
  return (
    <Sidebar variant="inset" className="border-none">
      <SidebarHeader className="px-3 py-4"><Wordmark /></SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Workspace</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {NAV.map(({ to, label, icon: Icon }) => {
                const active = to === '/' ? pathname === '/' : pathname.startsWith(to)
                return (
                  <SidebarMenuItem key={to}>
                    <SidebarMenuButton asChild isActive={active} className="data-[active=true]:bg-app-primary-muted data-[active=true]:text-app-primary data-[active=true]:font-semibold">
                      <NavLink to={to}><Icon /> <span>{label}</span></NavLink>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                )
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter className="gap-2 p-3">
        <button onClick={() => setTheme(dark ? 'light' : 'dark')} className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm text-app-muted hover:bg-sidebar-accent hover:text-app-ink">
          {dark ? <Sun className="size-4" /> : <Moon className="size-4" />} {dark ? 'Light mode' : 'Dark mode'}
        </button>
        {user && (
          <div className="flex items-center gap-2.5 rounded-lg border border-sidebar-border bg-app-surface p-2.5">
            <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-app-primary-muted text-sm font-semibold text-app-primary">
              {(user.name || user.email).slice(0, 1).toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-medium">{user.name || user.email}</div>
              <Badge variant="outline" className="mt-0.5 h-4 px-1.5 text-[10px] capitalize">{user.diet}</Badge>
            </div>
            <button onClick={logout} title="Log out" className="text-app-muted hover:text-app-danger"><LogOut className="size-4" /></button>
          </div>
        )}
      </SidebarFooter>
    </Sidebar>
  )
}
