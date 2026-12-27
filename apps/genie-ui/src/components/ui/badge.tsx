import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'

import { cn } from '@/lib/utils'

const badgeVariants = cva(
  'inline-flex shrink-0 items-center justify-center rounded-md border px-[0.6vw] py-[0.4vh] text-[0.72vw] font-medium whitespace-nowrap transition-colors focus:outline-none focus:ring-2 focus:ring-app-primary/50 focus:ring-offset-2',
  {
    variants: {
      variant: {
        default: 'border-app-border bg-app-primary-muted text-app-ink',
        secondary: 'border-transparent bg-app-surface-muted text-app-ink',
        destructive:
          'border-transparent bg-app-danger text-destructive-foreground',
        neutral: 'border-app-border bg-app-surface-muted text-app-muted',
        success: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400',
        warning: 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400',
        info: 'border-blue-500/30 bg-blue-500/10 text-blue-700 dark:text-blue-400',
        danger: 'border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-400',
        outline: 'border-app-border bg-app-surface text-app-ink',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
)

function Badge({
  className,
  variant,
  ...props
}: React.ComponentProps<'div'> & VariantProps<typeof badgeVariants>) {
  return (
    <div
      data-slot="badge"
      className={cn(badgeVariants({ variant }), className)}
      {...props}
    />
  )
}

export { Badge }
