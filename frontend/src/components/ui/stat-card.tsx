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
        "relative rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 transition-colors duration-200 hover:border-slate-300",
        className
      )}
      {...props}
    >
      <div className="flex items-center justify-between gap-2 mb-2.5">
        <p className="text-xs font-medium text-[#475569] truncate">{title}</p>
        <div className="flex items-center gap-2 shrink-0">
          {badge}
          {icon && (
            <div className={cn("flex h-8 w-8 items-center justify-center rounded-xl", iconTone)}>
              {icon}
            </div>
          )}
        </div>
      </div>

      <div className="flex items-baseline gap-1">
        {currency && (
          <span className="text-base font-semibold text-[#475569] tabular-nums">{currency}</span>
        )}
        <div className="font-display text-[28px] leading-[34px] font-bold tracking-tight text-[#0F172A] tabular-nums">
          {value}
        </div>
      </div>

      {(trend || subtitle) && (
        <div className="mt-2 flex flex-wrap items-center gap-2 text-xs leading-4">
          {trend && (
            <span
              className={cn(
                "inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-medium tabular-nums",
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
          {subtitle && <span className="text-[#475569] leading-4">{subtitle}</span>}
        </div>
      )}

      {footer && (
        <div className="mt-4 pt-3 border-t border-slate-100 text-xs text-[#475569]">{footer}</div>
      )}
    </div>
  )
}
