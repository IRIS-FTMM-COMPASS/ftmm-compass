import { useEffect, useState, type FormEvent } from "react"
import { RefreshCw } from "lucide-react"
import { apiErrorMessage } from "@/shared/api/client"
import { cn } from "@/shared/utils"
import StatusLabel from "@/shared/ui/StatusLabel"
import {
  pollingService,
  type PollingPeriod,
  type PollingPeriodUpdatePayload,
} from "@/features/polling/pollingService"

const inputClass =
  "min-h-11 w-full rounded-xl border border-border bg-surface px-3 text-sm text-foreground focus:border-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 transition-colors"

const buttonClass =
  "inline-flex min-h-9 items-center justify-center gap-2 rounded-full px-4 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"

function toDateTimeLocal(value: string | null): string {
  if (!value) return ""
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ""
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
  return local.toISOString().slice(0, 16)
}

function formatDeadline(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return "-"
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "long",
    timeStyle: "short",
  }).format(date)
}

function periodTitle(period: PollingPeriod): string {
  return `${period.academic_year} ${period.term === "ganjil" ? "Ganjil" : "Genap"}`
}

const STATUS_LABEL: Record<string, string> = {
  upcoming: "Belum dibuka",
  open: "Dibuka",
  closed: "Ditutup",
}

function nextYearLabel(): string {
  const year = new Date().getFullYear()
  return `${year}/${year + 1}`
}

