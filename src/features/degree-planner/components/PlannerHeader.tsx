import { useState } from "react"
import { type AuthUser } from "@/features/auth/authService"
import {
  Sparkles,
  RotateCcw,
  CheckCircle2,
  Clock,
  GripVertical,
  Copy,
  Plus,
  Trash2,
  ChevronDown,
  Pencil,
  AlertTriangle,
} from "lucide-react"
import { PlacedCourse } from "@/features/degree-planner/types"
import type { DegreePlanDraft } from "@/shared/domain/plan"
import DraftNameDialog from "@/features/degree-planner/components/DraftNameDialog"

interface PlannerHeaderProps {
  appliedSummary?: {
    program_studi: string
    total_credits: number
    target_semester: number
    focus_tracks: string[]
    note?: string
  } | null

  onResetPlan?: () => void
  dragging: {
    course: PlacedCourse
    fromSem: number | "bank"
    fromIndex?: number
  } | null

  currentUser?: AuthUser | null
  drafts?: Pick<DegreePlanDraft, "id" | "name">[]
  activeDraftId?: string
  title?: string
  storage?: "server" | "perangkat"
  draftNamePrefix?: string
  onSwitchDraft?: (draftId: string) => void
  onCreateDraft?: (name: string) => void | Promise<void>
  onRenameDraft?: (name: string) => void | Promise<void>
  onDuplicateDraft?: () => void | Promise<void>
  onDeleteDraft?: (draftId: string) => void
  saveError?: string | null
  onRetrySave?: () => void
  onResetDraft?: () => void
  isSaving?: boolean
  lastSaved?: Date | null
  planHasWarning?: boolean
}

