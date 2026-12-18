import type { MouseEvent } from "react"
import StatusLabel from "@/shared/ui/StatusLabel"

interface AcademicPhaseBannerProps {
  isPreKrs: boolean
  manageHref?: string
  onManagePeriod?: (event: MouseEvent<HTMLAnchorElement>) => void
}

export default function AcademicPhaseBanner({
  isPreKrs,
  manageHref,
  onManagePeriod,
}: AcademicPhaseBannerProps) {
  if (!isPreKrs) return null

  return (
    <div
      role="status"
      aria-label="Informasi masa pra-KRS"
      className="shrink-0 border-b border-blue-100 bg-blue-50"
    >
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 px-3 py-1 sm:px-4 sm:py-1.5 md:px-6">
        <StatusLabel variant="info" className="min-h-5 px-2 py-0.5 text-[11px]">
          Masa pra-KRS
        </StatusLabel>
        <p className="min-w-0 flex-1 text-xs font-medium leading-4 text-navy sm:text-[13px] sm:leading-5">
          Mata kuliah aktif mengacu pada semester berikutnya.
        </p>
        {manageHref && (
          <a
            href={manageHref}
            onClick={onManagePeriod}
            className="hidden min-h-6 shrink-0 items-center rounded-full px-2 text-xs font-semibold text-navy underline-offset-2 transition-colors hover:bg-blue-100 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 sm:inline-flex"
          >
            Kelola periode
          </a>
        )}
      </div>
    </div>
  )
}
