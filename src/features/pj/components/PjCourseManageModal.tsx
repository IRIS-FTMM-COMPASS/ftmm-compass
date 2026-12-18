import { useEffect, useMemo, useState, type FormEvent } from "react"
import {
  AlertCircle,
  Loader2,
  Lock,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from "lucide-react"
import ModalShell from "@/shared/ui/course/ModalShell"
import ConfirmDialog from "@/shared/ui/ConfirmDialog"
import StatusLabel from "@/shared/ui/StatusLabel"
import { semesterLabel } from "@/shared/domain/academics"
import { useDiscardGuard } from "@/shared/hooks/useDiscardGuard"
import { ApiError, apiErrorMessage } from "@/shared/api/client"
import { cn } from "@/shared/utils"
import {
  pjService,
  type PjAvailabilityItem,
} from "@/features/polling/pollingService"
import {
  schedulingService,
  type InstructorReferenceResponse,
} from "@/features/scheduling/schedulingService"

interface PjCourseManageModalProps {
  item: PjAvailabilityItem
  academicPeriodId: string
  currentTerm?: string | null
  hideTeamManagement?: boolean
  onClose: () => void
  onSaved: (item: PjAvailabilityItem) => void
}

interface QuotaFieldErrors {
  classCount?: string
  capacity?: string
}

const LOCK_REASON_LABELS: Record<string, string> = {
  semester_berjalan: "Semester berjalan — perubahan terkunci",

  bukan_pilihan: "Bukan MK Pilihan",

  dinonaktifkan: "MK sudah dinonaktifkan",

  prodi_lain: "Dikelola program studi lain",
}

function lockReasonLabel(reason: string | null | undefined): string {
  if (!reason) return ""

  return LOCK_REASON_LABELS[reason] ?? reason.replace(/_/g, " ")
}

const NAME_TITLES: Record<string, true> = {
  dr: true,

  ir: true,

  prof: true,

  drs: true,

  dra: true,

  eng: true,

  hj: true,

  h: true,

  cand: true,

  sp: true,

  btkv: true,

  k: true,
}

/** Samakan aturan backend: buang gelar setelah koma pertama, kecilkan, dan sisakan kata bermakna. */

function normalizeInstructorName(raw: string | null | undefined): string {
  if (!raw) return ""

  const head = raw.split(",", 1)[0]?.toLowerCase() ?? ""

  return head

    .replace(/[^a-z]+/g, " ")

    .split(" ")

    .filter((token) => token.length > 1 && !NAME_TITLES[token])

    .join(" ")
}

const PJMK_TEAM_MESSAGE =
  "PJMK sudah mengajar mata kuliah ini dan tidak dapat menjadi anggota tim pengajar."

const TEAM_MEMBER_MESSAGE =
  "Anggota tim pengajar tersebut sudah terdaftar pada mata kuliah ini."

const inputClass =
  "h-11 w-full rounded-xl border border-border bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 disabled:cursor-not-allowed disabled:opacity-60"

const numberInputClass =
  "h-11 w-full rounded-xl border border-border bg-background px-3 font-mono text-sm font-semibold text-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 disabled:cursor-not-allowed disabled:opacity-60"

export default function PjCourseManageModal({
  item,
  academicPeriodId,
  currentTerm,
  hideTeamManagement = false,
  onClose,
  onSaved,
}: PjCourseManageModalProps) {
  const isReadOnly = item.lock_reason === "prodi_lain"

  const statusLocked = !item.can_toggle

  const statusReason = lockReasonLabel(item.lock_reason)

  let unavailableReason: string | null = null
  if (!item.is_active && !isReadOnly) {
    const semesterOdd =
      item.semester !== null && item.semester !== undefined
        ? item.semester % 2 === 1
        : null
    const parityMismatch =
      (currentTerm === "ganjil" && semesterOdd === false) ||
      (currentTerm === "genap" && semesterOdd === true)
    if (item.deactivated_by_role) {
      unavailableReason = `Mata kuliah ini tidak tersedia karena dinonaktifkan oleh ${
        item.deactivated_by_role
      }${
        item.deactivation_reason
          ? ` dengan alasan "${item.deactivation_reason}"`
          : ""
      }. Silakan scroll ke bawah untuk membuka mata kuliah secara manual.`
    } else if (parityMismatch) {
      unavailableReason = `Mata kuliah ini tidak tersedia karena merupakan mata kuliah semester ${
        semesterOdd ? "ganjil" : "genap"
      }. Silakan scroll ke bawah untuk membuka mata kuliah secara manual.`
    } else if (item.type === "Pilihan") {
      unavailableReason =
        "Mata kuliah ini tidak tersedia karena jumlah peminat tidak mencukupi. Silakan scroll ke bawah untuk membuka mata kuliah secara manual."
    } else {
      unavailableReason =
        "Mata kuliah ini tidak dibuka semester ini. Silakan scroll ke bawah untuk membuka mata kuliah secara manual."
    }
  }

  const initialClassCount = item.class_count ?? 1

  const initialCapacity = item.capacity_per_class ?? 40

  const [classCount, setClassCount] = useState(String(initialClassCount))

  const [capacity, setCapacity] = useState(String(initialCapacity))

  const [isActive, setIsActive] = useState(item.is_active)

  const [reason, setReason] = useState("")

  const [fieldErrors, setFieldErrors] = useState<QuotaFieldErrors>({})

  const [saveError, setSaveError] = useState<string | null>(null)

  const [isSaving, setIsSaving] = useState(false)

  const [team, setTeam] = useState<InstructorReferenceResponse[]>([])

  const [pjmk, setPjmk] = useState<InstructorReferenceResponse | null>(null)

  const [teamLoading, setTeamLoading] = useState(true)

  const [teamError, setTeamError] = useState<string | null>(null)

  const [teamReloadKey, setTeamReloadKey] = useState(0)

  const [deletingId, setDeletingId] = useState<string | null>(null)

  const [deleteError, setDeleteError] = useState<Record<string, string | null>>(
    {},
  )

  const [instructorName, setInstructorName] = useState("")

  const [isAdding, setIsAdding] = useState(false)

  const [addError, setAddError] = useState<string | null>(null)

  const [pjmkBusyId, setPjmkBusyId] = useState<string | null>(null)

  const [pjmkError, setPjmkError] = useState<string | null>(null)

  const [pjmkMoveTarget, setPjmkMoveTarget] =
    useState<InstructorReferenceResponse | null>(null)

  const availabilityLocked = !isActive

  const quotaChanged =
    classCount !== String(initialClassCount) ||
    capacity !== String(initialCapacity)

  const statusChanged = isActive !== item.is_active

  const hasChanges = quotaChanged || statusChanged

  const dirty =
    hasChanges || (!hideTeamManagement && instructorName.trim() !== "")

  const { requestClose, discardDialog } = useDiscardGuard({
    dirty: dirty && !isSaving,

    onClose,
  })

  useEffect(() => {
    if (hideTeamManagement) {
      setTeamLoading(false)
      return
    }

    let active = true

    if (!academicPeriodId) {
      setTeamLoading(false)

      setTeamError("Periode akademik tidak tersedia.")

      return () => {
        active = false
      }
    }

    setTeamLoading(true)

    setTeamError(null)

    schedulingService

      .listInstructorReferences({ academic_period_id: academicPeriodId })

      .then((references) => {
        if (!active) return

        const courseReferences = references.filter(
          (reference) =>
            reference.curriculum_course_id === item.curriculum_course_id,
        )

        setTeam(
          courseReferences.filter(
            (reference) => reference.instructor_role === "teaching_team",
          ),
        )

        setPjmk(
          courseReferences.find(
            (reference) => reference.instructor_role === "pjmk",
          ) ?? null,
        )
      })

      .catch((cause) => {
        if (!active) return

        setTeamError(
          apiErrorMessage(cause, "Daftar tim pengajar tidak dapat dimuat."),
        )
      })

      .finally(() => {
        if (active) setTeamLoading(false)
      })

    return () => {
      active = false
    }
  }, [
    academicPeriodId,
    hideTeamManagement,
    item.curriculum_course_id,
    teamReloadKey,
  ])

  const totalQuota = useMemo(() => {
    const count = Number(classCount)

    const size = Number(capacity)

    if (!Number.isFinite(count) || !Number.isFinite(size)) return null

    return count * size
  }, [classCount, capacity])

  const pjmkName = pjmk ? (pjmk.lecturer_name ?? pjmk.instructor_name) : null

  const duplicateMessage = (name: string): string | null => {
    const normalized = normalizeInstructorName(name)

    if (pjmk) {
      const pjmkNames = [pjmk.instructor_name, pjmk.lecturer_name]
        .map(normalizeInstructorName)
        .filter(Boolean)
      if (normalized && pjmkNames.includes(normalized)) {
        return PJMK_TEAM_MESSAGE
      }
    }

    const inTeam = team.some((member) => {
      const memberNames = [member.instructor_name, member.lecturer_name]
        .map(normalizeInstructorName)
        .filter(Boolean)
      return Boolean(normalized) && memberNames.includes(normalized)
    })

    return inTeam ? TEAM_MEMBER_MESSAGE : null
  }

  const handleSave = async () => {
    if (isReadOnly || isSaving || !hasChanges) return

    const count = Number(classCount)

    const size = Number(capacity)

    const errors: QuotaFieldErrors = {}

    if (!Number.isInteger(count) || count < 1 || count > 3) {
      errors.classCount = "Jumlah kelas harus berupa angka antara 1 dan 3."
    }

    if (!Number.isInteger(size) || size < 1 || size > 100) {
      errors.capacity =
        "Kapasitas per kelas harus berupa angka antara 1 dan 100."
    }

    setFieldErrors(errors)

    if (errors.classCount || errors.capacity) return

    setIsSaving(true)

    setSaveError(null)

    try {
      let merged: PjAvailabilityItem = { ...item }

      if (quotaChanged) {
        const quota = await pjService.setQuota(item.curriculum_course_id, {
          class_count: count,

          capacity_per_class: size,
        })

        merged = {
          ...merged,

          class_count: quota.class_count,

          capacity_per_class: quota.capacity_per_class,

          total_quota: quota.total_quota,

          enrolled_count: quota.enrolled_count,
        }
      }

      if (statusChanged) {
        const availability = await pjService.setAvailability(
          item.curriculum_course_id,

          isActive,

          reason.trim() || undefined,
        )

        merged = {
          ...merged,

          ...availability,

          class_count: merged.class_count,

          capacity_per_class: merged.capacity_per_class,

          total_quota: merged.total_quota,

          enrolled_count: merged.enrolled_count,
        }
      }

      onSaved(merged)

      onClose()
    } catch (cause) {
      setSaveError(apiErrorMessage(cause, "Perubahan gagal disimpan."))
    } finally {
      setIsSaving(false)
    }
  }

  const handleAddInstructor = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (isReadOnly || isAdding || !academicPeriodId) return

    const name = instructorName.trim()

    if (!name) {
      setAddError("Nama pengajar wajib diisi.")

      return
    }

    const duplicate = duplicateMessage(name)

    if (duplicate) {
      setAddError(duplicate)

      return
    }

    setIsAdding(true)

    setAddError(null)

    try {
      const created = await schedulingService.createInstructorReference({
        curriculum_course_id: item.curriculum_course_id,
        academic_period_id: academicPeriodId,
        instructor_name: name,
        instructor_role: "teaching_team",
      })

      setTeam((previous) => [...previous, created])
      setInstructorName("")
    } catch (cause) {
      if (cause instanceof ApiError && cause.status === 409) {
        const code = cause.code

        const message = cause.message

        if (code === "pjmk_is_team" || /pjmk/i.test(message)) {
          setAddError(PJMK_TEAM_MESSAGE)
        } else if (
          code === "team_member_exists" ||
          /terdaftar/i.test(message)
        ) {
          setAddError(TEAM_MEMBER_MESSAGE)
        } else {
          setAddError(message)
        }
      } else {
        setAddError(
          apiErrorMessage(cause, "Pengajar gagal ditambahkan ke tim."),
        )
      }
    } finally {
      setIsAdding(false)
    }
  }

  const handleRemoveInstructor = async (
    reference: InstructorReferenceResponse,
  ) => {
    if (
      isReadOnly ||
      deletingId === reference.reference_id ||
      !academicPeriodId
    )
      return

    setDeletingId(reference.reference_id)

    setDeleteError((previous) => ({
      ...previous,

      [reference.reference_id]: null,
    }))

    try {
      await schedulingService.deleteInstructorReference(
        reference.reference_id,

        academicPeriodId,
      )

      setTeam((previous) =>
        previous.filter(
          (entry) => entry.reference_id !== reference.reference_id,
        ),
      )
    } catch (cause) {
      setDeleteError((previous) => ({
        ...previous,

        [reference.reference_id]: apiErrorMessage(
          cause,

          "Pengajar gagal dihapus dari tim.",
        ),
      }))
    } finally {
      setDeletingId(null)
    }
  }

  const setReferenceRole = (
    reference: InstructorReferenceResponse,
    role: "pjmk" | "teaching_team",
  ) =>
    schedulingService.updateInstructorReference(reference.reference_id, {
      academic_period_id: academicPeriodId,
      instructor_role: role,
    })

  const handlePromotePjmk = async (reference: InstructorReferenceResponse) => {
    if (isReadOnly || pjmkBusyId || !academicPeriodId) return
    setPjmkBusyId(reference.reference_id)
    setPjmkError(null)
    try {
      const updated = await setReferenceRole(reference, "pjmk")
      setPjmk(updated)
      setTeam((previous) =>
        previous.filter((entry) => entry.reference_id !== updated.reference_id),
      )
    } catch (cause) {
      setPjmkError(apiErrorMessage(cause, "PJMK gagal ditetapkan."))
    } finally {
      setPjmkBusyId(null)
    }
  }

  const handleDemotePjmk = async () => {
    if (isReadOnly || pjmkBusyId || !pjmk || !academicPeriodId) return
    const current = pjmk
    setPjmkBusyId(current.reference_id)
    setPjmkError(null)
    try {
      const updated = await setReferenceRole(current, "teaching_team")
      setPjmk(null)
      setTeam((previous) => [...previous, updated])
    } catch (cause) {
      setPjmkError(apiErrorMessage(cause, "PJMK gagal dicabut."))
    } finally {
      setPjmkBusyId(null)
    }
  }

  const confirmPjmkMove = async () => {
    const target = pjmkMoveTarget
    if (!target || !pjmk || isReadOnly || pjmkBusyId || !academicPeriodId)
      return
    const current = pjmk
    setPjmkBusyId(target.reference_id)
    setPjmkError(null)
    try {
      const demoted = await setReferenceRole(current, "teaching_team")
      const promoted = await setReferenceRole(target, "pjmk")
      setPjmk(promoted)
      setTeam((previous) => [
        ...previous.filter(
          (entry) => entry.reference_id !== target.reference_id,
        ),
        demoted,
      ])
      setPjmkMoveTarget(null)
    } catch (cause) {
      setPjmkError(
        apiErrorMessage(cause, "Pemindahan PJMK gagal. Daftar dimuat ulang."),
      )
      setPjmkMoveTarget(null)
      setTeamReloadKey((key) => key + 1)
    } finally {
      setPjmkBusyId(null)
    }
  }

  const requestPromotePjmk = (reference: InstructorReferenceResponse) => {
    if (pjmk) {
      setPjmkMoveTarget(reference)
    } else {
      void handlePromotePjmk(reference)
    }
  }

  return (
    <>
      <ModalShell
        onClose={requestClose}
        labelledBy="pj-manage-modal-title"
        panelClassName="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-border bg-surface shadow-xl"
      >
        <div className="space-y-6 p-5 md:p-6">
          <header className="flex items-start justify-between gap-3 border-b border-border pb-4">
            <div className="min-w-0">
              <p className="font-mono text-xs font-bold uppercase tracking-wider text-teal-700">
                {item.course_code}
              </p>
              <h2
                id="pj-manage-modal-title"
                className="font-heading text-lg font-bold brand-gradient bg-clip-text text-transparent"
              >
                {item.course_name}
              </h2>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <StatusLabel variant="neutral">
                  {semesterLabel(item.semester)}
                </StatusLabel>
                <StatusLabel variant="neutral">{item.credits} SKS</StatusLabel>
              </div>
            </div>
            <button
              type="button"
              onClick={requestClose}
              aria-label="Tutup"
              className="inline-flex min-h-9 min-w-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted transition-colors hover:bg-accent hover:text-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </header>

          {isReadOnly && (
            <div
              role="status"
              className="flex items-start gap-2 rounded-xl border border-orange/30 bg-orange/10 px-4 py-3 text-xs text-navy"
            >
              <Lock className="mt-0.5 h-4 w-4 shrink-0 text-orange" />
              <p>
                {statusReason || "Mata kuliah ini dikelola program studi lain."}{" "}
                Perubahan kuota, status, dan tim pengajar hanya dapat dilakukan
                oleh PJ program studi pemilik mata kuliah.
              </p>
            </div>
          )}

          {unavailableReason && !isActive && (
            <div
              role="status"
              className="flex items-start gap-2 rounded-xl border border-orange/30 bg-orange/10 px-4 py-3 text-xs text-navy"
            >
              <Lock className="mt-0.5 h-4 w-4 shrink-0 text-orange" />
              <p>{unavailableReason}</p>
            </div>
          )}

          <section
            aria-labelledby="pj-manage-quota-title"
            aria-disabled={availabilityLocked}
            className={cn(
              "space-y-4",
              availabilityLocked && "pointer-events-none opacity-60",
            )}
          >
            <h3
              id="pj-manage-quota-title"
              className="font-heading text-sm font-bold brand-gradient bg-clip-text text-transparent"
            >
              Kuota Mahasiswa
            </h3>

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label
                  htmlFor="pj-manage-class-count"
                  className="mb-1 block text-xs font-semibold text-foreground"
                >
                  Jumlah kelas
                </label>
                <input
                  id="pj-manage-class-count"
                  type="number"
                  min={1}
                  max={3}
                  step={1}
                  inputMode="numeric"
                  value={classCount}
                  disabled={isReadOnly || isSaving || availabilityLocked}
                  aria-invalid={Boolean(fieldErrors.classCount)}
                  aria-describedby={
                    fieldErrors.classCount
                      ? "pj-manage-class-count-error"
                      : undefined
                  }
                  onChange={(event) => {
                    setClassCount(event.target.value)

                    setFieldErrors((previous) => ({
                      ...previous,

                      classCount: undefined,
                    }))
                  }}
                  className={cn(
                    numberInputClass,
                    fieldErrors.classCount && "border-orange",
                  )}
                />
                {fieldErrors.classCount && (
                  <p
                    id="pj-manage-class-count-error"
                    role="alert"
                    className="mt-1 text-[11px] text-orange"
                  >
                    {fieldErrors.classCount}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="pj-manage-capacity"
                  className="mb-1 block text-xs font-semibold text-foreground"
                >
                  Kapasitas per kelas
                </label>
                <input
                  id="pj-manage-capacity"
                  type="number"
                  min={1}
                  max={100}
                  step={1}
                  inputMode="numeric"
                  value={capacity}
                  disabled={isReadOnly || isSaving || availabilityLocked}
                  aria-invalid={Boolean(fieldErrors.capacity)}
                  aria-describedby={
                    fieldErrors.capacity
                      ? "pj-manage-capacity-error"
                      : undefined
                  }
                  onChange={(event) => {
                    setCapacity(event.target.value)

                    setFieldErrors((previous) => ({
                      ...previous,

                      capacity: undefined,
                    }))
                  }}
                  className={cn(
                    numberInputClass,
                    fieldErrors.capacity && "border-orange",
                  )}
                />
                {fieldErrors.capacity && (
                  <p
                    id="pj-manage-capacity-error"
                    role="alert"
                    className="mt-1 text-[11px] text-orange"
                  >
                    {fieldErrors.capacity}
                  </p>
                )}
              </div>

              <div>
                <span className="mb-1 block text-xs font-semibold text-foreground">
                  Total kuota
                </span>
                <div
                  aria-live="polite"
                  className="flex h-11 w-full items-center rounded-xl border border-border bg-background px-3 font-mono text-sm font-semibold text-navy"
                >
                  {totalQuota ?? "—"}
                </div>
              </div>
            </div>
          </section>

          {!hideTeamManagement && (
            <section
              aria-labelledby="pj-manage-team-title"
              aria-disabled={availabilityLocked}
              className={cn(
                "space-y-4",
                availabilityLocked && "pointer-events-none opacity-60",
              )}
            >
              <div className="flex items-start justify-between gap-3">
                <h3
                  id="pj-manage-team-title"
                  className="font-heading text-sm font-bold brand-gradient bg-clip-text text-transparent"
                >
                  Tim Pengajar
                </h3>
                <StatusLabel variant="neutral">
                  {team.length} pengajar
                </StatusLabel>
              </div>

              {pjmkError && (
                <p
                  role="alert"
                  className="rounded-xl border border-orange/30 bg-orange/10 px-4 py-3 text-xs text-orange"
                >
                  {pjmkError}
                </p>
              )}

              {pjmk && (
                <div className="rounded-xl border border-teal-500/40 bg-teal-100 px-4 py-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <p
                      className="min-w-0 truncate text-sm font-semibold text-foreground"
                      title={pjmkName ?? undefined}
                    >
                      {pjmkName}
                    </p>
                    <StatusLabel variant="teal">PJMK</StatusLabel>
                  </div>
                  <label className="mt-2 flex w-fit cursor-pointer items-center gap-2 text-xs font-semibold text-foreground">
                    <input
                      type="checkbox"
                      checked
                      disabled={isReadOnly || Boolean(pjmkBusyId)}
                      onChange={() => void handleDemotePjmk()}
                      className="h-4 w-4 accent-teal-700"
                    />
                    PJMK
                  </label>
                  <p className="mt-1 text-[11px] text-muted">
                    PJMK sudah mengajar MK ini dan tidak termasuk dalam daftar
                    tim pengajar.
                  </p>
                </div>
              )}

              {teamLoading && (
                <div className="flex items-center gap-2 rounded-xl border border-border bg-background px-4 py-6 text-xs text-muted">
                  <Loader2 aria-hidden className="h-4 w-4 animate-spin" />
                  Memuat tim pengajar...
                </div>
              )}

              {!teamLoading && teamError && (
                <div
                  role="alert"
                  className="flex flex-col gap-3 rounded-xl border border-orange/30 bg-orange/10 px-4 py-3 text-xs text-navy sm:flex-row sm:items-center sm:justify-between"
                >
                  <span className="flex items-center gap-2">
                    <AlertCircle className="h-4 w-4 shrink-0 text-orange" />
                    {teamError}
                  </span>
                  <button
                    type="button"
                    onClick={() => setTeamReloadKey((key) => key + 1)}
                    className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg border border-orange/40 px-3 text-[11px] font-semibold text-orange transition-colors hover:bg-orange/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2 cursor-pointer"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Coba lagi
                  </button>
                </div>
              )}

              {!teamLoading && !teamError && (
                <>
                  {team.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-border bg-background px-4 py-6 text-center text-xs text-muted">
                      Belum ada pengajar pada tim MK ini.
                    </p>
                  ) : (
                    <ul className="divide-y divide-border/60 rounded-xl border border-border bg-background">
                      {team.map((reference) => {
                        const isDeleting = deletingId === reference.reference_id

                        const error = deleteError[reference.reference_id]

                        return (
                          <li
                            key={reference.reference_id}
                            className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                          >
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-medium text-foreground">
                                {reference.instructor_name}
                              </p>
                              {error && (
                                <p
                                  role="alert"
                                  className="mt-1 text-[11px] text-orange"
                                >
                                  {error}
                                </p>
                              )}
                            </div>
                            <label className="flex shrink-0 cursor-pointer items-center gap-2 text-xs font-semibold text-foreground">
                              <input
                                type="checkbox"
                                checked={false}
                                disabled={isReadOnly || Boolean(pjmkBusyId)}
                                onChange={(event) => {
                                  if (event.target.checked)
                                    requestPromotePjmk(reference)
                                }}
                                className="h-4 w-4 accent-teal-700"
                              />
                              PJMK
                            </label>
                            <button
                              type="button"
                              disabled={isReadOnly || isDeleting}
                              aria-disabled={isReadOnly || isDeleting}
                              aria-label={`Hapus ${reference.instructor_name}`}
                              title="Hapus pengajar"
                              onClick={() =>
                                void handleRemoveInstructor(reference)
                              }
                              className="inline-flex min-h-9 min-w-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted transition-colors hover:bg-danger/10 hover:text-danger focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
                            >
                              {isDeleting ? (
                                <Loader2
                                  aria-hidden
                                  className="h-3.5 w-3.5 animate-spin"
                                />
                              ) : (
                                <Trash2 aria-hidden className="h-3.5 w-3.5" />
                              )}
                            </button>
                          </li>
                        )
                      })}
                    </ul>
                  )}

                  {!isReadOnly && (
                    <form
                      onSubmit={handleAddInstructor}
                      className="space-y-3 rounded-xl border border-border bg-background px-4 py-3"
                    >
                      <div>
                        <label
                          htmlFor="pj-manage-instructor-name"
                          className="mb-1 block text-sm font-medium text-foreground"
                        >
                          Nama Pengajar
                        </label>
                        <input
                          id="pj-manage-instructor-name"
                          type="text"
                          value={instructorName}
                          disabled={isAdding}
                          placeholder="Nama lengkap pengajar"
                          onChange={(event) => {
                            setInstructorName(event.target.value)
                            setAddError(null)
                          }}
                          className={inputClass}
                        />
                      </div>
                      {addError && (
                        <p role="alert" className="text-xs text-orange">
                          {addError}
                        </p>
                      )}
                      <button
                        type="submit"
                        disabled={isAdding}
                        aria-disabled={isAdding}
                        className="inline-flex min-h-9 w-full items-center justify-center gap-1.5 rounded-full border border-border bg-surface px-4 text-xs font-semibold text-navy transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
                      >
                        {isAdding ? (
                          <Loader2
                            aria-hidden
                            className="h-3.5 w-3.5 animate-spin"
                          />
                        ) : (
                          <Plus aria-hidden className="h-3.5 w-3.5" />
                        )}
                        {isAdding ? "Menambahkan..." : "Tambah pengajar"}
                      </button>
                    </form>
                  )}
                </>
              )}
            </section>
          )}
          <section
            aria-labelledby="pj-manage-status-title"
            className="space-y-4"
          >
            <div>
              <h3
                id="pj-manage-status-title"
                className="font-heading text-sm font-bold brand-gradient bg-clip-text text-transparent"
              >
                Status Ketersediaan MK
              </h3>
              {statusLocked && (
                <p className="mt-1 text-xs text-muted">
                  {statusReason ||
                    "Status tidak dapat diubah pada periode ini."}
                </p>
              )}
            </div>
            <div className="space-y-3 rounded-xl border border-border bg-background px-4 py-3">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-xs font-semibold text-foreground">
                    Ketersediaan MK
                  </p>
                  <p className="text-[11px] text-muted">
                    {isActive
                      ? "Mata kuliah dibuka pada periode ini."
                      : "Mata kuliah tidak dibuka pada periode ini."}
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={isActive}
                  aria-label="Ketersediaan mata kuliah"
                  disabled={isReadOnly || statusLocked || isSaving}
                  onClick={() => {
                    setIsActive((previous) => !previous)
                    setSaveError(null)
                  }}
                  className={cn(
                    "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2",
                    isActive
                      ? "border-teal-500/40 bg-teal-500"
                      : "border-border bg-secondary",
                    (isReadOnly || statusLocked || isSaving) &&
                      "cursor-not-allowed opacity-60",
                    !isReadOnly && !statusLocked && "cursor-pointer",
                  )}
                >
                  <span
                    aria-hidden
                    className={cn(
                      "inline-block h-5 w-5 transform rounded-full bg-surface shadow transition-transform",
                      isActive ? "translate-x-5" : "translate-x-0.5",
                    )}
                  />
                </button>
              </div>
              <div>
                <label
                  htmlFor="pj-manage-reason"
                  className="mb-1 block text-xs font-semibold text-foreground"
                >
                  Alasan perubahan status{" "}
                  <span className="font-normal text-muted">(opsional)</span>
                </label>
                <input
                  id="pj-manage-reason"
                  type="text"
                  value={reason}
                  disabled={isReadOnly || isSaving}
                  placeholder="Tuliskan alasan jika perlu"
                  onChange={(event) => setReason(event.target.value)}
                  className={inputClass}
                />
              </div>
            </div>
            {saveError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-orange/30 bg-orange/10 px-4 py-3 text-xs text-orange"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                {saveError}
              </div>
            )}
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={requestClose}
                className="inline-flex min-h-9 items-center justify-center rounded-full border border-border px-4 text-xs font-semibold text-navy transition-colors hover:bg-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2 cursor-pointer"
              >
                Tutup
              </button>
              <button
                type="button"
                onClick={() => void handleSave()}
                disabled={isReadOnly || isSaving || !hasChanges}
                aria-disabled={isReadOnly || isSaving || !hasChanges}
                className="inline-flex min-h-9 items-center justify-center gap-2 rounded-full brand-gradient px-4 text-xs font-semibold text-white transition hover:brightness-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
              >
                {isSaving && (
                  <Loader2 aria-hidden className="h-3.5 w-3.5 animate-spin" />
                )}
                {isSaving ? "Menyimpan..." : "Simpan"}
              </button>
            </div>
          </section>
        </div>
      </ModalShell>
      {discardDialog}
      {pjmkMoveTarget && pjmk && (
        <ConfirmDialog
          title="Pindahkan PJMK?"
          body={
            <p className="text-sm text-muted">
              PJMK akan dipindahkan ke {pjmkMoveTarget.instructor_name}. PJMK
              sebelumnya kembali menjadi anggota tim pengajar.
            </p>
          }
          confirmLabel="Pindahkan PJMK"
          busy={Boolean(pjmkBusyId)}
          errorMessage={pjmkError}
          onCancel={() => setPjmkMoveTarget(null)}
          onConfirm={() => void confirmPjmkMove()}
        />
      )}
    </>
  )
}
