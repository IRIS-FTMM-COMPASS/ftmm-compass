import { useEffect, useId, useRef, useState, type FormEvent } from "react"
import { RefreshCw } from "lucide-react"
import { apiErrorMessage } from "@/shared/api/client"
import { cn } from "@/shared/utils"
import SearchableCombobox from "@/shared/ui/SearchableCombobox"
import StatusLabel, { type StatusLabelVariant } from "@/shared/ui/StatusLabel"
import {
  pollingService,
  type PollingPeriod,
} from "@/features/polling/pollingService"
import {
  formatDeadline,
  toDateTimeLocal,
} from "@/features/scheduling/deadlineTime"

const inputClass =
  "min-h-11 w-full rounded-xl border border-border bg-surface px-3 text-sm text-foreground focus:border-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 transition-colors"

const buttonClass =
  "inline-flex min-h-9 items-center justify-center gap-2 rounded-full px-4 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"

const STATUS_LABEL: Record<string, string> = {
  upcoming: "Belum dibuka",
  open: "Dibuka",
  closed: "Ditutup",
}

const STATUS_VARIANT: Record<string, StatusLabelVariant> = {
  upcoming: "info",
  open: "success",
  closed: "neutral",
}

function periodTitle(period: PollingPeriod): string {
  return `${period.academic_year} ${period.term === "ganjil" ? "Ganjil" : "Genap"}`
}

interface PollingDeadlineCardProps {
  onSaved?: (period: PollingPeriod) => void
  className?: string
}

