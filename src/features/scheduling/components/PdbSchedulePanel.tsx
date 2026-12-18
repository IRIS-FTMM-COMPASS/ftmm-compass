import { useEffect, useMemo, useState, type FormEvent } from "react"
import { AlertTriangle, RefreshCw } from "lucide-react"
import { apiErrorMessage } from "@/shared/api/client"
import { cn } from "@/shared/utils"
import SearchableCombobox from "@/shared/ui/SearchableCombobox"
import {
  schedulingService,
  type PdbScheduleEntryInput,
  type PdbScheduleResponse,
} from "../schedulingService"

const inputClass =
  "min-h-11 w-full rounded-xl border border-border bg-surface px-3 text-sm text-foreground focus:border-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 transition-colors"

const buttonClass =
  "inline-flex min-h-9 items-center justify-center gap-2 rounded-full px-4 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"

const DAYS = [
  { value: 1, label: "Senin" },
  { value: 2, label: "Selasa" },
  { value: 3, label: "Rabu" },
  { value: 4, label: "Kamis" },
  { value: 5, label: "Jumat" },
]

const START_HOURS = Array.from({ length: 10 }, (_, index) => 7 + index)
const END_HOURS = Array.from({ length: 10 }, (_, index) => 8 + index)

interface DraftEntry extends PdbScheduleEntryInput {
  key: string
}

function blankEntry(): DraftEntry {
  return {
    key: crypto.randomUUID(),
    course_id: "",
    class_label: "A",
    day_of_week: 1,
    start_hour: 8,
    end_hour: 10,
    room_name: "",
    lecturer_id: null,
  }
}

function toDraft(response: PdbScheduleResponse): DraftEntry[] {
  return response.data.map((entry) => ({
    key: entry.entry_id,
    course_id: entry.course_id,
    class_label: entry.class_label,
    day_of_week: entry.day_of_week,
    start_hour: entry.start_hour,
    end_hour: entry.end_hour,
    room_name: entry.room_name,
    lecturer_id: entry.lecturer_id,
    notes: entry.notes,
  }))
}

function toPayload(entries: DraftEntry[]): PdbScheduleEntryInput[] {
  return entries.map((entry) => ({
    course_id: entry.course_id,
    class_label: entry.class_label.trim() || "A",
    day_of_week: entry.day_of_week,
    start_hour: entry.start_hour,
    end_hour: entry.end_hour,
    room_name: entry.room_name.trim(),
    lecturer_id: entry.lecturer_id || null,
    notes: entry.notes ?? null,
  }))
}

