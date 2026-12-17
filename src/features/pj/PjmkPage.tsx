import { useEffect, useState } from "react"
import { AlertTriangle, RefreshCw } from "lucide-react"
import { apiErrorMessage } from "@/shared/api/client"
import StatusLabel from "@/shared/ui/StatusLabel"
import PjmkMeetingModal from "@/features/pj/components/PjmkMeetingModal"
import {
  schedulingService,
  type MyPjmkItem,
} from "@/features/scheduling/schedulingService"

export default function PjmkPage() {
  const [state, setState] = useState<
    "loading" | "error" | "assigned" | "not-pjmk"
  >("loading")
  const [items, setItems] = useState<MyPjmkItem[]>([])
  const [selected, setSelected] = useState<MyPjmkItem | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let active = true
    setState("loading")
    setError(null)
    schedulingService
      .getMyPjmk()
      .then((response) => {
        if (!active) return
        setItems(response.data)
        setState(response.data.length > 0 ? "assigned" : "not-pjmk")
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
    <section aria-label="PJMK" className="space-y-6">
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
              onClick={() => setSelected(item)}
              aria-label={`Atur jadwal mengajar ${item.course_code}, ${item.course_name}`}
              className="flex min-h-36 flex-col gap-3 rounded-xl border border-border bg-card p-4 text-left transition-colors hover:border-navy/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
            >
              <span className="min-w-0">
                <span className="block font-mono text-sm font-bold text-navy">
                  {item.course_code}
                </span>
                <span className="mt-1 block text-sm font-semibold text-foreground line-clamp-2">
                  {item.course_name}
                </span>
              </span>
              <span className="flex flex-wrap items-center gap-2">
                <StatusLabel variant="neutral">{item.type}</StatusLabel>
              </span>
              <span className="mt-auto flex items-baseline justify-between gap-2 border-t border-border pt-2 text-sm text-muted">
                <span>Semester {item.semester ?? "-"}</span>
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
