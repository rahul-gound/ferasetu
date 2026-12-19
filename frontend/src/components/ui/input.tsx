import * as React from "react"
import { cn } from "@/lib/utils"

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, ...props }, ref) => (
    <input
      type={type}
      className={cn(
        "flex h-12 w-full min-h-[48px] rounded-xl border border-[#D5DCE8] bg-white px-4 py-2 text-[15px] text-[#091124] transition-colors placeholder:text-[#64748B] focus-visible:border-[#0052FF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0052FF]/15 disabled:cursor-not-allowed disabled:opacity-50 md:text-sm",
        className
      )}
      ref={ref}
      {...props}
    />
  )
)
Input.displayName = "Input"

export { Input }
