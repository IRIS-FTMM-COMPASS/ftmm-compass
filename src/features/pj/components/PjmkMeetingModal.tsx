import { useEffect, useMemo, useState } from "react"
import { AlertCircle, RefreshCw, X } from "lucide-react"
import ModalShell from "@/shared/ui/course/ModalShell"
import StatusLabel from "@/shared/ui/StatusLabel"
import { semesterLabel } from "@/shared/domain/academics"
import { useDiscardGuard } from "@/shared/hooks/useDiscardGuard"
import { apiErrorMessage } from "@/shared/api/client"
import { cn } from "@/shared/utils"
import {
  schedulingService,
  type MyPjmkClass,
  type MyPjmkDetail,
  type MyPjmkItem,
  type MyPjmkMeeting,
} from "@/features/scheduling/schedulingService"

export const FIXED_MATERIALS: Record<number, string> = { 8: "UTS", 16: "UAS" }

interface DraftClass extends MyPjmkClass {
  meetings: MyPjmkMeeting[]
}

function normalizeClasses(classes: MyPjmkClass[]): DraftClass[] {
  return classes.map((item) => ({
    ...item,
    meetings: item.meetings.map((meeting) => ({ ...meeting })),
  }))
}

function meetingStatus(meeting: MyPjmkMeeting): {
  label: string
  className: string
} {
  const hasMaterial = Boolean(meeting.material?.trim())
  const hasInstructor = Boolean(meeting.instructor_reference_id)
  if (hasMaterial && hasInstructor) {
    return { label: "Terisi", className: "text-success" }
  }
  if (hasMaterial || hasInstructor) {
    return { label: "Sebagian", className: "text-warning" }
  }
  return { label: "Kosong", className: "text-muted" }
}

function ClassMeetingSummary({ entry }: { entry: MyPjmkClass }) {
  let filled = 0
  let total = 0
  for (const meeting of entry.meetings) {
    if (FIXED_MATERIALS[meeting.meeting_number] !== undefined) continue
    total += 1
    if (meeting.material?.trim() && meeting.instructor_reference_id) {
      filled += 1
    }
  }
  return (
    <span className="text-xs text-muted">
      <span className="font-bold text-foreground">
        {filled}/{total}
      </span>{" "}
      pertemuan terisi
    </span>
  )
}

function scheduleSummary(item: MyPjmkClass): string {
  if (item.schedules.length === 0) return "Jadwal belum ditentukan"
  return item.schedules
    .map(
      (schedule) =>
        `${schedule.day} ${schedule.start_time}-${schedule.end_time}${
          schedule.room ? `, ${schedule.room}` : ""
        }`,
    )
    .join(", ")
}

interface PjmkMeetingModalProps {
  item: MyPjmkItem
  onClose: () => void
}

