import type { ReactNode } from "react"
import { cn } from "@/shared/utils"

export interface SectionLabelProps {
  children: ReactNode
  className?: string
}

export default function SectionLabel({
  children,
  className,
}: SectionLabelProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center justify-center whitespace-nowrap rounded-full bg-navy/10 px-1.5 py-0.5 font-sans text-[9px] font-bold uppercase leading-none tracking-wide text-navy",
        className,
      )}
    >
      {children}
    </span>
  )
}
