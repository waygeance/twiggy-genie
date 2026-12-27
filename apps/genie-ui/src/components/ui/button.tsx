import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { Slot } from 'radix-ui'

import { cn } from '@/lib/utils'

const buttonVariants = cva(
  'inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-md bg-app-primary px-4 py-2 text-sm font-medium whitespace-nowrap text-app-primary-foreground transition-colors duration-200 hover:bg-app-primary/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-primary/50 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg]:size-4',
  {
    variants: {
      variant: {
        default: '',
        destructive:
          'bg-app-danger text-destructive-foreground hover:bg-app-danger/90',
        outline:
          'border border-app-border bg-app-surface text-app-ink hover:bg-app-surface-muted',
        secondary:
          'bg-app-surface-muted text-app-ink hover:bg-app-primary-muted',
        success:
          'border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100',
        warning:
          'border border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100',
        info: 'border border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100',
        danger: 'border border-red-200 bg-red-50 text-red-700 hover:bg-red-100',
        ghost: 'bg-transparent text-app-ink hover:bg-app-primary-muted',
        link: 'bg-transparent px-0 py-0 text-app-ink underline underline-offset-4',
      },
      size: {
        default: '',
        xs: 'px-2 py-1 text-xs',
        sm: 'px-3 py-1.5',
        lg: 'px-6 py-3',
        icon: 'size-9 px-0 py-0',
        'icon-xs': 'size-6 px-0 py-0',
        'icon-sm': 'size-8 px-0 py-0',
        'icon-lg': 'size-10 px-0 py-0',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
)

function Button({
  className,
  variant = 'default',
  size = 'default',
  asChild = false,
  ...props
}: React.ComponentProps<'button'> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }) {
  const Comp = asChild ? Slot.Root : 'button'

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button }
