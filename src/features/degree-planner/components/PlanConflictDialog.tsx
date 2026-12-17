import ModalShell from "@/shared/ui/course/ModalShell"
import type { PlanConflict } from "@/features/degree-planner/state/degreeDrafts"

interface PlanConflictDialogProps {
  conflict: PlanConflict | null
  onConfirm: () => void
  onCancel: () => void
}

export default function PlanConflictDialog({
  conflict,

  onConfirm,

  onCancel,
}: PlanConflictDialogProps) {
  if (!conflict) return null

  return (
    <ModalShell
      onClose={onCancel}
      labelledBy="plan-conflict-title"
      overlayClassName="backdrop-blur-xs"
      panelClassName="w-full max-w-md rounded-2xl border border-border bg-surface p-5 shadow-2xl"
    >
      <h2
        id="plan-conflict-title"
        className="font-heading text-lg font-bold brand-gradient bg-clip-text text-transparent"
      >
        {conflict.title}
      </h2>
      <p id="plan-conflict-message" className="mt-2 text-sm text-navy/80">
        {conflict.message}
      </p>
      <div className="mt-5 flex flex-wrap justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="min-h-9 rounded-full border border-border px-4 text-sm font-semibold text-navy transition-colors hover:border-danger/40 hover:bg-danger-bg hover:text-danger cursor-pointer"
        >
          Batalkan
        </button>
        <button
          type="button"
          onClick={onConfirm}
          className="min-h-9 rounded-full bg-navy-light px-4 text-sm font-semibold text-white hover:bg-navy cursor-pointer"
        >
          {conflict.confirmLabel}
        </button>
      </div>
    </ModalShell>
  )
}
