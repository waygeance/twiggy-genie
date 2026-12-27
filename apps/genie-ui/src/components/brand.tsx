import { cn } from '@/lib/utils'

export function TwiggyMark({ className }: { className?: string }) {
  return (
    <span className={cn('inline-flex size-8 items-center justify-center rounded-lg bg-app-primary text-app-primary-foreground shadow-sm', className)}>
      <svg viewBox="0 0 32 32" className="size-5" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round">
        <path d="M8 24c5-1 10-6 12-15M13 18c3 0 5 1 8 4" />
      </svg>
    </span>
  )
}

export function Wordmark() {
  return (
    <div className="flex items-center gap-2.5">
      <TwiggyMark />
      <div className="leading-tight">
        <div className="app-heading text-[15px] font-bold">Twiggy</div>
        <div className="text-[11px] font-medium tracking-wide text-app-primary uppercase">Genie</div>
      </div>
    </div>
  )
}
