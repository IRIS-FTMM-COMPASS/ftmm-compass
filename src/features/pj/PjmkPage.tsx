import { useEffect, useState } from "react"
import { AlertTriangle, RefreshCw } from "lucide-react"
import { apiErrorMessage } from "@/shared/api/client"
import { schedulingService } from "@/features/scheduling/schedulingService"

export default function PjmkPage() {
  const [state, setState] = useState<
    "loading" | "error" | "assigned" | "not-pjmk"
  >("loading")
  const [error, setError] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let active = true
    setState("loading")
    setError(null)
    schedulingService
      .getMyPjmk()
      .then((response) => {
        if (active) setState(response.data.length > 0 ? "assigned" : "not-pjmk")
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
    <section aria-labelledby="pjmk-title" className="space-y-6">
      <h1
        id="pjmk-title"
        className="font-heading text-2xl font-bold text-foreground md:text-3xl"
      >
        PJMK
      </h1>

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
            className="inline-flex min-h-9 items-center justify-center gap-2 rounded-full border border-orange bg-surface px-4 text-sm font-semibold text-orange transition-colors hover:bg-orange/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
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
        <div className="rounded-xl border border-dashed border-border bg-card px-6 py-10 text-center text-sm text-muted">
          Halaman PJMK belum tersedia.
        </div>
      )}
    </section>
  )
}