export default function PollingDeadlinePanel() {
  const [periods, setPeriods] = useState<PollingPeriod[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [startDraft, setStartDraft] = useState("")
  const [endDraft, setEndDraft] = useState("")
  const [statusDraft, setStatusDraft] = useState<
    "upcoming" | "open" | "closed"
  >("open")
  const [maxVotesDraft, setMaxVotesDraft] = useState("3")
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const [createOpen, setCreateOpen] = useState(false)
  const [newTitle, setNewTitle] = useState("")
  const [newYear, setNewYear] = useState(nextYearLabel())
  const [newTerm, setNewTerm] = useState<"ganjil" | "genap">("ganjil")
  const [newSemester, setNewSemester] = useState("1")
  const [newStart, setNewStart] = useState("")
  const [newEnd, setNewEnd] = useState("")
  const [newStatus, setNewStatus] = useState<"upcoming" | "open" | "closed">(
    "open",
  )
  const [creating, setCreating] = useState(false)
  const [createError, setCreateError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    setIsLoading(true)
    setError(null)
    pollingService
      .adminListPeriods()
      .then((rows) => {
        if (!active) return
        setPeriods(rows)
        setSelectedId((current) => {
          if (current && rows.some((item) => item.period_id === current)) {
            return current
          }
          return rows[0]?.period_id ?? null
        })
      })
      .catch((cause) => {
        if (active)
          setError(apiErrorMessage(cause, "Periode survei tidak dapat dimuat."))
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })
    return () => {
      active = false
    }
  }, [reloadKey])

  const selected = periods.find((item) => item.period_id === selectedId) ?? null
  const dirty =
    selected !== null &&
    (startDraft !== toDateTimeLocal(selected.start_date) ||
      endDraft !== toDateTimeLocal(selected.end_date) ||
      statusDraft !== selected.status ||
      maxVotesDraft !== String(selected.max_votes_per_student ?? 3))

  useEffect(() => {
    if (!selected) return
    setStartDraft(toDateTimeLocal(selected.start_date))
    setEndDraft(toDateTimeLocal(selected.end_date))
    setStatusDraft(selected.status ?? "open")
    setMaxVotesDraft(String(selected.max_votes_per_student ?? 3))
    setSaveError(null)
  }, [selected?.period_id])

  const save = async (event: FormEvent) => {
    event.preventDefault()
    if (!selected || !dirty || saving) return
    setSaving(true)
    setSaveError(null)
    setNotice(null)
    try {
      const startDate = new Date(startDraft)
      const endDate = new Date(endDraft)
      if (
        Number.isNaN(startDate.getTime()) ||
        Number.isNaN(endDate.getTime())
      ) {
        throw new Error("Tanggal mulai dan batas pengisian harus valid.")
      }
      if (endDate < startDate) {
        throw new Error(
          "Batas pengisian tidak boleh lebih awal dari tanggal mulai survei.",
        )
      }
      const maxVotes = Number(maxVotesDraft)
      if (!Number.isInteger(maxVotes) || maxVotes < 1 || maxVotes > 10) {
        throw new Error(
          "Maksimal vote per mahasiswa harus berupa angka antara 1 dan 10.",
        )
      }
      const payload: PollingPeriodUpdatePayload = {
        start_date: startDate.toISOString(),
        end_date: endDate.toISOString(),
        status: statusDraft,
        max_votes_per_student: maxVotes,
      }
      const updated = await pollingService.adminUpdatePeriod(
        selected.period_id,
        payload,
      )
      setPeriods((rows) =>
        rows.map((row) =>
          row.period_id === updated.period_id ? updated : row,
        ),
      )
      setNotice("Batas pengisian survei tersimpan.")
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

  const create = async (event: FormEvent) => {
    event.preventDefault()
    if (creating) return
    setCreating(true)
    setCreateError(null)
    try {
      const startDate = new Date(newStart)
      const endDate = new Date(newEnd)
      if (
        Number.isNaN(startDate.getTime()) ||
        Number.isNaN(endDate.getTime())
      ) {
        throw new Error("Tanggal mulai dan batas pengisian harus valid.")
      }
      if (endDate < startDate) {
        throw new Error(
          "Batas pengisian tidak boleh lebih awal dari tanggal mulai survei.",
        )
      }
      const year = newYear.trim()
      if (!year) {
        throw new Error("Tahun akademik wajib diisi.")
      }
      const semester = Number(newSemester)
      if (!Number.isInteger(semester) || semester < 1 || semester > 8) {
        throw new Error("Semester target harus berupa angka antara 1 dan 8.")
      }
      const title =
        newTitle.trim() ||
        `Survei Mata Kuliah Pilihan Semester ${
          newTerm === "ganjil" ? "Ganjil" : "Genap"
        } ${year}`
      const created = await pollingService.adminCreatePeriod({
        title,
        academic_year: year,
        target_term: newTerm,
        target_semester: semester,
        start_date: startDate.toISOString(),
        end_date: endDate.toISOString(),
        status: newStatus,
        min_quota_threshold: 15,
        max_votes_per_student: 3,
      })
      setPeriods((rows) => [created, ...rows])
      setSelectedId(created.period_id)
      setCreateOpen(false)
      setNewTitle("")
      setNewYear(nextYearLabel())
      setNewTerm("ganjil")
      setNewSemester("1")
      setNewStart("")
      setNewEnd("")
      setNewStatus("open")
      setNotice("Periode survei baru dibuat.")
    } catch (cause) {
      setCreateError(
        cause instanceof Error && cause.message
          ? cause.message
          : apiErrorMessage(cause, "Periode survei gagal dibuat."),
      )
    } finally {
      setCreating(false)
    }
  }

  return (
    <section aria-labelledby="polling-deadline-title" className="space-y-4">
      <div>
        <h2
          id="polling-deadline-title"
          className="font-heading text-lg font-bold brand-gradient bg-clip-text text-transparent"
        >
          Batas Pengisian Survei MK Pilihan
        </h2>
        <p className="mt-1 max-w-3xl text-sm text-muted">
          Tetapkan batas tanggal pengisian survei mata kuliah pilihan. Batas ini
          hanya penanda: survei tetap dibuka sepanjang semester selama statusnya
          Dibuka.
        </p>
      </div>

      {isLoading ? (
        <p role="status" className="text-sm text-muted">
          Memuat periode survei...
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
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-muted tabular-nums">
              {periods.length} periode survei terdaftar.
            </p>
            <button
              type="button"
              onClick={() => {
                setCreateOpen((open) => !open)
                setCreateError(null)
              }}
              className={cn(
                buttonClass,
                "border border-border bg-surface text-navy hover:bg-accent",
              )}
            >
              {createOpen ? "Tutup formulir" : "Buat periode survei"}
            </button>
          </div>

          {createOpen && (
            <form
              onSubmit={(event) => void create(event)}
              className="grid gap-3 rounded-xl border border-border bg-background p-4 md:grid-cols-2"
            >
              <label className="flex flex-col gap-1 text-xs font-semibold text-foreground">
                Judul
                <input
                  value={newTitle}
                  onChange={(event) => setNewTitle(event.target.value)}
                  placeholder="Survei Mata Kuliah Pilihan"
                  className={inputClass}
                />
              </label>
              <label className="flex flex-col gap-1 text-xs font-semibold text-foreground">
                Tahun akademik
                <input
                  value={newYear}
                  onChange={(event) => setNewYear(event.target.value)}
                  placeholder="2026/2027"
                  className={inputClass}
                />
              </label>
              <label className="flex flex-col gap-1 text-xs font-semibold text-foreground">
                Semester target
                <select
                  value={newTerm}
                  onChange={(event) =>
                    setNewTerm(event.target.value as "ganjil" | "genap")
                  }
                  className={inputClass}
                >
                  <option value="ganjil">Ganjil</option>
                  <option value="genap">Genap</option>
                </select>
              </label>
              <label className="flex flex-col gap-1 text-xs font-semibold text-foreground">
                Semester ke
                <input
                  type="number"
                  min={1}
                  max={8}
                  value={newSemester}
                  onChange={(event) => setNewSemester(event.target.value)}
                  className={inputClass}
                />
              </label>
              <label className="flex flex-col gap-1 text-xs font-semibold text-foreground">
                Mulai dibuka
                <input
                  type="datetime-local"
                  value={newStart}
                  onChange={(event) => setNewStart(event.target.value)}
                  className={inputClass}
                />
              </label>
              <label className="flex flex-col gap-1 text-xs font-semibold text-foreground">
                Batas pengisian
                <input
                  type="datetime-local"
                  value={newEnd}
                  onChange={(event) => setNewEnd(event.target.value)}
                  className={inputClass}
                />
              </label>
              <label className="flex flex-col gap-1 text-xs font-semibold text-foreground">
                Status
                <select
                  value={newStatus}
                  onChange={(event) =>
                    setNewStatus(
                      event.target.value as "upcoming" | "open" | "closed",
                    )
                  }
                  className={inputClass}
                >
                  <option value="upcoming">Belum dibuka</option>
                  <option value="open">Dibuka</option>
                  <option value="closed">Ditutup</option>
                </select>
              </label>
              <div className="flex items-end">
                <button
                  type="submit"
                  disabled={creating}
                  className={cn(
                    buttonClass,
                    "brand-gradient text-white hover:brightness-105",
                  )}
                >
                  {creating ? "Menyimpan..." : "Simpan periode"}
                </button>
              </div>
              {createError && (
                <p
                  role="alert"
                  className="md:col-span-2 rounded-lg border border-orange/30 bg-orange/10 p-3 text-sm text-navy"
                >
                  {createError}
                </p>
              )}
            </form>
          )}

          {periods.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border bg-background px-4 py-6 text-center text-sm text-muted">
              Belum ada periode survei. Buat periode survei terlebih dahulu.
            </p>
          ) : (
            <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
              <ul className="divide-y divide-border rounded-xl border border-border bg-background">
                {periods.map((period) => (
                  <li key={period.period_id}>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedId(period.period_id)
                        setNotice(null)
                        setSaveError(null)
                      }}
                      aria-pressed={selectedId === period.period_id}
                      className={cn(
                        "flex w-full flex-col gap-1 px-4 py-3 text-left transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-700 cursor-pointer",
                        selectedId === period.period_id && "bg-accent",
                      )}
                    >
                      <span className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-foreground">
                          {periodTitle(period)}
                        </span>
                        <StatusLabel
                          variant={
                            period.status === "open"
                              ? "success"
                              : period.status === "closed"
                                ? "neutral"
                                : "info"
                          }
                        >
                          {STATUS_LABEL[period.status] ?? period.status}
                        </StatusLabel>
                      </span>
                      <span className="text-xs text-muted">
                        {period.description}
                      </span>
                      <span className="text-xs text-muted">
                        Mulai dibuka: {formatDeadline(period.start_date)}
                      </span>
                      <span className="text-xs text-muted">
                        Maksimal vote: {period.max_votes_per_student} per
                        mahasiswa
                      </span>
                      <span className="text-xs text-navy">
                        Batas pengisian:{" "}
                        <strong>{formatDeadline(period.end_date)}</strong>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>

              {selected && (
                <form
                  onSubmit={(event) => void save(event)}
                  className="space-y-4 rounded-xl border border-border bg-background p-4"
                >
                  <div className="space-y-1">
                    <h3 className="font-heading text-base font-bold brand-gradient bg-clip-text text-transparent">
                      Ubah batas pengisian
                    </h3>
                    <p className="text-xs text-muted">
                      {periodTitle(selected)}
                    </p>
                  </div>
                  <div className="grid gap-3 md:grid-cols-2">
                    <label className="flex flex-col gap-1 text-xs font-semibold text-foreground">
                      Mulai dibuka
                      <input
                        type="datetime-local"
                        value={startDraft}
                        onChange={(event) => setStartDraft(event.target.value)}
                        className={inputClass}
                      />
                    </label>
                    <label className="flex flex-col gap-1 text-xs font-semibold text-foreground">
                      Batas pengisian
                      <input
                        type="datetime-local"
                        value={endDraft}
                        onChange={(event) => setEndDraft(event.target.value)}
                        className={inputClass}
                      />
                    </label>
                    <label className="flex flex-col gap-1 text-xs font-semibold text-foreground">
                      Status
                      <select
                        value={statusDraft}
                        onChange={(event) =>
                          setStatusDraft(
                            event.target.value as
                              | "upcoming"
                              | "open"
                              | "closed",
                          )
                        }
                        className={inputClass}
                      >
                        <option value="upcoming">Belum dibuka</option>
                        <option value="open">Dibuka</option>
                        <option value="closed">Ditutup</option>
                      </select>
                    </label>
                    <label className="flex flex-col gap-1 text-xs font-semibold text-foreground">
                      Maksimal vote per mahasiswa
                      <input
                        type="number"
                        min={1}
                        max={10}
                        value={maxVotesDraft}
                        onChange={(event) =>
                          setMaxVotesDraft(event.target.value)
                        }
                        className={inputClass}
                      />
                    </label>
                  </div>
                  <p className="text-xs text-muted">
                    Batas pengisian tidak menutup survei. Ubah status menjadi
                    Ditutup hanya jika periode survei memang dihentikan.
                  </p>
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
              )}
            </div>
          )}
        </>
      )}
    </section>
  )
}
