import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { Loader2 } from 'lucide-react'
import { SessionProvider, useSession } from '@/hooks/use-session'
import { Toaster } from '@/components/ui/sonner'
import { TooltipProvider } from '@/components/ui/tooltip'
import { AppWorkspaceShell } from '@/components/layout/app-workspace-shell'
import AuthPage from '@/pages/auth'
import GeniePage from '@/pages/genie'
import RestaurantsPage from '@/pages/restaurants'
import OrdersPage from '@/pages/orders'
import ProfilePage from '@/pages/profile'

function Gate() {
  const { user, loading } = useSession()
  if (loading) return <div className="flex h-full items-center justify-center"><Loader2 className="size-6 animate-spin text-app-primary" /></div>
  if (!user) return <Routes><Route path="*" element={<AuthPage />} /></Routes>
  return (
    <Routes>
      <Route element={<AppWorkspaceShell />}>
        <Route index element={<GeniePage />} />
        <Route path="restaurants" element={<RestaurantsPage />} />
        <Route path="orders" element={<OrdersPage />} />
        <Route path="profile" element={<ProfilePage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <SessionProvider>
        <TooltipProvider>
          <Gate />
          <Toaster position="top-right" />
        </TooltipProvider>
      </SessionProvider>
    </BrowserRouter>
  )
}
