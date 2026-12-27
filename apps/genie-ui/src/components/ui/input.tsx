import * as React from 'react'

import { cn } from '@/lib/utils'

function Input({ className, type, ...props }: React.ComponentProps<'input'>) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        'h-[4.4vh] w-full min-w-0 rounded-md border border-app-border bg-app-surface px-[1vw] py-[0.9vh] text-base text-app-ink shadow-xs transition-[color,box-shadow] outline-none selection:bg-app-primary selection:text-app-primary-foreground file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-app-ink placeholder:text-app-muted disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 md:text-sm',
        'focus-visible:border-app-primary focus-visible:ring-[3px] focus-visible:ring-app-primary/50',
        'aria-invalid:border-app-danger aria-invalid:ring-app-danger/20',
        className
      )}
      {...props}
    />
  )
}

export { Input }
