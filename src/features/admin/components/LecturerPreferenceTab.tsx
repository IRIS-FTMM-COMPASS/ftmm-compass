import { useEffect, useMemo, useState } from "react"
import { AlertCircle, RefreshCw } from "lucide-react"
import { apiErrorMessage } from "@/shared/api/client"
import { useSchedulingPeriods } from "@/features/scheduling/hooks/useSchedulingPeriods"
import PreferenceSummaryTable from "@/features/scheduling/components/PreferenceSummaryTable"
import {
  schedulingService,
  type PreferencePeriod,
  type PreferenceSummaryResponse,
} from "@/features/scheduling/schedulingService"
import { cn } from "@/shared/utils"

const selectClass =
  "h-11 cursor-pointer rounded-xl border border-border bg-background px-3 text-sm text-foreground focus:border-blue-700 focus:outline-none focus:ring-1 focus:ring-blue-700"

const statusButtonClass =
  "min-h-9 cursor-pointer rounded-full border px-4 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2"

export default function LecturerPreferenceTab() {
  const {
    periods,
    periodId,
    setPeriodId,
    isLoading: periodsLoading,
    error: periodsError,
    reload: reloadPeriods,
  } = useSchedulingPeriods<PreferencePeriod>({
    load: () => schedulingService.listPreferencePeriods(),
    preferActive: true,
  })

  const [summary, setSummary] = useState<PreferenceSummaryResponse | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [search, setSearch] = useState("")
  const [programFilter, setProgramFilter] = useState("all")
  const [statusFilter, setStatusFilter] = useState<"all" | "filled" | "empty">(
    "all",
  )

  useEffect(() => {
    if (!periodId) {
      setSummary(null)
      setLoading(false)
      return
    }

    let active = true
    setLoading(true)
    setError(null)

    schedulingService
      .getPreferenceSummary({ academic_period_id: periodId })
      .then((response) => {
        if (active) setSummary(response)
      })
      .catch((cause) => {
        if (!active) return
        setSummary(null)
        setError(
          apiErrorMessage(cause, "Rekap preferensi dosen tidak dapat dimuat."),
        )
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [periodId, reloadKey])

  const items = summary?.data ?? []

  const programOptions = useMemo(() => {
    const programs = new Map<string, string>()
    for (const item of items) {
      programs.set(item.study_program_code, item.study_program_name)
    }
    return Array.from(programs, ([code, name]) => ({ code, name })).sort(
      (a, b) => a.code.localeCompare(b.code),
    )
  }, [items])

  const filteredItems = useMemo(() => {
    const query = search.trim().toLowerCase()
    return items.filter((item) => {
      if (
        programFilter !== "all" &&
        item.study_program_code !== programFilter
      ) {
        return false
      }
      if (statusFilter !== "all" && item.status !== statusFilter) return false
      if (
        query &&
        !item.full_name.toLowerCase().includes(query) &&
        !item.study_program_code.toLowerCase().includes(query) &&
        !item.study_program_name.toLowerCase().includes(query)
      ) {
        return false
      }
      return true
    })
  }, [items, programFilter, search, statusFilter])

  const counts = {
    total: summary?.meta.total ?? items.length,
    filled: summary?.meta.filled ?? 0,
    empty: summary?.meta.empty ?? 0,
  }

  return (
    <section aria-labelledby="lecturer-preference-title" className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2
            id="lecturer-preference-title"
            className="font-heading text-lg font-bold brand-gradient bg-clip-text text-transparent"
          >
            Preferensi Jadwal Dosen
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-muted">
            Pantau kelengkapan preferensi jadwal dosen per periode. Admin hanya
            membaca rekap ini; dosen mengisi preferensinya sendiri.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setReloadKey((key) => key + 1)}
          disabled={loading || !periodId}
          className={cn(
            statusButtonClass,
            "inline-flex w-full items-center justify-center gap-2 border border-border bg-surface text-navy hover:bg-accent disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto",
          )}
        >
          <RefreshCw className="h-4 w-4" aria-hidden />
          Muat ulang
        </button>
      </div>

      {periodsError ? (
        <div
          role="alert"
          className="flex flex-wrap items-center gap-3 rounded-xl border border-orange/30 bg-orange/10 p-4 text-sm text-navy"
        >
          <span>{periodsError}</span>
          <button
            type="button"
            onClick={reloadPeriods}
            className={cn(
              statusButtonClass,
              "border border-orange bg-surface text-orange hover:bg-orange/10",
            )}
          >
            Coba lagi
          </button>
        </div>
      ) : periodsLoading ? (
        <p
          role="status"
          className="rounded-xl border border-border bg-surface px-4 py-8 text-center text-sm text-muted"
        >
          Memuat periode akademik...
        </p>
      ) : periods.length === 0 ? (
        <p className="rounded-xl border border-border bg-surface px-4 py-8 text-center text-sm text-muted">
          Belum ada periode akademik.
        </p>
      ) : (
        <>
          <div className="grid gap-3 rounded-xl border border-border bg-background p-4 md:grid-cols-2">
            <div className="flex flex-col gap-1">
              <label
                htmlFor="lecturer-preference-period"
                className="text-xs font-semibold text-foreground"
              >
                Periode akademik
              </label>
              <select
                id="lecturer-preference-period"
                value={periodId}
                onChange={(event) => setPeriodId(event.target.value)}
                className={cn(selectClass, "w-full min-w-0")}
              >
                {periods.map((period) => (
                  <option
                    key={period.academic_period_id}
                    value={period.academic_period_id}
                  >
                    {period.label}
                    {period.is_active ? " (Aktif)" : ""}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-end">
              <p className="text-sm text-muted">
                {loading
                  ? "Memuat ringkasan..."
                  : error
                    ? "Ringkasan gagal dimuat."
                    : `${counts.total} dosen, ${counts.filled} sudah mengisi, ${counts.empty} belum mengisi`}
              </p>
            </div>
          </div>

          {loading ? (
            <p
              role="status"
              className="rounded-xl border border-border bg-surface px-4 py-10 text-center text-sm text-muted"
            >
              Memuat preferensi dosen...
            </p>
          ) : error ? (
            <div
              role="alert"
              className="flex flex-wrap items-center gap-3 rounded-xl border border-orange/30 bg-orange/10 p-4 text-sm text-navy"
            >
              <span className="flex items-center gap-2">
                <AlertCircle className="h-4 w-4 text-orange" aria-hidden />
                {error}
              </span>
              <button
                type="button"
                onClick={() => setReloadKey((key) => key + 1)}
                className={cn(
                  statusButtonClass,
                  "border border-orange bg-surface text-orange hover:bg-orange/10",
                )}
              >
                Coba lagi
              </button>
            </div>
          ) : items.length === 0 ? (
            <p className="rounded-xl border border-border bg-surface px-4 py-10 text-center text-sm text-muted">
              Belum ada dosen aktif pada periode ini.
            </p>
          ) : (
            <div className="rounded-xl border border-border bg-surface">
              <div className="flex flex-wrap items-end gap-3 border-b border-border p-3">
                <div className="flex w-full flex-col gap-1 sm:max-w-xs">
                  <label
                    htmlFor="lecturer-preference-search"
                    className="text-xs font-semibold text-foreground"
                  >
                    Cari dosen
                  </label>
                  <input
                    id="lecturer-preference-search"
                    type="search"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Nama atau prodi"
                    className="min-h-11 w-full rounded-xl border border-border bg-background px-3 text-sm text-foreground placeholder:text-muted focus:border-blue-700 focus:outline-none focus:ring-1 focus:ring-blue-700"
                  />
                </div>
                <div className="flex w-full min-w-0 flex-col gap-1 sm:w-auto">
                  <label
                    htmlFor="lecturer-preference-program"
                    className="text-xs font-semibold text-foreground"
                  >
                    Program studi
                  </label>
                  <select
                    id="lecturer-preference-program"
                    value={programFilter}
                    onChange={(event) => setProgramFilter(event.target.value)}
                    className={cn(selectClass, "h-11 w-full min-w-0 sm:w-auto")}
                  >
                    <option value="all">Semua prodi</option>
                    {programOptions.map((program) => (
                      <option key={program.code} value={program.code}>
                        {program.code}, {program.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex w-full min-w-0 flex-col gap-1 sm:w-auto">
                  <label
                    htmlFor="lecturer-preference-status"
                    className="text-xs font-semibold text-foreground"
                  >
                    Status
                  </label>
                  <select
                    id="lecturer-preference-status"
                    value={statusFilter}
                    onChange={(event) =>
                      setStatusFilter(
                        event.target.value as "all" | "filled" | "empty",
                      )
                    }
                    className={cn(selectClass, "h-11 w-full min-w-0 sm:w-auto")}
                  >
                    <option value="all">Semua status</option>
                    <option value="filled">Sudah mengisi</option>
                    <option value="empty">Belum mengisi</option>
                  </select>
                </div>
                <span className="ml-auto text-xs text-muted">
                  {filteredItems.length} dari {items.length} dosen
                </span>
              </div>
              {filteredItems.length === 0 ? (
                <p className="px-4 py-10 text-center text-sm text-muted">
                  Tidak ada dosen yang cocok dengan pencarian atau filter.
                </p>
              ) : (
                <PreferenceSummaryTable items={filteredItems} />
              )}
            </div>
          )}
        </>
      )}
    </section>
  )
}
