import * as React from "react"
import { TrendingUp, TrendingDown, Minus } from "lucide-react"
import { cn } from "@/lib/utils"

export interface StatTrend {
  value: string | number
  isPositive?: boolean | null
  label?: string
}

export interface StatCardProps extends React.HTMLAttributes<HTMLDivElement> {
  title: string
  value: React.ReactNode
  subtitle?: React.ReactNode
  icon?: React.ReactNode
  trend?: StatTrend
  badge?: React.ReactNode
  footer?: React.ReactNode
  currency?: string
  accent?: "blue" | "orange" | "navy"
}

export function StatCard({
  title,
  value,
  subtitle,
  icon,
  trend,
  badge,
  footer,
  currency,
  accent = "blue",
  className,
  ...props
}: StatCardProps) {
  const iconTone =
    accent === "orange"
      ? "bg-[#FFF4ED] text-[#EA580C]"
      : accent === "navy"
      ? "bg-[#091124] text-white"
      : "bg-[#EFF5FF] text-[#0052FF]"

  return (
    <div
      className={cn(
        "relative rounded-2xl border border-[#E5EAF2] bg-white p-6 transition-colors duration-200 hover:border-[#CBD5E1]",
        className
      )}
      {...props}
    >
      <div className="flex items-center justify-between gap-2 mb-3">
        <p className="text-[13px] font-medium text-[#526077] truncate">{title}</p>
        <div className="flex items-center gap-2 shrink-0">
          {badge}
          {icon && (
            <div className={cn("flex h-9 w-9 items-center justify-center rounded-xl", iconTone)}>
              {icon}
            </div>
          )}
        </div>
      </div>

      <div className="flex items-baseline gap-1">
        {currency && (
          <span className="text-lg font-semibold text-[#526077] tabular-nums">{currency}</span>
        )}
        <div className="font-display text-2xl sm:text-[28px] font-bold tracking-tight text-[#091124] tabular-nums leading-tight">
          {value}
        </div>
      </div>

      {(trend || subtitle) && (
        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
          {trend && (
            <span
              className={cn(
                "inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-semibold tabular-nums",
                trend.isPositive === true
                  ? "bg-[#EFF5FF] text-[#0033A8]"
                  : trend.isPositive === false
                  ? "bg-[#FFF4ED] text-[#C2410C]"
                  : "bg-[#F7F9FC] text-[#334155]"
              )}
            >
              {trend.isPositive === true ? (
                <TrendingUp className="h-3 w-3" strokeWidth={2} />
              ) : trend.isPositive === false ? (
                <TrendingDown className="h-3 w-3" strokeWidth={2} />
              ) : (
                <Minus className="h-3 w-3" strokeWidth={2} />
              )}
              <span>{trend.value}</span>
              {trend.label && <span className="font-normal opacity-80 ml-0.5">{trend.label}</span>}
            </span>
          )}
          {subtitle && <span className="text-[#526077] leading-snug">{subtitle}</span>}
        </div>
      )}

      {footer && (
        <div className="mt-4 pt-3 border-t border-[#E5EAF2] text-xs text-[#526077]">{footer}</div>
      )}
    </div>
  )
}
