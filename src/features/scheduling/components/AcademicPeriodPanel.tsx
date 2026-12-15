import { useEffect, useState } from "react"
import { RefreshCw } from "lucide-react"
import { apiErrorMessage } from "@/shared/api/client"
import { cn } from "@/shared/utils"
import ConfirmDialog from "@/shared/ui/ConfirmDialog"
import StatusLabel from "@/shared/ui/StatusLabel"
import {
  schedulingService,
  type AdminAcademicPeriodItem,
} from "../schedulingService"

const buttonClass =
  "inline-flex min-h-9 items-center justify-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"

function periodLabel(period: AdminAcademicPeriodItem): string {
  const term = period.term
    ? period.term.charAt(0).toUpperCase() + period.term.slice(1)
    : ""
  return `${period.academic_year_start}/${period.academic_year_start + 1} ${term}`.trim()
}

export default function AcademicPeriodPanel() {
  const [periods, setPeriods] = useState<AdminAcademicPeriodItem[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [target, setTarget] = useState<AdminAcademicPeriodItem | null>(null)
  const [isActivating, setIsActivating] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    setIsLoading(true)
    setError(null)
    schedulingService
      .listAdminAcademicPeriods()
      .then((response) => {
        if (active) setPeriods(response.data)
      })
      .catch((cause) => {
        if (active)
          setError(
            apiErrorMessage(cause, "Periode akademik tidak dapat dimuat."),
          )
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })
    return () => {
      active = false
    }
  }, [reloadKey])

  const handleActivate = async () => {
    if (!target || isActivating) return
    setIsActivating(true)
    setActionError(null)
    try {
      const updated = (
        await schedulingService.activateAcademicPeriod(
          target.academic_period_id,
        )
      ).data
      setPeriods((previous) =>
        previous.map((period) =>
          period.academic_period_id === updated.academic_period_id
            ? updated
            : { ...period, is_active: false },
        ),
      )
      setTarget(null)
    } catch (cause) {
      setActionError(apiErrorMessage(cause, "Periode aktif gagal diubah."))
    } finally {
      setIsActivating(false)
    }
  }

  return (
    <section aria-labelledby="academic-period-title" className="space-y-4">
      <div>
        <h2
          id="academic-period-title"
          className="font-heading text-lg font-bold brand-gradient bg-clip-text text-transparent"
        >
          Periode Akademik Aktif
        </h2>
        <p className="mt-1 text-sm text-muted">
          Periode aktif menentukan semester berjalan untuk seluruh aplikasi.
        </p>
      </div>

      {isLoading ? (
        <p role="status" className="text-sm text-muted">
          Memuat periode akademik...
        </p>
      ) : error ? (
        <div role="alert" className="flex flex-wrap items-center gap-3">
          <span className="text-sm text-orange">{error}</span>
          <button
            type="button"
            onClick={() => setReloadKey((key) => key + 1)}
            className={cn(
              buttonClass,
              "border border-border bg-surface text-navy hover:bg-accent",
            )}
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" /> Coba lagi
          </button>
        </div>
      ) : periods.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border bg-background px-4 py-6 text-center text-sm text-muted">
          Belum ada periode akademik.
        </p>
      ) : (
        <ul className="divide-y divide-border rounded-xl border border-border bg-background">
          {periods.map((period) => (
            <li
              key={period.academic_period_id}
              className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
            >
              <div>
                <p className="text-sm font-semibold text-foreground">
                  {periodLabel(period)}
                </p>
                <p className="text-xs text-muted">
                  {period.start_date ?? "-"} s.d. {period.end_date ?? "-"}
                </p>
              </div>
              {period.is_active ? (
                <StatusLabel variant="success">Aktif</StatusLabel>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setActionError(null)
                    setTarget(period)
                  }}
                  className={cn(
                    buttonClass,
                    "border border-navy bg-navy-light text-white hover:bg-navy",
                  )}
                >
                  Jadikan Aktif
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      {target && (
        <ConfirmDialog
          title="Jadikan periode aktif?"
          body={
            <p className="text-sm text-muted">
              Periode <strong>{periodLabel(target)}</strong> akan menjadi
              periode akademik aktif untuk seluruh aplikasi.
            </p>
          }
          confirmLabel="Jadikan Aktif"
          busy={isActivating}
          errorMessage={actionError}
          onCancel={() => setTarget(null)}
          onConfirm={() => void handleActivate()}
        />
      )}
    </section>
  )
}
