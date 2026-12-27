import { Outlet } from 'react-router-dom'
import { AppSidebar } from '@/components/app-sidebar'
import { SidebarInset, SidebarProvider, SidebarTrigger } from '@/components/ui/sidebar'

// Authenticated workspace boundary (mirrors circuit-ui AppWorkspaceShell).
export function AppWorkspaceShell() {
  return (
    <SidebarProvider className="fixed inset-0 h-screen max-h-screen w-screen overflow-hidden bg-sidebar">
      <AppSidebar />
      <SidebarInset className="relative m-2 ml-0 flex min-h-0 flex-1 flex-col overflow-hidden rounded-[var(--app-workspace-radius)] border border-app-border bg-app-surface shadow-sm max-md:ml-2">
        <SidebarTrigger className="absolute top-3 left-3 z-20 md:hidden" />
        <Outlet />
      </SidebarInset>
    </SidebarProvider>
  )
}
