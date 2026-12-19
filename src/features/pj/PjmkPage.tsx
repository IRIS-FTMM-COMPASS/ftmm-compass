import { useEffect, useState } from "react"
import { AlertTriangle, CalendarClock, RefreshCw } from "lucide-react"
import { apiErrorMessage } from "@/shared/api/client"
import StatusLabel from "@/shared/ui/StatusLabel"
import { semesterLabel } from "@/shared/domain/academics"
import { cn } from "@/shared/utils"
import PjmkMeetingModal, {
  FIXED_MATERIALS,
} from "@/features/pj/components/PjmkMeetingModal"
import {
  schedulingService,
  type MyPjmkClass,
  type MyPjmkItem,
} from "@/features/scheduling/schedulingService"

function formatDeadline(value?: string | null): string {
  if (!value) return "Belum ditetapkan"
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return "Belum ditetapkan"
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "long",
    timeStyle: "short",
  }).format(date)
}

interface MeetingProgress {
  filled: number
  total: number
}

function meetingProgress(classes: MyPjmkClass[]): MeetingProgress {
  let filled = 0
  let total = 0
  for (const entry of classes) {
    for (const meeting of entry.meetings) {
      if (FIXED_MATERIALS[meeting.meeting_number] !== undefined) continue
      total += 1
      if (meeting.material?.trim() && meeting.instructor_reference_id) {
        filled += 1
      }
    }
  }
  return { filled, total }
}

function ProgressBadge({ filled, total }: MeetingProgress) {
  const done = filled >= total
  const partial = !done && filled > 0
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold",
        done && "border-success/40 text-success",
        partial && "border-warning/40 text-warning",
        !done && !partial && "border-border text-muted",
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "h-1.5 w-1.5 rounded-full",
          done && "bg-success",
          partial && "bg-warning",
          !done && !partial && "bg-muted",
        )}
      />
      {`${done ? "Sudah diisi" : partial ? "Sebagian" : "Belum diisi"}, ${filled}/${total}`}
    </span>
  )
}