export default function PollingDeadlineCard({
  onSaved,
  className,
}: PollingDeadlineCardProps) {
  const titleId = useId()
  const helperId = useId()
  const [periods, setPeriods] = useState<PollingPeriod[]>([])
  const [selectedId, setSelectedId] = useState("")
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [endDraft, setEndDraft] = useState("")
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const selectedIdRef = useRef(selectedId)
  selectedIdRef.current = selectedId

  useEffect(() => {
    let active = true
    setLoading(true)
    setError(null)
    pollingService
      .adminListPeriods()
      .then((rows) => {
        if (!active) return
        setPeriods(rows)
        setSelectedId((current) => {
          if (current && rows.some((period) => period.period_id === current)) {
            return current
          }
          return (
            rows.find((period) => period.is_active)?.period_id ??
            rows.find((period) => period.status === "open")?.period_id ??
            rows[0]?.period_id ??
            ""
          )
        })
      })
      .catch((cause) => {
        if (active)
          setError(
            apiErrorMessage(
              cause,
              "Periode survei mata kuliah pilihan tidak dapat dimuat.",
            ),
          )
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [reloadKey])

  const selected =
    periods.find((period) => period.period_id === selectedId) ?? null

  useEffect(() => {
    if (!selected) return
    setEndDraft(toDateTimeLocal(selected.end_date))
    setSaveError(null)
    setNotice(null)
  }, [selected?.period_id])

  const dirty =
    selected !== null && endDraft !== toDateTimeLocal(selected.end_date)

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!selected || !dirty || saving) return

    const endDate = endDraft ? new Date(endDraft) : null
    if (!endDate || Number.isNaN(endDate.getTime())) {
      setSaveError(
        "Batas pengisian survei wajib berupa tanggal dan jam yang valid.",
      )
      return
    }
    const startDate = new Date(selected.start_date)
    if (
      !Number.isNaN(startDate.getTime()) &&
      endDate.getTime() < startDate.getTime()
    ) {
      setSaveError(
        "Batas pengisian tidak boleh lebih awal dari tanggal mulai survei.",
      )
      return
    }

    const requestPeriodId = selected.period_id
    setSaving(true)
    setSaveError(null)
    setNotice(null)
    try {
      const updated = await pollingService.adminUpdatePeriod(requestPeriodId, {
        end_date: endDate.toISOString(),
      })
      setPeriods((rows) =>
        rows.map((row) =>
          row.period_id === updated.period_id ? updated : row,
        ),
      )
      if (selectedIdRef.current === requestPeriodId) {
        setEndDraft(toDateTimeLocal(updated.end_date))
        setNotice("Batas pengisian survei tersimpan.")
      }
      onSaved?.(updated)
    } catch (cause) {
      setSaveError(
        cause instanceof Error && cause.message
          ? cause.message
          : apiErrorMessage(cause, "Batas pengisian survei gagal disimpan."),
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <section
      aria-labelledby={titleId}
      className={cn(
        "rounded-xl border border-border bg-surface p-4",
        className,
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <h3
            id={titleId}
            className="font-heading text-base font-bold brand-gradient bg-clip-text text-transparent"
          >
            Batas Pengisian Survei MK Pilihan
          </h3>
          <p className="max-w-3xl text-xs text-muted">
            Tetapkan batas tanggal pengisian survei mata kuliah pilihan. Batas
            ini hanya penanda: survei tetap dibuka sepanjang semester selama
            statusnya Dibuka.
          </p>
          <p className="text-xs text-muted">
            Pengaturan tanggal mulai, status, dan jumlah vote tersedia di
            halaman Periode Akademik.
          </p>
        </div>
        {selected && (
          <StatusLabel variant={STATUS_VARIANT[selected.status] ?? "neutral"}>
            {STATUS_LABEL[selected.status] ?? selected.status}
          </StatusLabel>
        )}
      </div>

      {loading ? (
        <p role="status" className="mt-4 text-sm text-muted">
          Memuat periode survei...
        </p>
      ) : error ? (
        <div role="alert" className="mt-4 flex flex-wrap items-center gap-3">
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
        <p className="mt-4 rounded-xl border border-dashed border-border bg-background px-4 py-6 text-center text-sm text-muted">
          Belum ada periode survei. Buat periode survei di halaman Periode
          Akademik terlebih dahulu.
        </p>
      ) : selected ? (
        <form
          onSubmit={(event) => void save(event)}
          noValidate
          className="mt-4 space-y-3 rounded-xl border border-border bg-background p-4"
        >
          <div className="grid gap-3 md:grid-cols-2">
            <SearchableCombobox
              id={`${titleId}-period`}
              label="Periode survei"
              options={periods.map((period) => ({
                value: period.period_id,
                label: periodTitle(period),
                hint: STATUS_LABEL[period.status] ?? period.status,
              }))}
              value={selectedId}
              onChange={(value) => setSelectedId(value)}
              placeholder="Pilih periode survei"
              searchPlaceholder="Cari tahun atau semester"
              emptyLabel="Periode survei tidak ditemukan."
              disabled={saving}
              className="w-full"
            />
            <label className="flex flex-col gap-1 text-xs font-semibold text-foreground">
              Batas pengisian
              <input
                id={`${titleId}-deadline`}
                type="datetime-local"
                value={endDraft}
                disabled={saving}
                onChange={(event) => {
                  setEndDraft(event.target.value)
                  setSaveError(null)
                  setNotice(null)
                }}
                className={inputClass}
                aria-describedby={helperId}
              />
            </label>
          </div>
          <p id={helperId} className="text-xs text-muted">
            Mulai dibuka:{" "}
            <span className="font-medium text-foreground">
              {formatDeadline(selected.start_date)}
            </span>
            . Batas pengisian tidak menutup survei.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={!dirty || saving}
              aria-busy={saving}
              className={cn(
                buttonClass,
                "brand-gradient text-white hover:brightness-105",
              )}
            >
              {saving ? "Menyimpan..." : "Simpan batas"}
            </button>
            {notice && (
              <p role="status" className="text-xs text-navy">
                {notice}
              </p>
            )}
          </div>
          {saveError && (
            <p
              role="alert"
              className="rounded-lg border border-orange/30 bg-orange/10 p-3 text-sm text-navy"
            >
              {saveError}
            </p>
          )}
        </form>
      ) : null}
    </section>
  )
}
