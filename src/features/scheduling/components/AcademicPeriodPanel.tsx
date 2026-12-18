import { useEffect, useState } from "react"
import { RefreshCw } from "lucide-react"
import { apiErrorMessage } from "@/shared/api/client"
import { useAcademicPeriod } from "@/shared/academic-period/academic"
import { cn } from "@/shared/utils"
import ConfirmDialog from "@/shared/ui/ConfirmDialog"
import StatusLabel from "@/shared/ui/StatusLabel"
import {
  schedulingService,
  type AcademicPeriodUpdatePayload,
  type AdminAcademicPeriodItem,
} from "../schedulingService"

const buttonClass =
  "inline-flex min-h-9 items-center justify-center gap-2 rounded-full px-4 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"

const segmentClass = (active: boolean) =>
  cn(
    "inline-flex min-h-9 items-center justify-center rounded-full px-3 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer",
    active
      ? "brand-gradient text-white"
      : "text-muted hover:bg-accent hover:text-navy",
  )

function periodLabel(period: AdminAcademicPeriodItem): string {
  const term = period.term
    ? period.term.charAt(0).toUpperCase() + period.term.slice(1)
    : ""
  return `${period.academic_year_start}/${period.academic_year_start + 1} ${term}`.trim()
}

function termLabel(term: string): string {
  return term.charAt(0).toUpperCase() + term.slice(1)
}

function oppositeTerm(term: string): "ganjil" | "genap" {
  return term === "genap" ? "ganjil" : "genap"
}

function formatPeriodDate(value: string | null): string {
  if (!value) return "-"
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value)
  if (!match) return value
  const date = new Date(
    Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])),
  )
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "long",
    timeZone: "UTC",
  }).format(date)
}

interface PendingPeriodUpdate {
  period: AdminAcademicPeriodItem
  payload: AcademicPeriodUpdatePayload
}

