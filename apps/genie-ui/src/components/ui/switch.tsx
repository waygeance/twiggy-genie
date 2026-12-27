import * as React from 'react'
import { Switch as SwitchPrimitive } from 'radix-ui'

import { cn } from '@/lib/utils'

// An on/off toggle in the app's colours.
function Switch({
  className,
  ...props
}: React.ComponentProps<typeof SwitchPrimitive.Root>) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      className={cn(
        'inline-flex h-[2.6vh] w-[2.6vw] shrink-0 items-center border border-app-border bg-app-surface-muted p-[0.15vw] outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-app-primary/50 data-[state=checked]:bg-app-primary',
        className
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb className="block size-[1.1vw] bg-app-surface shadow-xs transition-transform data-[state=checked]:translate-x-[1.1vw]" />
    </SwitchPrimitive.Root>
  )
}

export { Switch }
