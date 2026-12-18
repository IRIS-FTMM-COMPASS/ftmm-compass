import { useEffect, useState, type FormEvent } from "react"
import { RefreshCw } from "lucide-react"
import { apiErrorMessage } from "@/shared/api/client"
import { cn } from "@/shared/utils"
import SearchableCombobox from "@/shared/ui/SearchableCombobox"
import { useSchedulingPeriods } from "@/features/scheduling/hooks/useSchedulingPeriods"
import {
  schedulingService,
  type SchedulePeriodSettings,
} from "@/features/scheduling/schedulingService"

const inputClass =
  "min-h-11 w-full rounded-xl border border-border bg-surface px-3 text-sm text-foreground focus:border-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 transition-colors"

const buttonClass =
  "inline-flex min-h-9 items-center justify-center gap-2 rounded-full px-4 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"

function toDateTimeLocal(value: string | null | undefined): string {
  if (!value) return ""
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ""
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
  return local.toISOString().slice(0, 16)
}

function formatDeadline(value: string | null | undefined): string {
  if (!value) return "Belum ditetapkan"
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return "Belum ditetapkan"
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "long",
    timeStyle: "short",
  }).format(date)
}

function passed(value: string | null | undefined): boolean {
  if (!value) return false
  const date = new Date(value)
  return !Number.isNaN(date.getTime()) && date.getTime() < Date.now()
}

