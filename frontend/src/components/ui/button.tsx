import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap font-semibold transition-all duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0052FF]/45 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 select-none cursor-pointer",
  {
    variants: {
      variant: {
        default:
          "bg-[#1D4ED8] text-white shadow-[0_2px_4px_rgba(29,78,216,0.20),0_1px_2px_rgba(9,17,36,0.08)] hover:bg-[#1E40AF] hover:shadow-[0_8px_20px_-4px_rgba(29,78,216,0.32),0_2px_6px_rgba(9,17,36,0.08)] hover:-translate-y-0.5 active:bg-[#1E3A8A] active:translate-y-[1.5px] active:scale-[0.985] active:shadow-[inset_0_2px_4px_rgba(9,17,36,0.22)]",
        brand:
          "bg-[#C2410C] text-white shadow-[0_2px_4px_rgba(194,65,12,0.22),0_1px_2px_rgba(9,17,36,0.08)] hover:bg-[#9A3412] hover:shadow-[0_8px_20px_-4px_rgba(154,52,18,0.34),0_2px_6px_rgba(9,17,36,0.08)] hover:-translate-y-0.5 active:bg-[#7C2D12] active:translate-y-[1.5px] active:scale-[0.985] active:shadow-[inset_0_2px_4px_rgba(9,17,36,0.22)]",
        navy:
          "bg-[#091124] text-white shadow-[0_2px_4px_rgba(9,17,36,0.18),0_1px_2px_rgba(9,17,36,0.08)] hover:bg-[#101C36] hover:shadow-[0_8px_20px_-4px_rgba(9,17,36,0.28)] hover:-translate-y-0.5 active:bg-[#060B18] active:translate-y-[1.5px] active:scale-[0.985] active:shadow-inner",
        destructive:
          "bg-[#DC2626] text-white shadow-[0_2px_4px_rgba(220,38,38,0.18)] hover:bg-[#B91C1C] hover:-translate-y-0.5 active:translate-y-[1.5px] active:scale-[0.985] active:shadow-inner",
        outline:
          "border border-[#D5DCE8] bg-white text-[#091124] shadow-[0_1px_2px_rgba(9,17,36,0.04)] hover:bg-[#F7F9FC] hover:border-[#0052FF]/40 hover:shadow-[0_4px_12px_-2px_rgba(9,17,36,0.08)] hover:-translate-y-0.5 active:bg-[#EFF3F8] active:translate-y-[1.5px] active:scale-[0.985] active:shadow-inner",
        secondary:
          "bg-[#EFF5FF] text-[#0052FF] border border-[#DBEAFE] hover:bg-[#DBEAFE]/80 hover:-translate-y-0.5 active:translate-y-[1.5px] active:scale-[0.985]",
        ghost:
          "text-[#334155] hover:bg-[#EFF3F8] hover:text-[#091124] active:bg-[#E5EAF2]",
        link:
          "text-[#0052FF] underline-offset-4 hover:underline font-semibold",
        whatsapp:
          "bg-[#059669] text-white shadow-[0_2px_4px_rgba(5,150,105,0.18)] hover:bg-[#047857] hover:-translate-y-0.5 active:translate-y-[1.5px] active:scale-[0.985] active:shadow-inner",
      },
      size: {
        default: "h-11 px-5 py-2.5 text-sm rounded-xl min-h-[44px]",
        sm: "h-9 rounded-lg px-3.5 text-xs",
        lg: "h-12 min-h-[48px] rounded-2xl px-7 text-[15px] font-semibold",
        xl: "h-14 min-h-[52px] rounded-2xl px-8 text-base font-semibold",
        pill: "h-12 min-h-[48px] rounded-full px-8 text-[15px] font-semibold",
        icon: "h-11 w-11 min-h-[44px] min-w-[44px] rounded-xl",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button"
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    )
  }
)
Button.displayName = "Button"

export { Button, buttonVariants }