export default function AcademicPeriodPanel() {
  const { refresh: refreshAcademicPeriod } = useAcademicPeriod()
  const [periods, setPeriods] = useState<AdminAcademicPeriodItem[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [target, setTarget] = useState<AdminAcademicPeriodItem | null>(null)
  const [pendingUpdate, setPendingUpdate] =
    useState<PendingPeriodUpdate | null>(null)
  const [isActivating, setIsActivating] = useState(false)
  const [isUpdating, setIsUpdating] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)
  const [updateError, setUpdateError] = useState<string | null>(null)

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

  const applyUpdatedPeriod = (updated: AdminAcademicPeriodItem) => {
    setPeriods((previous) =>
      previous.map((period) => {
        if (period.academic_period_id === updated.academic_period_id) {
          return updated
        }
        if (updated.is_active && period.is_active) {
          return { ...period, is_active: false, is_pre_krs: false }
        }
        return period
      }),
    )
    refreshAcademicPeriod()
  }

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
      applyUpdatedPeriod(updated)
      setTarget(null)
    } catch (cause) {
      setActionError(apiErrorMessage(cause, "Periode aktif gagal diubah."))
    } finally {
      setIsActivating(false)
    }
  }

  const openPeriodUpdate = (
    period: AdminAcademicPeriodItem,
    payload: AcademicPeriodUpdatePayload,
  ) => {
    setUpdateError(null)
    setPendingUpdate({ period, payload })
  }

  const selectActiveTerm = (
    period: AdminAcademicPeriodItem,
    term: "ganjil" | "genap",
  ) => {
    if (period.term === term) return
    const sibling = periods.find(
      (candidate) =>
        candidate.academic_year_start === period.academic_year_start &&
        candidate.term === term,
    )
    if (sibling) {
      setActionError(null)
      setTarget(sibling)
      return
    }
    openPeriodUpdate(period, { term })
  }

  const handlePeriodUpdate = async () => {
    if (!pendingUpdate || isUpdating) return
    setIsUpdating(true)
    setUpdateError(null)
    try {
      const updated = (
        await schedulingService.updateAcademicPeriod(
          pendingUpdate.period.academic_period_id,
          pendingUpdate.payload,
        )
      ).data
      applyUpdatedPeriod(updated)
      setPendingUpdate(null)
    } catch (cause) {
      setUpdateError(
        apiErrorMessage(cause, "Pengaturan periode gagal disimpan."),
      )
    } finally {
      setIsUpdating(false)
    }
  }

  const updateConfirm = (update: PendingPeriodUpdate) => {
    const { period, payload } = update
    const label = periodLabel(period)
    if (payload.term) {
      return {
        title: `Ubah semester aktif menjadi ${termLabel(payload.term)}?`,
        confirmLabel: "Ubah semester",
        body: (
          <p className="text-sm text-muted">
            Periode <strong>{label}</strong> akan diubah menjadi semester{" "}
            <strong>{termLabel(payload.term)}</strong>. Semester aktif mahasiswa
            disesuaikan otomatis dan semua pengguna menerima notifikasi.
          </p>
        ),
      }
    }
    if (payload.is_pre_krs) {
      const openTerm = oppositeTerm(period.term)
      return {
        title: "Aktifkan masa pra-KRS?",
        confirmLabel: "Aktifkan pra-KRS",
        body: (
          <p className="text-sm text-muted">
            Masa pra-KRS untuk <strong>{label}</strong> akan dimulai. Mata
            kuliah semester <strong>{termLabel(openTerm)}</strong> dibuka dan
            mata kuliah semester <strong>{termLabel(period.term)}</strong>{" "}
            ditutup untuk persiapan semester berikutnya. Semua pengguna menerima
            notifikasi.
          </p>
        ),
      }
    }
    return {
      title: "Nonaktifkan masa pra-KRS?",
      confirmLabel: "Nonaktifkan pra-KRS",
      body: (
        <p className="text-sm text-muted">
          Masa pra-KRS untuk <strong>{label}</strong> akan diakhiri.
          Ketersediaan mata kuliah kembali mengikuti semester{" "}
          <strong>{termLabel(period.term)}</strong> dan semua pengguna menerima
          notifikasi.
        </p>
      ),
    }
  }

  const activePeriod = periods.find((period) => period.is_active) ?? null
  const confirmCopy = pendingUpdate ? updateConfirm(pendingUpdate) : null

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
          Periode aktif menentukan semester berjalan dan ketersediaan mata
          kuliah untuk seluruh aplikasi.
        </p>
      </div>

      {activePeriod && (
        <div className="rounded-xl border border-border bg-background p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs text-muted">Periode aktif</p>
              <p className="mt-1 text-sm font-semibold text-foreground">
                {periodLabel(activePeriod)}
              </p>
            </div>
            <StatusLabel variant={activePeriod.is_pre_krs ? "info" : "neutral"}>
              {activePeriod.is_pre_krs ? "Masa pra-KRS" : "Semester normal"}
            </StatusLabel>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-border pt-4">
            <div
              role="group"
              aria-label="Semester aktif"
              className="flex flex-wrap items-center gap-2"
            >
              <span className="text-xs font-semibold text-foreground">
                Semester aktif
              </span>
              <div className="inline-flex items-center gap-1 rounded-full border border-border bg-background p-1">
                {(["ganjil", "genap"] as const).map((term) => (
                  <button
                    key={term}
                    type="button"
                    aria-pressed={activePeriod.term === term}
                    disabled={
                      activePeriod.term === term || isUpdating || isActivating
                    }
                    onClick={() => selectActiveTerm(activePeriod, term)}
                    className={segmentClass(activePeriod.term === term)}
                  >
                    {termLabel(term)}
                  </button>
                ))}
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                openPeriodUpdate(activePeriod, {
                  is_pre_krs: !activePeriod.is_pre_krs,
                })
              }
              disabled={isUpdating || isActivating}
              className={cn(
                buttonClass,
                activePeriod.is_pre_krs
                  ? "border border-orange/40 bg-surface text-orange hover:bg-orange/10"
                  : "brand-gradient text-white hover:brightness-105",
              )}
            >
              {activePeriod.is_pre_krs
                ? "Nonaktifkan masa pra-KRS"
                : "Aktifkan masa pra-KRS"}
            </button>
          </div>
          <p className="mt-3 text-xs text-muted">
            Saat masa pra-KRS, mata kuliah semester{" "}
            {termLabel(oppositeTerm(activePeriod.term))} dibuka dan semester{" "}
            {termLabel(activePeriod.term)} ditutup.
          </p>
        </div>
      )}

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
                  {formatPeriodDate(period.start_date)} s.d.{" "}
                  {formatPeriodDate(period.end_date)}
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
                    "border border-border bg-surface text-navy hover:bg-accent",
                  )}
                >
                  Jadikan aktif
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
              periode akademik aktif untuk seluruh aplikasi. Semester aktif
              mahasiswa disesuaikan otomatis dan semua pengguna menerima
              notifikasi.
            </p>
          }
          confirmLabel="Jadikan aktif"
          busy={isActivating}
          errorMessage={actionError}
          onCancel={() => setTarget(null)}
          onConfirm={() => void handleActivate()}
        />
      )}

      {pendingUpdate && confirmCopy && (
        <ConfirmDialog
          title={confirmCopy.title}
          body={confirmCopy.body}
          confirmLabel={confirmCopy.confirmLabel}
          busy={isUpdating}
          errorMessage={updateError}
          onCancel={() => setPendingUpdate(null)}
          onConfirm={() => void handlePeriodUpdate()}
        />
      )}
    </section>
  )
}