export default function PdbSchedulePanel() {
  const [entries, setEntries] = useState<DraftEntry[]>([])
  const [savedSnapshot, setSavedSnapshot] = useState("[]")
  const [meta, setMeta] = useState<PdbScheduleResponse["meta"] | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    setIsLoading(true)
    setLoadError(null)
    schedulingService
      .getPdbSchedule()
      .then((response) => {
        if (!active) return
        const draft = toDraft(response)
        setEntries(draft)
        setSavedSnapshot(JSON.stringify(toPayload(draft)))
        setMeta(response.meta)
      })
      .catch((cause) => {
        if (active)
          setLoadError(apiErrorMessage(cause, "Jadwal PDB tidak dapat dimuat."))
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })
    return () => {
      active = false
    }
  }, [reloadKey])

  const courseOptions = useMemo(
    () =>
      (meta?.courses ?? []).map((course) => ({
        value: course.course_id,
        label: `${course.course_code}, ${course.course_name}`,
        hint:
          course.course_scope === "universitas"
            ? "PDB Universitas"
            : "PDB Saintek",
      })),
    [meta],
  )

  const lecturerOptions = useMemo(
    () => [
      { value: "", label: "Tanpa dosen" },
      ...(meta?.lecturers ?? []).map((lecturer) => ({
        value: lecturer.user_id,
        label: lecturer.full_name,
      })),
    ],
    [meta],
  )

  const updateEntry = (key: string, patch: Partial<DraftEntry>) => {
    setEntries((rows) =>
      rows.map((row) => (row.key === key ? { ...row, ...patch } : row)),
    )
    setNotice(null)
  }

  const dirty = JSON.stringify(toPayload(entries)) !== savedSnapshot

  const save = async (event: FormEvent) => {
    event.preventDefault()
    if (!dirty || saving) return

    for (const [index, entry] of entries.entries()) {
      const label = `Baris ${index + 1}`
      if (!entry.course_id) {
        setSaveError(`${label}: pilih mata kuliah PDB terlebih dahulu.`)
        return
      }
      if (!entry.room_name.trim()) {
        setSaveError(`${label}: nama ruang PDB wajib diisi.`)
        return
      }
      if (entry.end_hour <= entry.start_hour) {
        setSaveError(`${label}: jam selesai harus lebih besar dari jam mulai.`)
        return
      }
    }

    setSaving(true)
    setSaveError(null)
    setNotice(null)
    try {
      const payload: PdbScheduleEntryInput[] = entries.map((entry) => ({
        course_id: entry.course_id,
        class_label: entry.class_label.trim() || "A",
        day_of_week: entry.day_of_week,
        start_hour: entry.start_hour,
        end_hour: entry.end_hour,
        room_name: entry.room_name.trim(),
        lecturer_id: entry.lecturer_id || null,
        notes: entry.notes ?? null,
      }))
      const response = await schedulingService.savePdbSchedule(payload)
      setEntries(toDraft(response))
      setMeta(response.meta)
      setNotice(
        response.meta.auto_adjusted
          ? "Jadwal PDB tersimpan dan jadwal prodi yang bertabrakan telah disesuaikan otomatis."
          : "Jadwal PDB tersimpan.",
      )
    } catch (cause) {
      setSaveError(apiErrorMessage(cause, "Jadwal PDB gagal disimpan."))
    } finally {
      setSaving(false)
    }
  }

  return (
    <section aria-labelledby="pdb-schedule-title" className="space-y-4">
      <div className="space-y-1">
        <h2
          id="pdb-schedule-title"
          className="font-heading text-lg font-bold brand-gradient bg-clip-text text-transparent"
        >
          Jadwal PDB Universitas &amp; Saintek
        </h2>
        <p className="max-w-3xl text-sm text-muted">
          Isi manual jadwal MK bercakupan PDB universitas dan saintek. Data ini
          dipakai lintas semester (tidak per periode dan tanpa deadline); jika
          jadwal resmi dari universitas berubah, edit di sini dan sistem
          menyesuaikan jadwal prodi yang bertabrakan. Ruang PDB berada di lantai
          3, 4, dan 5, terpisah dari ruang prodi.
        </p>
      </div>

      {isLoading ? (
        <p role="status" className="text-sm text-muted">
          Memuat jadwal PDB...
        </p>
      ) : loadError ? (
        <div role="alert" className="flex flex-wrap items-center gap-3">
          <span className="text-sm text-orange">{loadError}</span>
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
        <form onSubmit={(event) => void save(event)} className="space-y-4">
          {meta && meta.conflict_count > 0 && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-orange/30 bg-orange/10 px-4 py-3 text-xs text-navy"
            >
              <AlertTriangle
                className="mt-0.5 h-4 w-4 shrink-0 text-orange"
                aria-hidden="true"
              />
              <div className="space-y-1">
                <p className="font-semibold">
                  {meta.conflict_count} bentrok dengan jadwal prodi.
                </p>
                <ul className="space-y-0.5">
                  {meta.conflicts.slice(0, 5).map((conflict, index) => (
                    <li
                      key={`${conflict.entry_id}-${conflict.class_section_id}-${index}`}
                    >
                      {conflict.pdb_course_code} {conflict.pdb_class_label} (
                      {conflict.kind === "room" ? "ruang" : "dosen"}) dengan{" "}
                      {conflict.class_course_code} kelas{" "}
                      {conflict.class_section_code}
                    </li>
                  ))}
                  {meta.conflicts.length > 5 && (
                    <li>Dan {meta.conflicts.length - 5} bentrok lainnya.</li>
                  )}
                </ul>
              </div>
            </div>
          )}

          {entries.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border bg-background px-4 py-6 text-center text-sm text-muted">
              Belum ada jadwal PDB. Tambahkan baris jadwal terlebih dahulu.
            </p>
          ) : (
            <ul className="space-y-3">
              {entries.map((entry, index) => (
                <li
                  key={entry.key}
                  className="space-y-3 rounded-xl border border-border bg-background p-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-navy">
                      Baris jadwal {index + 1}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setEntries((rows) =>
                          rows.filter((row) => row.key !== entry.key),
                        )
                        setNotice(null)
                        setSaveError(null)
                      }}
                      aria-label={`Hapus baris jadwal ${index + 1}`}
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-orange/40 bg-surface px-3 text-xs font-semibold text-orange transition-colors hover:bg-orange/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2 cursor-pointer"
                    >
                      Hapus
                    </button>
                  </div>
                  <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                    <SearchableCombobox
                      id={`pdb-course-${entry.key}`}
                      label="Mata kuliah PDB"
                      options={courseOptions}
                      value={entry.course_id}
                      onChange={(value) =>
                        updateEntry(entry.key, { course_id: value })
                      }
                      placeholder="Pilih mata kuliah"
                      searchPlaceholder="Cari kode atau nama MK"
                      emptyLabel="MK PDB tidak ditemukan."
                      className="w-full"
                    />
                    <label className="flex flex-col gap-1 text-xs font-semibold text-foreground">
                      Kelas
                      <input
                        value={entry.class_label}
                        onChange={(event) =>
                          updateEntry(entry.key, {
                            class_label: event.target.value,
                          })
                        }
                        className={inputClass}
                        placeholder="A"
                      />
                    </label>
                    <label className="flex flex-col gap-1 text-xs font-semibold text-foreground">
                      Hari
                      <select
                        value={entry.day_of_week}
                        onChange={(event) =>
                          updateEntry(entry.key, {
                            day_of_week: Number(event.target.value),
                          })
                        }
                        className={inputClass}
                      >
                        {DAYS.map((day) => (
                          <option key={day.value} value={day.value}>
                            {day.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <label className="flex flex-col gap-1 text-xs font-semibold text-foreground">
                        Mulai
                        <select
                          value={entry.start_hour}
                          onChange={(event) =>
                            updateEntry(entry.key, {
                              start_hour: Number(event.target.value),
                            })
                          }
                          className={inputClass}
                        >
                          {START_HOURS.map((hour) => (
                            <option key={hour} value={hour}>
                              {String(hour).padStart(2, "0")}:00
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="flex flex-col gap-1 text-xs font-semibold text-foreground">
                        Selesai
                        <select
                          value={entry.end_hour}
                          onChange={(event) =>
                            updateEntry(entry.key, {
                              end_hour: Number(event.target.value),
                            })
                          }
                          className={inputClass}
                        >
                          {END_HOURS.map((hour) => (
                            <option key={hour} value={hour}>
                              {String(hour).padStart(2, "0")}:00
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>
                    <label className="flex flex-col gap-1 text-xs font-semibold text-foreground">
                      Ruang PDB (lantai 3, 4, atau 5)
                      <input
                        value={entry.room_name}
                        onChange={(event) =>
                          updateEntry(entry.key, {
                            room_name: event.target.value,
                          })
                        }
                        placeholder="Contoh: Ruang PDB 3.01"
                        className={inputClass}
                      />
                    </label>
                    <SearchableCombobox
                      id={`pdb-lecturer-${entry.key}`}
                      label="Dosen PDB (opsional)"
                      options={lecturerOptions}
                      value={entry.lecturer_id ?? ""}
                      onChange={(value) =>
                        updateEntry(entry.key, {
                          lecturer_id: value || null,
                        })
                      }
                      placeholder="Pilih dosen bila diampu dosen FTMM"
                      searchPlaceholder="Cari nama dosen"
                      emptyLabel="Dosen tidak ditemukan."
                      className="w-full"
                    />
                  </div>
                  {entry.end_hour <= entry.start_hour && (
                    <p role="alert" className="text-xs text-orange">
                      Jam selesai harus lebih besar dari jam mulai.
                    </p>
                  )}
                </li>
              ))}
            </ul>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setEntries((rows) => [...rows, blankEntry()])}
              className={cn(
                buttonClass,
                "border border-border bg-surface text-navy hover:bg-accent",
              )}
            >
              Tambah baris
            </button>
            <button
              type="submit"
              disabled={!dirty || saving}
              className={cn(
                buttonClass,
                "brand-gradient text-white hover:brightness-105",
              )}
              aria-busy={saving}
            >
              {saving ? "Menyimpan..." : "Simpan jadwal PDB"}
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
    </section>
  )
}