export default function PjmkMeetingModal({
  item,
  onClose,
}: PjmkMeetingModalProps) {
  const [detail, setDetail] = useState<MyPjmkDetail | null>(null)
  const [classes, setClasses] = useState<DraftClass[]>([])
  const [baseline, setBaseline] = useState("[]")
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [isSaving, setIsSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null)

  const dirty = useMemo(
    () => JSON.stringify(classes) !== baseline,
    [classes, baseline],
  )

  const { requestClose, discardDialog } = useDiscardGuard({
    dirty: !isLoading && !isSaving && dirty,
    onClose,
  })

  useEffect(() => {
    let active = true
    setIsLoading(true)
    setLoadError(null)
    schedulingService
      .getMyPjmkDetail(item.curriculum_course_id)
      .then((response) => {
        if (!active) return
        const next = normalizeClasses(response.data.classes)
        setDetail(response.data)
        setClasses(next)
        setBaseline(JSON.stringify(next))
      })
      .catch((cause) => {
        if (active) {
          setLoadError(
            apiErrorMessage(
              cause,
              "Rencana pertemuan mata kuliah tidak dapat dimuat.",
            ),
          )
        }
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })
    return () => {
      active = false
    }
  }, [item.curriculum_course_id, reloadKey])

  const updateMeeting = (
    classSectionId: string,
    meetingNumber: number,
    patch: Partial<Pick<MyPjmkMeeting, "material" | "instructor_reference_id">>,
  ) => {
    setSaveSuccess(null)
    setClasses((prev) =>
      prev.map((entry) =>
        entry.class_section_id !== classSectionId
          ? entry
          : {
              ...entry,
              meetings: entry.meetings.map((meeting) =>
                meeting.meeting_number !== meetingNumber
                  ? meeting
                  : { ...meeting, ...patch },
              ),
            },
      ),
    )
  }

  const copyFromFirstClass = (targetId: string) => {
    const source = classes[0]
    if (!source) return
    setSaveSuccess(null)
    setClasses((prev) =>
      prev.map((entry) =>
        entry.class_section_id !== targetId
          ? entry
          : {
              ...entry,
              meetings: source.meetings.map((meeting) => ({
                ...meeting,
                material:
                  FIXED_MATERIALS[meeting.meeting_number] ?? meeting.material,
                instructor_reference_id:
                  FIXED_MATERIALS[meeting.meeting_number] !== undefined
                    ? null
                    : meeting.instructor_reference_id,
              })),
            },
      ),
    )
  }

  const handleSave = async () => {
    if (!detail || isSaving || classes.length === 0) return
    setIsSaving(true)
    setSaveError(null)
    setSaveSuccess(null)
    try {
      const response = await schedulingService.saveMyPjmkMeetings(
        item.curriculum_course_id,
        classes.map((entry) => ({
          class_section_id: entry.class_section_id,
          meetings: entry.meetings.map((meeting) => ({
            meeting_number: meeting.meeting_number,
            material:
              FIXED_MATERIALS[meeting.meeting_number] ??
              (meeting.material?.trim() || null),
            instructor_reference_id:
              FIXED_MATERIALS[meeting.meeting_number] !== undefined
                ? null
                : (meeting.instructor_reference_id ?? null),
          })),
        })),
      )
      const next = normalizeClasses(response.data.classes)
      setDetail(response.data)
      setClasses(next)
      setBaseline(JSON.stringify(next))
      setSaveSuccess("Rencana pertemuan berhasil disimpan.")
      onClose()
    } catch (cause) {
      setSaveError(apiErrorMessage(cause, "Gagal menyimpan rencana pertemuan."))
    } finally {
      setIsSaving(false)
    }
  }

  const instructors = detail?.instructors ?? []

  return (
    <>
      <ModalShell
        onClose={requestClose}
        labelledBy="pjmk-meeting-title"
        overlayClassName="bg-black/60 backdrop-blur-xs animate-in fade-in duration-200"
        panelClassName="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-2xl animate-in zoom-in-95 duration-200"
      >
        <div className="flex items-start justify-between gap-3 border-b border-border p-5">
          <div className="min-w-0">
            <p className="font-mono text-xs font-semibold text-navy">
              {item.course_code}
            </p>
            <h3
              id="pjmk-meeting-title"
              className="mt-1 font-heading text-lg font-bold text-foreground"
            >
              {item.course_name}
            </h3>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <StatusLabel variant="neutral">{item.type}</StatusLabel>
              <StatusLabel variant="neutral">{item.credits} SKS</StatusLabel>
              <StatusLabel variant="neutral">
                {semesterLabel(item.semester)}
              </StatusLabel>
            </div>
          </div>
          <button
            type="button"
            onClick={requestClose}
            aria-label="Tutup jadwal mengajar"
            className="inline-flex min-h-9 min-w-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted transition-colors hover:bg-accent hover:text-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-5">
          {isLoading && (
            <p
              role="status"
              className="rounded-xl border border-border bg-background px-4 py-8 text-center text-sm text-muted"
            >
              Memuat kelas dan tim pengajar...
            </p>
          )}

          {!isLoading && loadError && (
            <div
              role="alert"
              className="flex flex-col gap-3 rounded-xl border border-orange/30 bg-orange/10 p-4 text-sm text-foreground sm:flex-row sm:items-center sm:justify-between"
            >
              <span className="flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0 text-orange" />
                {loadError}
              </span>
              <button
                type="button"
                onClick={() => setReloadKey((value) => value + 1)}
                className="inline-flex min-h-9 items-center justify-center gap-2 rounded-full border border-orange bg-surface px-4 text-xs font-semibold text-orange transition-colors hover:bg-orange/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                Coba lagi
              </button>
            </div>
          )}

          {!isLoading && !loadError && detail && (
            <>
              <div className="grid gap-4 sm:grid-cols-2">
                <section className="rounded-xl border border-border bg-background p-4">
                  <h4 className="font-heading text-sm font-bold text-foreground">
                    Daftar Kelas
                  </h4>
                  {classes.length === 0 ? (
                    <p className="mt-2 text-sm text-muted">
                      Belum ada kelas pada periode aktif untuk mata kuliah ini.
                    </p>
                  ) : (
                    <ul className="mt-2 space-y-2">
                      {classes.map((entry) => (
                        <li key={entry.class_section_id}>
                          <p className="text-sm font-semibold text-foreground">
                            Kelas {entry.section_code}
                          </p>
                          <p className="text-xs text-muted">
                            {scheduleSummary(entry)}
                          </p>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>

                <section className="rounded-xl border border-border bg-background p-4">
                  <h4 className="font-heading text-sm font-bold text-foreground">
                    Tim Pengajar
                  </h4>
                  {instructors.length === 0 ? (
                    <p className="mt-2 text-sm text-muted">
                      Belum ada pengajar pada mata kuliah ini.
                    </p>
                  ) : (
                    <ul className="mt-2 space-y-2">
                      {instructors.map((instructor) => (
                        <li
                          key={instructor.instructor_reference_id}
                          className="flex flex-wrap items-center gap-2"
                        >
                          <span className="text-sm text-foreground">
                            {instructor.instructor_name}
                          </span>
                          {instructor.is_pjmk && (
                            <StatusLabel variant="teal">PJMK</StatusLabel>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              </div>

              {classes.map((entry, index) => (
                <section
                  key={entry.class_section_id}
                  aria-labelledby={`pjmk-class-${entry.class_section_id}`}
                  className="space-y-3 rounded-xl border border-border bg-background p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <h4
                        id={`pjmk-class-${entry.class_section_id}`}
                        className="font-heading text-sm font-bold text-foreground"
                      >
                        Kelas {entry.section_code}
                      </h4>
                      <ClassMeetingSummary entry={entry} />
                    </div>
                    {index > 0 && classes[0] && (
                      <button
                        type="button"
                        onClick={() =>
                          copyFromFirstClass(entry.class_section_id)
                        }
                        className="inline-flex min-h-9 cursor-pointer items-center justify-center rounded-full border border-border bg-surface px-4 text-xs font-semibold text-navy transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2"
                      >
                        Salin dari kelas {classes[0].section_code}
                      </button>
                    )}
                  </div>

                  <div className="overflow-x-auto rounded-xl border border-border bg-surface">
                    <table className="w-full min-w-[560px] text-left text-sm">
                      <thead className="border-b border-border bg-surface text-xs font-semibold text-muted">
                        <tr>
                          <th className="w-24 px-3 py-2.5">Pertemuan</th>
                          <th className="px-3 py-2.5">Materi</th>
                          <th className="w-64 px-3 py-2.5">Pengajar</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {entry.meetings.map((meeting) => {
                          const fixed = FIXED_MATERIALS[meeting.meeting_number]
                          const status = meetingStatus(meeting)
                          return (
                            <tr key={meeting.meeting_number}>
                              <td className="px-3 py-2">
                                <span className="block font-mono text-xs font-semibold text-navy">
                                  M{meeting.meeting_number}
                                </span>
                                {fixed === undefined && (
                                  <span
                                    className={cn(
                                      "mt-0.5 block text-[10px] font-semibold",
                                      status.className,
                                    )}
                                  >
                                    {status.label}
                                  </span>
                                )}
                              </td>
                              <td className="px-3 py-2">
                                <input
                                  type="text"
                                  value={fixed ?? meeting.material ?? ""}
                                  readOnly={fixed !== undefined}
                                  disabled={fixed !== undefined}
                                  onChange={(event) =>
                                    updateMeeting(
                                      entry.class_section_id,
                                      meeting.meeting_number,
                                      { material: event.target.value },
                                    )
                                  }
                                  placeholder={
                                    fixed ? undefined : "Materi pertemuan"
                                  }
                                  aria-label={`Materi ${entry.section_code} M${meeting.meeting_number}`}
                                  className="min-h-11 w-full rounded-xl border border-border bg-surface px-3 text-sm text-foreground placeholder:text-muted focus:border-blue-700 focus:outline-none focus:ring-1 focus:ring-blue-700 disabled:bg-background disabled:text-foreground"
                                />
                              </td>
                              <td className="px-3 py-2">
                                {fixed !== undefined ? (
                                  <span
                                    className="inline-flex min-h-11 items-center px-1 text-sm text-muted"
                                    aria-label={`Pengajar ${entry.section_code} M${meeting.meeting_number} tidak diperlukan`}
                                  >
                                    -
                                  </span>
                                ) : (
                                  <select
                                    value={
                                      meeting.instructor_reference_id ?? ""
                                    }
                                    onChange={(event) =>
                                      updateMeeting(
                                        entry.class_section_id,
                                        meeting.meeting_number,
                                        {
                                          instructor_reference_id:
                                            event.target.value || null,
                                        },
                                      )
                                    }
                                    aria-label={`Pengajar ${entry.section_code} M${meeting.meeting_number}`}
                                    className="min-h-11 w-full cursor-pointer rounded-xl border border-border bg-surface px-3 text-sm text-foreground focus:border-blue-700 focus:outline-none focus:ring-1 focus:ring-blue-700"
                                  >
                                    <option value="">Pilih pengajar</option>
                                    {instructors.map((instructor) => (
                                      <option
                                        key={instructor.instructor_reference_id}
                                        value={
                                          instructor.instructor_reference_id
                                        }
                                      >
                                        {instructor.instructor_name}
                                      </option>
                                    ))}
                                  </select>
                                )}
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                </section>
              ))}
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border p-4">
          <div className="min-w-0 space-y-1">
            {saveError && (
              <p role="alert" className="text-xs text-danger">
                {saveError}
              </p>
            )}
            {saveSuccess && (
              <p role="status" className="text-xs text-success">
                {saveSuccess}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={
              isLoading ||
              Boolean(loadError) ||
              isSaving ||
              classes.length === 0
            }
            className="inline-flex min-h-9 cursor-pointer items-center justify-center rounded-full brand-gradient px-4 text-xs font-semibold text-white transition hover:brightness-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSaving ? "Menyimpan..." : "Simpan"}
          </button>
        </div>
      </ModalShell>
      {discardDialog}
    </>
  )
}
