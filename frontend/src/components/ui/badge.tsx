import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"
import { Slot } from "radix-ui"

const badgeVariants = cva(
  "inline-flex w-fit shrink-0 items-center justify-center gap-1 overflow-hidden rounded-md border border-transparent px-2 py-0.5 text-[11px] font-medium whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:ring-ring/35 aria-invalid:border-destructive aria-invalid:ring-destructive/20 [&>svg]:pointer-events-none [&>svg]:size-3",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground [a&]:hover:bg-brand-accent-hover",
        secondary:
          "border-border bg-surface-l2 text-secondary-foreground [a&]:hover:bg-surface-l3",
        accent:
          "border-primary/25 bg-brand-accent-subtle text-brand-accent",
        success:
          "border-semantic-success/25 bg-semantic-success-subtle text-semantic-success",
        warning:
          "border-semantic-warning/25 bg-semantic-warning-subtle text-semantic-warning",
        destructive:
          "bg-destructive text-destructive-foreground [a&]:hover:bg-destructive/90 focus-visible:ring-destructive/30",
        danger:
          "border-destructive/25 bg-destructive/15 text-destructive",
        outline:
          "border-border text-muted-foreground [a&]:hover:bg-surface-hover [a&]:hover:text-foreground",
        ghost: "[a&]:hover:bg-surface-hover [a&]:hover:text-foreground",
        link: "text-primary underline-offset-4 [a&]:hover:underline",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

function Badge({
  className,
  variant = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"span"> &
  VariantProps<typeof badgeVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : "span"

  return (
    <Comp
      data-slot="badge"
      data-variant={variant}
      className={cn(badgeVariants({ variant }), className)}
      {...props}
    />
  )
}

export { Badge, badgeVariants }
