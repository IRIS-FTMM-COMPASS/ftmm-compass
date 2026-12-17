import type { ReactNode } from "react"
import { cn } from "@/shared/utils"

export type StatusLabelVariant =
  | "qualified"
  | "success"
  | "warning"
  | "danger"
  | "info"
  | "neutral"
  | "teal"

const VARIANT_CLASS: Record<StatusLabelVariant, string> = {
  qualified: "bg-teal-700 text-white",
  success: "bg-success-bg text-success",
  warning: "bg-warning-bg text-warning",
  danger: "bg-danger-bg text-danger",
  info: "bg-info-bg text-navy",
  neutral: "bg-neutral-bg text-gray-600",
  teal: "bg-teal-100 text-teal-700",
}

export interface StatusLabelProps {
  variant: StatusLabelVariant
  className?: string
  children: ReactNode
}

export default function StatusLabel({
  variant,
  className,
  children,
}: StatusLabelProps) {
  return (
    <span
      className={cn(
        "inline-flex min-h-6 items-center justify-center rounded-full px-2.5 py-1 font-sans text-[11px] font-bold uppercase leading-none tracking-wide whitespace-nowrap",
        VARIANT_CLASS[variant],
        className,
      )}
    >
      {children}
    </span>
  )
}
