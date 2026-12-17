import { AlertTriangle, X } from "lucide-react"
import type { ClassSection } from "@/shared/domain/models"
import { cn } from "@/shared/utils"
import StatusLabel from "@/shared/ui/StatusLabel"
import {
  BUILDER_COLOR_PALETTE,
  BUILDER_LABEL_CLASS,
  sectionOptionLabel,
  type BuilderCartItem,
} from "../builder"

interface CartItemCardProps {
  item: BuilderCartItem
  sections: ClassSection[] | undefined
  loading: boolean
  conflict: boolean
  isOpen: boolean
  parityWarning?: string | null
  onToggleEnabled: (enabled: boolean) => void
  onRemove: () => void
  onSectionChange: (sectionId: string) => void
  onOpenCourse?: () => void
}

export default function CartItemCard({
  item,

  sections,

  loading,

  conflict,

  isOpen,

  parityWarning,

  onToggleEnabled,

  onRemove,

  onSectionChange,
  onOpenCourse,
}: CartItemCardProps) {
  const palette =
    BUILDER_COLOR_PALETTE[item.colorIndex % BUILDER_COLOR_PALETTE.length]

  const selectId = `sb-section-${item.courseId}`

  const noSections = !loading && (sections?.length ?? 0) === 0

  return (
    <div
      className={cn(
        "rounded-xl border p-3.5 space-y-2.5",

        palette,

        !item.enabled && !parityWarning && "opacity-60",
      )}
    >
      <div className="space-y-1.5">
        <div className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={item.enabled}
            disabled={Boolean(parityWarning)}
            onChange={(event) => onToggleEnabled(event.target.checked)}
            aria-label={`Aktifkan ${item.code} di jadwal`}
            aria-describedby={
              parityWarning ? `sb-parity-warning-${item.courseId}` : undefined
            }
            title={parityWarning ?? undefined}
            className="h-4 w-4 shrink-0 cursor-pointer accent-blue-700 disabled:cursor-not-allowed"
          />
          <p className="min-w-0 flex-1 truncate font-heading text-sm font-bold leading-none">
            {item.code}
          </p>
          <button
            type="button"
            onClick={onRemove}
            aria-label={`Hapus ${item.code} dari keranjang`}
            title="Hapus dari keranjang"
            className="-mr-1 flex min-h-8 min-w-8 cursor-pointer items-center justify-center rounded-full transition-colors hover:bg-white/60 hover:text-danger"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        {onOpenCourse ? (
          <button
            type="button"
            onClick={onOpenCourse}
            className="block w-full rounded text-left text-sm leading-snug line-clamp-2 hover:text-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
          >
            {item.name}
          </button>
        ) : (
          <p className="w-full text-sm leading-snug line-clamp-2">
            {item.name}
          </p>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <StatusLabel variant="neutral" className={BUILDER_LABEL_CLASS}>
          {item.type}
        </StatusLabel>
        <StatusLabel variant="neutral" className={BUILDER_LABEL_CLASS}>
          SEM {item.semester}
        </StatusLabel>
        <StatusLabel variant="neutral" className={BUILDER_LABEL_CLASS}>
          {item.credits} SKS
        </StatusLabel>
        <StatusLabel
          variant={isOpen ? "success" : "neutral"}
          className={BUILDER_LABEL_CLASS}
        >
          {isOpen ? "Dibuka" : "Ditutup"}
        </StatusLabel>
      </div>

      <div className="space-y-1">
        <label
          htmlFor={selectId}
          className="text-[10px] font-bold uppercase tracking-wider opacity-70"
        >
          Pilih Kelas
        </label>
        <select
          id={selectId}
          value={item.sectionId ?? ""}
          disabled={loading || noSections || !item.enabled}
          onChange={(event) => onSectionChange(event.target.value)}
          className="h-8 w-full cursor-pointer rounded-xl border border-input bg-surface px-3 text-xs text-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? (
            <option value="">Memuat kelas…</option>
          ) : noSections ? (
            <option value="">Belum ada kelas</option>
          ) : (
            (sections ?? []).map((section) => (
              <option key={section.sectionId} value={section.sectionId}>
                {sectionOptionLabel(section)}
              </option>
            ))
          )}
        </select>
      </div>

      {conflict && item.enabled && (
        <p className="inline-flex items-center gap-1.5 rounded-full bg-danger/10 px-2.5 py-1 text-[11px] font-semibold text-danger">
          <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
          Bentrok dengan mata kuliah lain
        </p>
      )}

      {parityWarning && (
        <p
          id={`sb-parity-warning-${item.courseId}`}
          className="flex items-start gap-1.5 rounded-lg bg-warning-bg px-2.5 py-1.5 text-[11px] font-medium leading-snug text-warning"
        >
          <AlertTriangle
            className="mt-0.5 h-3.5 w-3.5 shrink-0"
            aria-hidden="true"
          />
          <span>{parityWarning}</span>
        </p>
      )}
    </div>
  )
}
