import type { ReactNode } from 'react'

export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: ReactNode }) {
  return (
    <header className="flex shrink-0 items-center justify-between gap-4 border-b border-app-border px-6 py-4 max-md:pl-14">
      <div className="min-w-0">
        <h1 className="text-lg font-bold">{title}</h1>
        {description && <p className="truncate text-sm text-app-muted">{description}</p>}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </header>
  )
}