export default function PlannerHeader({
  appliedSummary,

  onResetPlan,

  dragging,

  currentUser,
  drafts,
  activeDraftId,
  title = "Skenario Rencana Studi",
  storage = "server",
  draftNamePrefix = "Rencana Studi",
  onSwitchDraft,
  onCreateDraft,
  onRenameDraft,
  onDuplicateDraft,

  onDeleteDraft,

  onResetDraft,

  isSaving,

  lastSaved,

  planHasWarning,

  saveError,

  onRetrySave,
}: PlannerHeaderProps) {
  const [nameDialog, setNameDialog] = useState<{
    mode: "create" | "rename"
    initialName: string
  } | null>(null)

  const nextDraftName = (): string => {
    const prefix = draftNamePrefix.trim() || "Rencana Studi"
    const escaped = prefix.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
    const pattern = new RegExp(`^${escaped} (\\d+)$`)
    const highest = (drafts ?? []).reduce((max, draft) => {
      const match = pattern.exec(draft.name.trim())
      return match ? Math.max(max, Number(match[1])) : max
    }, 0)
    return `${prefix} ${Math.max(highest, drafts?.length ?? 0) + 1}`
  }

  const savedLabel = lastSaved
    ? `Tersimpan ${lastSaved.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })}`
    : storage === "perangkat"
      ? "Tersimpan di perangkat"
      : "Tersimpan di server"

  return (
    <>
      {appliedSummary && (
        <div className="mb-4 p-4 bg-teal/15 border border-teal/40 rounded-xl flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between animate-in fade-in duration-300">
          <div className="flex items-center gap-3">
            <div className="p-2 brand-gradient text-white rounded-lg shadow-sm">
              <Sparkles className="w-5 h-5 text-white" />
            </div>
            <div>
              <h4 className="font-heading font-bold text-sm brand-gradient bg-clip-text text-transparent flex items-center gap-2">
                Rencana Studi Personalisasi Compass AI
                <span className="text-[10px] font-mono px-2 py-0.5 brand-gradient text-white rounded-full">
                  {appliedSummary.program_studi}
                </span>
              </h4>
              <p className="text-xs text-muted">
                Target Lulus:{" "}
                <strong>Semester {appliedSummary.target_semester}</strong>,
                Total Beban: <strong>{appliedSummary.total_credits} SKS</strong>
                , Fokus:{" "}
                <strong>{appliedSummary.focus_tracks.join(", ")}</strong>
              </p>
            </div>
          </div>
          {onResetPlan && (
            <button
              onClick={onResetPlan}
              className="min-h-9 min-w-11 self-start px-4 text-xs font-medium text-navy hover:bg-navy/10 rounded-full transition-colors flex items-center justify-center gap-1.5 border border-navy/20 cursor-pointer sm:self-auto"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Default
            </button>
          )}
        </div>
      )}

      {currentUser?.role === "admin" && (
        <div className="mb-3 px-3.5 py-2 rounded-xl bg-teal-100 border border-teal-500/40 text-navy text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-teal-700 flex-shrink-0" />
            <span>
              <strong>Mode Administrator FTMM:</strong> Anda memiliki kewenangan
              inspeksi master kurikulum &amp; simulasi alur prasyarat 8 semester
              untuk seluruh program studi.
            </span>
          </div>
          <span className="font-mono text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded bg-surface border border-border">
            Super Admin Access
          </span>
        </div>
      )}
      {currentUser?.role === "lecturer" && (
        <div className="mb-3 px-3.5 py-2 rounded-xl bg-navy/10 border border-navy/20 text-navy text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-teal flex-shrink-0" />
            <span>
              <strong>Mode Dosen Wali / Pembina Akademik:</strong> Anda dapat
              meninjau alur rencana studi mahasiswa, memeriksa kepatuhan
              prasyarat, dan mengevaluasi distribusi beban SKS.
            </span>
          </div>
          <span className="font-mono text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded bg-surface border border-border">
            Advising Mode
          </span>
        </div>
      )}

      {drafts && drafts.length > 0 && (
        <div className="mb-4 rounded-xl border border-border bg-surface p-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
              <label
                htmlFor="draft-selector"
                className="whitespace-nowrap font-heading text-base font-bold brand-gradient bg-clip-text text-transparent md:text-xl"
              >
                {title}
              </label>
              <div className="flex w-full items-center gap-1.5 sm:w-auto">
                <div className="relative min-w-0 flex-1 sm:w-48 sm:flex-none">
                  <select
                    id="draft-selector"
                    value={activeDraftId}
                    onChange={(e) => onSwitchDraft?.(e.target.value)}
                    className="h-9 min-h-9 w-full cursor-pointer appearance-none rounded-full border border-border bg-surface py-0 pl-4 pr-9 text-xs font-semibold text-foreground transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
                  >
                    {drafts.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
                    aria-hidden="true"
                  />
                </div>
                {onRenameDraft && (
                  <button
                    type="button"
                    onClick={() => {
                      const current =
                        drafts.find((draft) => draft.id === activeDraftId)
                          ?.name || `${draftNamePrefix} 1`
                      setNameDialog({ mode: "rename", initialName: current })
                    }}
                    title="Ganti nama skenario"
                    aria-label="Ganti nama skenario"
                    className="inline-flex min-h-9 min-w-11 shrink-0 cursor-pointer items-center justify-center rounded-full border border-border bg-surface text-navy transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2"
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <div
                className="mr-1 flex items-center gap-1.5 text-xs font-medium"
                role="status"
                aria-live="polite"
              >
                {isSaving ? (
                  <span className="flex items-center gap-1 text-warning">
                    <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                    Menyimpan ke server...
                  </span>
                ) : saveError ? (
                  <span className="text-orange">Gagal menyimpan</span>
                ) : (
                  <span
                    className={
                      planHasWarning
                        ? "flex items-center gap-1 text-danger"
                        : "flex items-center gap-1 text-muted"
                    }
                  >
                    {planHasWarning ? (
                      <AlertTriangle
                        className="w-3.5 h-3.5"
                        aria-hidden="true"
                      />
                    ) : (
                      <CheckCircle2
                        className="w-3.5 h-3.5 text-teal-dark"
                        aria-hidden="true"
                      />
                    )}
                    {savedLabel}
                  </span>
                )}
              </div>

              {onResetDraft && (
                <button
                  type="button"
                  onClick={onResetDraft}
                  title="Reset skenario ke kondisi awal"
                  aria-label="Reset skenario ke kondisi awal"
                  className="flex min-h-9 min-w-11 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-border bg-surface px-3 text-xs font-semibold text-navy transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Reset</span>
                </button>
              )}

              {onDeleteDraft && activeDraftId && (
                <button
                  type="button"
                  onClick={() => onDeleteDraft(activeDraftId)}
                  disabled={(drafts?.length ?? 0) <= 1}
                  title={
                    (drafts?.length ?? 0) <= 1
                      ? "Minimal satu skenario harus tersimpan"
                      : "Hapus skenario aktif"
                  }
                  aria-label="Hapus skenario aktif"
                  className="flex min-h-9 min-w-11 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-border bg-surface px-3 text-xs font-semibold text-navy transition-colors hover:border-danger/30 hover:bg-danger/10 hover:text-danger focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-border disabled:hover:bg-surface disabled:hover:text-navy"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Hapus</span>
                </button>
              )}

              {onDuplicateDraft && (
                <button
                  type="button"
                  onClick={onDuplicateDraft}
                  title="Salin skenario aktif sebagai draft baru"
                  aria-label="Salin skenario aktif sebagai draft baru"
                  className="flex min-h-9 min-w-11 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-border bg-surface px-3 text-xs font-semibold text-navy transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2"
                >
                  <Copy className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Salin Skenario</span>
                </button>
              )}

              {onCreateDraft && (
                <button
                  type="button"
                  onClick={() =>
                    setNameDialog({
                      mode: "create",
                      initialName: nextDraftName(),
                    })
                  }
                  title="Buat skenario rencana studi baru"
                  aria-label="Buat skenario rencana studi baru"
                  className="flex min-h-9 min-w-11 cursor-pointer items-center justify-center gap-1.5 rounded-full brand-gradient px-3 text-xs font-semibold text-white transition hover:brightness-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Skenario Baru</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {saveError && (
        <div
          role="alert"
          className="mb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl border border-orange/40 bg-orange/10 px-3.5 py-2.5"
        >
          <span className="text-xs font-medium text-orange">{saveError}</span>
          {onRetrySave && (
            <button
              type="button"
              onClick={onRetrySave}
              disabled={isSaving}
              className="self-start sm:self-auto min-h-9 px-4 text-xs font-semibold text-navy bg-surface border border-border rounded-full hover:bg-navy/5 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
            >
              Coba lagi
            </button>
          )}
        </div>
      )}

      {nameDialog && (
        <DraftNameDialog
          mode={nameDialog.mode}
          initialName={nameDialog.initialName}
          onClose={() => setNameDialog(null)}
          onConfirm={async (name) => {
            if (nameDialog.mode === "rename") {
              await onRenameDraft?.(name)
              return
            }
            await onCreateDraft?.(name)
          }}
        />
      )}

      {dragging && (
        <div className="mb-3 p-3 bg-navy/5 border border-navy/15 rounded-lg flex items-center gap-3 text-sm flex-shrink-0 animate-in fade-in duration-150">
          <GripVertical className="w-4 h-4 text-navy/40" />
          <span className="text-navy">
            <strong>{dragging.course.name}</strong> — dapat dipindah ke{" "}
            {dragging.course.semester_fixed === false ? (
              <strong>semester mana pun</strong>
            ) : (
              <>
                semester{" "}
                <strong>
                  {dragging.course.parity === "odd" ? "ganjil" : "genap"}
                </strong>
              </>
            )}{" "}
            dan diatur urutan atas/bawah.
          </span>
        </div>
      )}
    </>
  )
}