export default function OperationalDeadlinePanel() {
  const {
    periods,
    periodId,
    setPeriodId,
    isLoading: periodsLoading,
    error: periodsError,
    reload: reloadPeriods,
  } = useSchedulingPeriods({
    load: () => schedulingService.listPreferencePeriods(),
  })

  const [settings, setSettings] = useState<SchedulePeriodSettings | null>(null)
  const [settingsLoading, setSettingsLoading] = useState(false)
  const [settingsError, setSettingsError] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [courseDraft, setCourseDraft] = useState("")
  const [pjmkDraft, setPjmkDraft] = useState("")
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  useEffect(() => {
    if (!periodId) return
    let active = true
    setSettingsLoading(true)
    setSettingsError(null)
    setSaveError(null)
    setNotice(null)
    schedulingService
      .getPeriodSettings({ academic_period_id: periodId })
      .then((response) => {
        if (!active) return
        setSettings(response)
        setCourseDraft(
          toDateTimeLocal(response.course_management_deadline ?? null),
        )
        setPjmkDraft(toDateTimeLocal(response.pjmk_deadline ?? null))
      })
      .catch((cause) => {
        if (!active) return
        setSettings(null)
        setSettingsError(
          apiErrorMessage(cause, "Pengaturan batas tidak dapat dimuat."),
        )
      })
      .finally(() => {
        if (active) setSettingsLoading(false)
      })
    return () => {
      active = false
    }
  }, [periodId, reloadKey])

  const dirty =
    settings !== null &&
    (courseDraft !==
      toDateTimeLocal(settings.course_management_deadline ?? null) ||
      pjmkDraft !== toDateTimeLocal(settings.pjmk_deadline ?? null))

  const save = async (event: FormEvent) => {
    event.preventDefault()
    if (!periodId || !settings || !dirty || saving) return
    setSaving(true)
    setSaveError(null)
    setNotice(null)
    try {
      const courseDate = courseDraft ? new Date(courseDraft) : null
      const pjmkDate = pjmkDraft ? new Date(pjmkDraft) : null
      if (
        (courseDate && Number.isNaN(courseDate.getTime())) ||
        (pjmkDate && Number.isNaN(pjmkDate.getTime()))
      ) {
        throw new Error("Tanggal batas tidak valid.")
      }
      const updated = await schedulingService.updatePeriodSettings({
        academic_period_id: periodId,
        course_management_deadline: courseDate?.toISOString() ?? null,
        pjmk_deadline: pjmkDate?.toISOString() ?? null,
      })
      setSettings(updated)
      setCourseDraft(
        toDateTimeLocal(updated.course_management_deadline ?? null),
      )
      setPjmkDraft(toDateTimeLocal(updated.pjmk_deadline ?? null))
      setNotice(
        "Batas Kelola MK dan PJMK tersimpan. Penjadwalan otomatis dapat dimulai setelah batas preferensi dan batas Kelola MK terlewat serta jadwal PDB terisi.",
      )
    } catch (cause) {
      setSaveError(
        cause instanceof Error && cause.message
          ? cause.message
          : apiErrorMessage(cause, "Batas Kelola MK dan PJMK gagal disimpan."),
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <section aria-labelledby="operational-deadline-title" className="space-y-4">
      <div>
        <h2
          id="operational-deadline-title"
          className="font-heading text-lg font-bold brand-gradient bg-clip-text text-transparent"
        >
          Batas Pengelolaan Kelola MK dan PJMK
        </h2>
        <p className="mt-1 max-w-3xl text-sm text-muted">
          Batas ini mengunci pengelolaan ketersediaan dan kuota MK oleh PJ Prodi
          serta pengisian rencana pertemuan oleh PJMK pada halaman
          masing-masing. Admin tetap dapat menyesuaikan setelah batas lewat.
        </p>
      </div>

      {periodsLoading ? (
        <p role="status" className="text-sm text-muted">
          Memuat periode akademik...
        </p>
      ) : periodsError ? (
        <div role="alert" className="flex flex-wrap items-center gap-3">
          <span className="text-sm text-orange">{periodsError}</span>
          <button
            type="button"
            onClick={reloadPeriods}
            className={cn(
              buttonClass,
              "border border-border bg-surface text-navy hover:bg-accent",
            )}
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" /> Coba lagi
          </button>
        </div>
      ) : periods.length === 0 ? (
        <p className="rounded-xl border border-border bg-surface p-6 text-sm text-muted">
          Belum ada periode akademik.
        </p>
      ) : (
        <>
          <div className="max-w-md">
            <SearchableCombobox
              id="operational-deadline-period"
              label="Periode akademik"
              options={periods.map((period) => ({
                value: period.academic_period_id,
                label: period.label,
                hint: period.is_current ? "Aktif" : undefined,
              }))}
              value={periodId}
              onChange={(value) => setPeriodId(value)}
              placeholder="Pilih periode"
              searchPlaceholder="Cari tahun atau semester"
              emptyLabel="Periode tidak ditemukan."
              disabled={saving}
              className="w-full"
            />
          </div>

          {settingsLoading ? (
            <p role="status" className="text-sm text-muted">
              Memuat pengaturan batas...
            </p>
          ) : settingsError ? (
            <div role="alert" className="flex flex-wrap items-center gap-3">
              <span className="text-sm text-orange">{settingsError}</span>
              <button
                type="button"
                onClick={() => setReloadKey((key) => key + 1)}
                className={cn(
                  buttonClass,
                  "border border-border bg-surface text-navy hover:bg-accent",
                )}
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" /> Muat ulang
              </button>
            </div>
          ) : settings ? (
            <form
              onSubmit={(event) => void save(event)}
              className="space-y-4 rounded-xl border border-border bg-background p-4"
            >
              <div className="grid gap-3 md:grid-cols-2">
                <label className="flex flex-col gap-1 text-xs font-semibold text-foreground">
                  Batas pengelolaan Kelola MK
                  <input
                    type="datetime-local"
                    value={courseDraft}
                    onChange={(event) => setCourseDraft(event.target.value)}
                    className={inputClass}
                    aria-describedby="course-deadline-help"
                  />
                  <span
                    id="course-deadline-help"
                    className="text-xs font-normal text-muted"
                  >
                    Saat ini:{" "}
                    {formatDeadline(settings.course_management_deadline)}
                    {passed(settings.course_management_deadline)
                      ? ", sudah lewat"
                      : ""}
                    .
                  </span>
                </label>
                <label className="flex flex-col gap-1 text-xs font-semibold text-foreground">
                  Batas pengisian PJMK
                  <input
                    type="datetime-local"
                    value={pjmkDraft}
                    onChange={(event) => setPjmkDraft(event.target.value)}
                    className={inputClass}
                    aria-describedby="pjmk-deadline-help"
                  />
                  <span
                    id="pjmk-deadline-help"
                    className="text-xs font-normal text-muted"
                  >
                    Saat ini: {formatDeadline(settings.pjmk_deadline)}
                    {passed(settings.pjmk_deadline) ? ", sudah lewat" : ""}.
                  </span>
                </label>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="submit"
                  disabled={!dirty || saving}
                  className={cn(
                    buttonClass,
                    "brand-gradient text-white hover:brightness-105",
                  )}
                  aria-busy={saving}
                >
                  {saving ? "Menyimpan..." : "Simpan batas"}
                </button>
                {notice && (
                  <p role="status" className="max-w-xl text-xs text-navy">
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
        </>
      )}
    </section>
  )
}