export default function PjmkPage() {
  const [state, setState] = useState<
    "loading" | "error" | "assigned" | "not-pjmk"
  >("loading")
  const [items, setItems] = useState<MyPjmkItem[]>([])
  const [progressByCourse, setProgressByCourse] = useState<
    Record<string, MeetingProgress>
  >({})
  const [deadline, setDeadline] = useState<string | null>(null)
  const [deadlinePassed, setDeadlinePassed] = useState(false)
  const [selected, setSelected] = useState<MyPjmkItem | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let active = true
    setState("loading")
    setError(null)
    setProgressByCourse({})
    schedulingService
      .getMyPjmk()
      .then((response) => {
        if (!active) return
        setItems(response.data)
        setDeadline(response.meta?.pjmk_deadline ?? null)
        setDeadlinePassed(Boolean(response.meta?.deadline_passed))
        setState(response.data.length > 0 ? "assigned" : "not-pjmk")
        const courses = response.data
        if (courses.length > 0) {
          // shortcut: one detail request per course; add a batch field to the list endpoint if N grows
          Promise.all(
            courses.map((course) =>
              schedulingService
                .getMyPjmkDetail(course.curriculum_course_id)
                .then(
                  (detail) =>
                    [
                      course.curriculum_course_id,
                      meetingProgress(detail.data.classes),
                    ] as const,
                )
                .catch(() => null),
            ),
          ).then((entries) => {
            if (!active) return
            const next: Record<string, MeetingProgress> = {}
            for (const entry of entries) {
              if (entry) next[entry[0]] = entry[1]
            }
            setProgressByCourse(next)
          })
        }
      })
      .catch((cause) => {
        if (!active) return
        setState("error")
        setError(apiErrorMessage(cause, "Status PJMK tidak dapat dimuat."))
      })
    return () => {
      active = false
    }
  }, [reloadKey])

  return (
    <section aria-label="Tim Pengajar" className="space-y-6">
      {state === "assigned" && (
        <div
          className={
            deadlinePassed
              ? "flex items-start gap-3 rounded-xl border border-warning/40 bg-warning-bg px-4 py-3 text-sm text-navy"
              : "flex items-start gap-3 rounded-xl border border-border bg-surface px-4 py-3 text-sm text-navy"
          }
        >
          {deadlinePassed ? (
            <AlertTriangle
              className="mt-0.5 h-5 w-5 shrink-0 text-warning"
              aria-hidden="true"
            />
          ) : (
            <CalendarClock
              className="mt-0.5 h-5 w-5 shrink-0 text-navy"
              aria-hidden="true"
            />
          )}
          <div className="space-y-1">
            <p className="font-semibold">
              Batas pengisian PJMK: {formatDeadline(deadline)}
            </p>
            <p className="text-xs text-muted">
              {deadlinePassed
                ? "Batas sudah lewat. Rencana pertemuan M1-M16 dikunci; hubungi admin bila perlu perubahan."
                : "Rencana pertemuan M1-M16 dapat diisi hingga batas waktu ini."}
            </p>
          </div>
        </div>
      )}
      {state === "loading" && (
        <p
          role="status"
          className="rounded-xl border border-border bg-surface px-6 py-10 text-center text-sm text-muted"
        >
          Memuat status PJMK...
        </p>
      )}

      {state === "error" && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-xl border border-orange/30 bg-orange/10 p-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <span className="text-sm text-navy">{error}</span>
          <button
            type="button"
            onClick={() => setReloadKey((key) => key + 1)}
            className="inline-flex min-h-9 cursor-pointer items-center justify-center gap-2 rounded-full border border-orange bg-surface px-4 text-sm font-semibold text-orange transition-colors hover:bg-orange/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" /> Coba lagi
          </button>
        </div>
      )}

      {state === "not-pjmk" && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-xl border border-warning/40 bg-warning-bg px-4 py-3"
        >
          <AlertTriangle
            aria-hidden
            className="mt-0.5 h-5 w-5 shrink-0 text-warning"
          />
          <div>
            <p className="text-sm font-semibold text-foreground">
              Anda bukan PJMK mata kuliah pada periode ini.
            </p>
            <p className="mt-1 text-sm text-muted">
              Halaman ini hanya terisi untuk dosen yang ditugaskan sebagai PJMK.
            </p>
          </div>
        </div>
      )}

      {state === "assigned" && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {items.map((item) => (
            <button
              key={item.curriculum_course_id}
              type="button"
              disabled={deadlinePassed}
              onClick={() => setSelected(item)}
              aria-label={`Atur jadwal mengajar ${item.course_code}, ${item.course_name}`}
              title={
                deadlinePassed ? "Batas pengisian PJMK sudah lewat." : undefined
              }
              className="flex min-h-36 flex-col gap-3 rounded-xl border border-border bg-card p-4 text-left transition-colors hover:border-navy/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:border-border"
            >
              <span className="min-w-0">
                <span className="flex items-center justify-between gap-2">
                  <span className="font-mono text-sm font-bold text-navy">
                    {item.course_code}
                  </span>
                  {progressByCourse[item.curriculum_course_id]?.total ? (
                    <ProgressBadge
                      {...progressByCourse[item.curriculum_course_id]}
                    />
                  ) : null}
                </span>
                <span className="mt-1 block text-sm font-semibold text-foreground line-clamp-2">
                  {item.course_name}
                </span>
              </span>
              <span className="flex flex-wrap items-center gap-2">
                <StatusLabel variant="neutral">{item.type}</StatusLabel>
              </span>
              <span className="mt-auto flex items-baseline justify-between gap-2 border-t border-border pt-2 text-sm text-muted">
                <span>{semesterLabel(item.semester)}</span>
                <span>{item.credits} SKS</span>
              </span>
            </button>
          ))}
        </div>
      )}

      {selected && (
        <PjmkMeetingModal
          key={selected.curriculum_course_id}
          item={selected}
          onClose={() => setSelected(null)}
        />
      )}
    </section>
  )
}
