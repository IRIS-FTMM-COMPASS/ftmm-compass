import { useState } from "react"
import { X } from "lucide-react"
import { cn } from "@/shared/utils"
import { PlacedCourse, isCompleted } from "@/features/degree-planner/types"
import {
  evaluatePrerequisites,
  type PrerequisiteStatus,
} from "@/shared/domain/prerequisites"
import ModalShell from "@/shared/ui/course/ModalShell"
import StatusLabel from "@/shared/ui/StatusLabel"
import WorkloadGrid from "@/shared/ui/course/WorkloadGrid"

interface CourseInspectModalProps {
  course: PlacedCourse | null
  currentSem: number
  allPlan: Record<number, PlacedCourse[]>
  onClose: () => void
  onOpenInCourseFinder?: (course: PlacedCourse) => void
  onMarkPassed?: (
    course: PlacedCourse,
    grade: string,
  ) => Promise<{ ok: boolean; error: string | null }>
  onUnmarkPassed?: (recordId: string) => Promise<boolean>
  isMutatingRecord?: boolean
  completedGrade?: string | null
  passBlockedReason?: string | null
}

const PASSING_GRADES = ["A", "AB", "B", "BC", "C", "D"]

function prerequisiteCaption(status: PrerequisiteStatus["status"]): string {
  if (status === "satisfied") return "Prasyarat sudah terpenuhi."
  if (status === "administrative") return "Syarat administratif perlu dipenuhi."
  return "Prasyarat belum terpenuhi."
}

