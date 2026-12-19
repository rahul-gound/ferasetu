import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors select-none whitespace-nowrap",
  {
    variants: {
      variant: {
        default: "border-transparent bg-[#0052FF] text-white",
        secondary: "border-[#E5EAF2] bg-[#F7F9FC] text-[#334155]",
        blue: "border-[#BFDBFE] bg-[#EFF5FF] text-[#0033A8]",
        brand: "border-[#FED7AA] bg-[#FFF4ED] text-[#C2410C]",
        orange: "border-transparent bg-[#EA580C] text-white",
        navy: "border-transparent bg-[#091124] text-white",
        destructive: "border-red-200 bg-red-50 text-red-700",
        outline: "border-[#D5DCE8] text-[#334155] bg-white",
        success: "border-emerald-200 bg-emerald-50 text-emerald-800",
        warning: "border-[#FED7AA] bg-[#FFF4ED] text-[#9A3412]",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />
}

export { Badge, badgeVariants }
