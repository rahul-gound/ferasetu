import * as React from "react"
import { ArrowLeft } from "lucide-react"
import { Link } from "react-router-dom"
import { cn } from "@/lib/utils"

export interface PageHeaderProps {
  title: React.ReactNode
  subtitle?: React.ReactNode
  badge?: React.ReactNode
  action?: React.ReactNode
  secondaryAction?: React.ReactNode
  backHref?: string
  onBack?: () => void
  backLabel?: string
  breadcrumbs?: React.ReactNode
  className?: string
  children?: React.ReactNode
}

export function PageHeader({
  title,
  subtitle,
  badge,
  action,
  secondaryAction,
  backHref,
  onBack,
  backLabel = "Back",
  breadcrumbs,
  className,
  children,
}: PageHeaderProps) {
  const renderBackControl = () => {
    if (backHref) {
      return (
        <Link
          to={backHref}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#526077] hover:text-[#0052FF] transition-colors mb-2 w-fit"
        >
          <ArrowLeft className="h-3.5 w-3.5" strokeWidth={2} />
          <span>{backLabel}</span>
        </Link>
      )
    }
    if (onBack) {
      return (
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#526077] hover:text-[#0052FF] transition-colors mb-2 w-fit"
        >
          <ArrowLeft className="h-3.5 w-3.5" strokeWidth={2} />
          <span>{backLabel}</span>
        </button>
      )
    }
    return null
  }

  return (
    <div className={cn("flex flex-col gap-4 pb-6 border-b border-slate-200/80", className)}>
      {breadcrumbs && <div className="text-xs font-medium text-[#475569]">{breadcrumbs}</div>}
      {renderBackControl()}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-display text-xl leading-7 sm:text-2xl sm:leading-8 font-bold tracking-tight text-[#0F172A]">
              {title}
            </h1>
            {badge && <div className="inline-flex items-center">{badge}</div>}
          </div>
          {subtitle && (
            <p className="text-sm leading-5 text-[#475569] max-w-xl">{subtitle}</p>
          )}
        </div>
        {(action || secondaryAction) && (
          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 shrink-0">
            {secondaryAction}
            {action}
          </div>
        )}
      </div>
      {children && <div className="mt-1">{children}</div>}
    </div>
  )
}