export default function CourseInspectModal({
  course,

  currentSem,

  allPlan,

  onClose,

  onOpenInCourseFinder,

  onMarkPassed,

  onUnmarkPassed,

  isMutatingRecord,

  completedGrade,

  passBlockedReason,
}: CourseInspectModalProps) {
  const [grade, setGrade] = useState("A")

  const [actionError, setActionError] = useState<string | null>(null)

  if (!course) return null

  const completed = isCompleted(course)

  const evaluatedPrereqs = evaluatePrerequisites(course, allPlan, currentSem)

  return (
    <ModalShell
      onClose={onClose}
      labelledBy="course-inspect-title"
      overlayClassName="bg-navy-dark/60 animate-in fade-in duration-200"
      panelClassName="bg-surface border border-border rounded-2xl shadow-2xl max-w-lg w-full max-h-[90vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-200"
    >
      <div className="flex items-start justify-between gap-3 border-b border-border p-5">
        <div className="min-w-0 flex-1">
          <p className="font-mono text-xs font-semibold text-navy">
            {course.code || course.id}
          </p>
          <h3
            id="course-inspect-title"
            className="mt-1 font-heading text-lg font-bold leading-snug brand-gradient bg-clip-text text-transparent"
          >
            {course.name}
          </h3>
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <StatusLabel variant="neutral">{course.type}</StatusLabel>
            <StatusLabel variant="neutral">{course.credits} SKS</StatusLabel>
            <StatusLabel variant={completed ? "success" : "info"}>
              {completed ? "Lulus" : "Direncanakan"}
            </StatusLabel>
          </div>
          <p className="mt-2 text-xs font-medium text-navy">
            Ditempatkan di semester {currentSem}
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="inline-flex min-h-9 min-w-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted transition-colors hover:bg-accent hover:text-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
          aria-label="Tutup jendela informasi mata kuliah"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      <div className="flex-1 space-y-5 overflow-y-auto p-5">
        {(onMarkPassed || onUnmarkPassed) && (
          <div className="rounded-xl border border-border bg-background p-3.5">
            {completed ? (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm text-foreground">
                  Tercatat <strong>lulus</strong>
                  {completedGrade ? (
                    <>
                      {" "}
                      dengan nilai <strong>{completedGrade}</strong>
                    </>
                  ) : null}
                  .
                </span>
                {onUnmarkPassed && (
                  <button
                    type="button"
                    disabled={isMutatingRecord}
                    onClick={async () => {
                      setActionError(null)

                      const ok = await onUnmarkPassed(course.id)

                      if (!ok) {
                        setActionError(
                          "Gagal membatalkan status lulus mata kuliah.",
                        )
                      }
                    }}
                    className="inline-flex min-h-9 cursor-pointer items-center justify-center rounded-full border border-border bg-surface px-4 text-xs font-semibold text-danger transition-colors hover:border-danger/30 hover:bg-danger-bg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Batalkan status lulus
                  </button>
                )}
              </div>
            ) : (
              onMarkPassed && (
                <div className="flex flex-wrap items-center gap-2">
                  <label
                    htmlFor="record-grade"
                    className="text-sm font-medium text-foreground"
                  >
                    Nilai akhir
                  </label>
                  <select
                    id="record-grade"
                    value={grade}
                    onChange={(e) => setGrade(e.target.value)}
                    disabled={isMutatingRecord || Boolean(passBlockedReason)}
                    aria-label="Nilai akhir"
                    className="min-h-11 w-20 cursor-pointer appearance-none rounded-xl border border-border bg-surface px-3 text-center text-sm font-semibold text-foreground focus:border-blue-700 focus:outline-none focus:ring-1 focus:ring-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {PASSING_GRADES.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={isMutatingRecord || Boolean(passBlockedReason)}
                    onClick={async () => {
                      if (passBlockedReason) {
                        setActionError(passBlockedReason)
                        return
                      }
                      setActionError(null)

                      const result = await onMarkPassed(course, grade)

                      if (!result.ok) {
                        setActionError(
                          result.error ??
                            "Gagal menandai mata kuliah selesai. Coba lagi.",
                        )
                      }
                    }}
                    className="inline-flex min-h-9 cursor-pointer items-center justify-center rounded-full brand-gradient px-4 text-xs font-semibold text-white transition hover:brightness-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {isMutatingRecord ? "Menyimpan..." : "Tandai selesai"}
                  </button>
                </div>
              )
            )}
            {!completed && passBlockedReason && (
              <p
                role="status"
                className="mt-2 text-xs font-medium leading-relaxed text-danger"
              >
                {passBlockedReason}
              </p>
            )}
            {actionError && (
              <p role="alert" className="mt-2 text-xs text-danger">
                {actionError}
              </p>
            )}
          </div>
        )}

        {course.workload && (
          <div>
            <h4 className="mb-2 font-heading text-sm font-bold text-foreground">
              Distribusi Jam &amp; Beban Belajar
            </h4>
            <WorkloadGrid workload={course.workload} />
          </div>
        )}

        <div>
          <h4 className="mb-2 font-heading text-sm font-bold text-foreground">
            Validasi Prasyarat Akademik
          </h4>

          {evaluatedPrereqs.length === 0 ? (
            <div className="rounded-xl border border-border bg-background p-3 text-xs text-muted">
              Tidak ada mata kuliah prasyarat wajib untuk mengambil mata kuliah
              ini.
            </div>
          ) : (
            <div className="space-y-2">
              {evaluatedPrereqs.map((item, idx) => {
                const unmet =
                  item.status === "missing" || item.status === "warning"
                return (
                  <div
                    key={`${item.node.id}-${idx}`}
                    className={cn(
                      "rounded-xl border p-3 transition-colors",

                      item.status === "satisfied" &&
                        "border-success/30 bg-success-bg",

                      unmet && "border-danger/30 bg-danger-bg",

                      item.status === "administrative" &&
                        "border-border bg-background",
                    )}
                  >
                    <p
                      className={cn(
                        "font-heading text-sm font-bold leading-snug",

                        unmet && "text-danger",

                        item.status === "satisfied" && "text-success",

                        item.status === "administrative" && "text-foreground",
                      )}
                    >
                      {item.node.name || item.node.id}
                    </p>
                    <p
                      className={cn(
                        "mt-1 text-xs leading-relaxed",

                        unmet && "text-danger",

                        item.status === "satisfied" && "text-success",

                        item.status === "administrative" && "text-muted",
                      )}
                    >
                      {prerequisiteCaption(item.status)}
                    </p>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>

      {onOpenInCourseFinder && (
        <div className="flex justify-end border-t border-border p-4">
          <button
            type="button"
            onClick={() => {
              onOpenInCourseFinder(course)
              onClose()
            }}
            className="inline-flex min-h-9 cursor-pointer items-center justify-center rounded-full brand-gradient px-4 text-xs font-semibold text-white transition hover:brightness-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2"
          >
            Detail mata kuliah
          </button>
        </div>
      )}
    </ModalShell>
  )
}
