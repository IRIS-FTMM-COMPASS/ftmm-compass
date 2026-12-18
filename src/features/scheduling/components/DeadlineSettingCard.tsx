import { useEffect, useId, useRef, useState, type FormEvent } from "react"
import { RefreshCw } from "lucide-react"
import { apiErrorMessage } from "@/shared/api/client"
import { cn } from "@/shared/utils"
import StatusLabel from "@/shared/ui/StatusLabel"
import {
  formatDeadline,
  isDeadlinePassed,
  toDateTimeLocal,
} from "../deadlineTime"
import {
  schedulingService,
  type SchedulePeriodSettings,
} from "../schedulingService"

const inputClass =
  "min-h-11 w-full rounded-xl border border-border bg-surface px-3 text-sm text-foreground focus:border-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 transition-colors"

const buttonClass =
  "inline-flex min-h-9 items-center justify-center gap-2 rounded-full px-4 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"

export type SchedulingDeadlineField =
  | "course_management_deadline"
  | "pjmk_deadline"

interface DeadlineSettingCardProps {
  periodId: string | null
  periodLabel?: string | null
  field: SchedulingDeadlineField
  title: string
  description: string
  helperText: string
  savedMessage: string
  clearedMessage: string
  loadErrorMessage: string
  saveErrorMessage: string
  onSaved?: (settings: SchedulePeriodSettings) => void
  className?: string
}

export default function DeadlineSettingCard({
  periodId,
  periodLabel,
  field,
  title,
  description,
  helperText,
  savedMessage,
  clearedMessage,
  loadErrorMessage,
  saveErrorMessage,
  onSaved,
  className,
}: DeadlineSettingCardProps) {
  const titleId = useId()
  const helperId = useId()
  const sequence = useRef(0)
  const [settings, setSettings] = useState<SchedulePeriodSettings | null>(null)
  const [loading, setLoading] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [draft, setDraft] = useState("")
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  useEffect(() => {
    if (!periodId) {
      setSettings(null)
      setLoading(false)
      setLoadError(null)
      setDraft("")
      return
    }

    const current = ++sequence.current
    setLoading(true)
    setLoadError(null)
    setSaveError(null)
    setNotice(null)

    schedulingService
      .getPeriodSettings({ academic_period_id: periodId })
      .then((response) => {
        if (current !== sequence.current) return
        setSettings(response)
        setDraft(toDateTimeLocal(response[field] ?? null))
      })
      .catch((cause) => {
        if (current !== sequence.current) return
        setSettings(null)
        setDraft("")
        setLoadError(apiErrorMessage(cause, loadErrorMessage))
      })
      .finally(() => {
        if (current === sequence.current) setLoading(false)
      })

    return () => {
      sequence.current += 1
    }
  }, [field, loadErrorMessage, periodId, reloadKey])

  const currentValue = settings?.[field] ?? null
  const deadlinePassed = isDeadlinePassed(currentValue)
  const dirty = settings !== null && draft !== toDateTimeLocal(currentValue)
  const statusLabel = !currentValue
    ? "Belum ditetapkan"
    : deadlinePassed
      ? "Sudah lewat"
      : "Aktif"
  const statusVariant = !currentValue
    ? "neutral"
    : deadlinePassed
      ? "warning"
      : "success"

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!periodId || !settings || !dirty || saving) return

    const date = draft ? new Date(draft) : null
    if (draft && (!date || Number.isNaN(date.getTime()))) {
      setSaveError("Tanggal dan jam batas tidak valid.")
      return
    }

    const isoDate = date?.toISOString() ?? null
    const payload =
      field === "pjmk_deadline"
        ? { academic_period_id: periodId, pjmk_deadline: isoDate }
        : {
            academic_period_id: periodId,
            course_management_deadline: isoDate,
          }

    const requestSequence = sequence.current
    setSaving(true)
    setSaveError(null)
    setNotice(null)
    try {
      const updated = await schedulingService.updatePeriodSettings(payload)
      if (requestSequence === sequence.current) {
        setSettings(updated)
        setDraft(toDateTimeLocal(updated[field] ?? null))
        setNotice(updated[field] ? savedMessage : clearedMessage)
      }
      onSaved?.(updated)
    } catch (cause) {
      setSaveError(
        cause instanceof Error && cause.message
          ? cause.message
          : apiErrorMessage(cause, saveErrorMessage),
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
            {title}
          </h3>
          <p className="max-w-3xl text-xs text-muted">{description}</p>
          {periodLabel && (
            <p className="text-xs text-muted">
              Periode akademik:{" "}
              <span className="font-medium text-foreground">{periodLabel}</span>
            </p>
          )}
        </div>
        {settings && (
          <StatusLabel variant={statusVariant}>{statusLabel}</StatusLabel>
        )}
      </div>

      {!periodId ? (
        <p role="status" className="mt-4 text-sm text-muted">
          Memuat periode akademik...
        </p>
      ) : loading ? (
        <p role="status" className="mt-4 text-sm text-muted">
          Memuat pengaturan batas...
        </p>
      ) : loadError ? (
        <div role="alert" className="mt-4 flex flex-wrap items-center gap-3">
          <span className="text-sm text-orange">{loadError}</span>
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
          noValidate
          className="mt-4 space-y-3 rounded-xl border border-border bg-background p-4"
        >
          <div className="flex flex-col gap-3 md:flex-row md:items-end">
            <label className="flex min-w-0 flex-1 flex-col gap-1 text-xs font-semibold text-foreground">
              Batas tanggal dan jam
              <input
                id={`${titleId}-deadline`}
                type="datetime-local"
                value={draft}
                disabled={saving}
                onChange={(event) => {
                  setDraft(event.target.value)
                  setSaveError(null)
                  setNotice(null)
                }}
                className={inputClass}
                aria-describedby={helperId}
              />
            </label>
            <button
              type="submit"
              disabled={!dirty || saving}
              aria-busy={saving}
              className={cn(
                buttonClass,
                "whitespace-nowrap brand-gradient text-white hover:brightness-105 md:mb-0.5",
              )}
            >
              {saving ? "Menyimpan..." : "Simpan batas"}
            </button>
          </div>
          <p id={helperId} className="text-xs text-muted">
            Saat ini:{" "}
            <span className="font-medium text-foreground">
              {formatDeadline(currentValue)}
            </span>
            . {helperText}
          </p>
          {saveError && (
            <p
              role="alert"
              className="rounded-lg border border-orange/30 bg-orange/10 p-3 text-sm text-navy"
            >
              {saveError}
            </p>
          )}
          {notice && (
            <p role="status" className="text-xs text-navy">
              {notice}
            </p>
          )}
        </form>
      ) : null}
    </section>
  )
}
