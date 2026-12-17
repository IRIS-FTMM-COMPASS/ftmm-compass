import { useState, useEffect, useMemo, useRef } from "react"
import { Course } from "@/shared/domain/models"
import { MAX_SKS_PER_SEMESTER, SEMESTERS } from "@/shared/domain/academics"
import { courseReligion } from "@/shared/domain/course"
import {
  PlacedCourse,
  SemesterState,
  DegreePlannerProps,
  canDrop,
  courseKey,
} from "@/features/degree-planner/types"
import PlannerHeader from "@/features/degree-planner/components/PlannerHeader"
import SemesterSwitcher from "@/features/degree-planner/components/SemesterSwitcher"
import {
  SemesterColumn,
  ElectiveCourseBank,
} from "@/features/degree-planner/components/SemesterColumn"
import CoursePickerModal from "@/features/degree-planner/components/CoursePickerModal"
import ConfirmDialog from "@/shared/ui/ConfirmDialog"
import CourseInspectModal from "@/features/degree-planner/components/CourseInspectModal"
import { usePlanner } from "@/features/degree-planner/state/planner"
import { useSession } from "@/features/auth/session"
import { useDashboardData } from "@/features/dashboard/hooks/useDashboardData"
import { apiErrorMessage } from "@/shared/api/client"
import {
  planValidationService,
  type PlanValidationResult,
} from "@/features/degree-planner/services/planValidationService"

export type { PlacedCourse } from "@/features/degree-planner/types"

const PICKER_REOPEN_KEY = "ftmm_degree_picker_reopen_sem"

export default function DegreePlanner({ onNavigate }: DegreePlannerProps) {
  const planner = usePlanner()

  const { user } = useSession()

  const { dashboardData } = useDashboardData(user)

  const maxSks =
    dashboardData?.stats.type === "student"
      ? dashboardData.stats.maks_sks_per_semester
      : MAX_SKS_PER_SEMESTER

  const {
    drafts,

    courses: catalog,

    activeDraftId,

    plan,

    setPlan,

    switchDraft,

    createDraft,

    renameDraft,

    duplicateCurrentDraft,

    deleteDraft,

    resetCurrentDraft,

    isSaving,

    lastSaved,

    saveError,

    retrySave,

    pendingCourses,

    removePendingCourse,

    appliedSummary,

    resetPlan,

    completedBySemester,

    completedByKey,

    markPassed,

    unmarkPassed,

    isMutating: isMutatingRecord,

    error: recordError,
  } = planner

  const [pendingDeleteDraftId, setPendingDeleteDraftId] = useState<
    string | null
  >(null)

  const [pendingResetDraft, setPendingResetDraft] = useState(false)

  const [activeRoadmapSem, setActiveRoadmapSem] = useState<number>(() =>
    Math.min(8, Math.max(1, user?.student_profile?.current_semester ?? 1)),
  )

  const [pickerSem, setPickerSem] = useState<number | null>(null)

  useEffect(() => {
    try {
      const raw = window.sessionStorage.getItem(PICKER_REOPEN_KEY)
      if (!raw) return
      window.sessionStorage.removeItem(PICKER_REOPEN_KEY)
      const sem = Number(raw)
      if (sem >= 1 && sem <= 8) setPickerSem(sem)
    } catch {
      // sessionStorage tidak tersedia: tetap di halaman tanpa modal.
    }
  }, [])

  const [pickerSearch, setPickerSearch] = useState("")

  const [pickerType, setPickerType] = useState<"all" | "Pilihan" | "Wajib">(
    "all",
  )

  const [inspectCourse, setInspectCourse] = useState<{
    course: PlacedCourse

    sem: number
  } | null>(null)

  const [planValidation, setPlanValidation] =
    useState<PlanValidationResult | null>(null)

  const [planValidationPending, setPlanValidationPending] = useState(false)

  const [planValidationError, setPlanValidationError] = useState<string | null>(
    null,
  )

  const planValidationController = useRef<AbortController | null>(null)

  const activeReligion = useMemo(() => {
    const completed = Object.values(completedBySemester).flat()

    for (const courses of [...Object.values(plan), completed]) {
      for (const c of courses) {
        const rel = courseReligion(c)

        if (rel && rel !== "Umum") return rel
      }
    }

    return null
  }, [completedBySemester, plan])

  const placedMap = useMemo(() => {
    const map = new Map<string, number>()

    Object.entries(plan).forEach(([semStr, list]) => {
      list.forEach((c) => map.set(courseKey(c), Number(semStr)))
    })

    Object.entries(completedBySemester).forEach(([semStr, list]) => {
      list.forEach((c) => map.set(courseKey(c), Number(semStr)))
    })

    return map
  }, [completedBySemester, plan])

  const completedKeys = useMemo(
    () => new Set(completedByKey.keys()),

    [completedByKey],
  )

  const displayPlan = useMemo(() => {
    const merged: Record<number, PlacedCourse[]> = {}

    const semesters = new Set([
      ...Object.keys(plan),

      ...Object.keys(completedBySemester),
    ])

    for (const key of semesters) {
      const semester = Number(key)

      merged[semester] = [
        ...(completedBySemester[semester] ?? []),

        ...(plan[semester] ?? []),
      ]
    }

    return merged
  }, [completedBySemester, plan])

  useEffect(() => {
    if (completedKeys.size === 0) return

    const hasDuplicate = Object.values(plan).some((list) =>
      list.some((course) => completedKeys.has(courseKey(course))),
    )

    if (!hasDuplicate) return

    setPlan((prev) => {
      const next: Record<number, PlacedCourse[]> = {}

      for (const [semester, list] of Object.entries(prev)) {
        next[Number(semester)] = list.filter(
          (course) => !completedKeys.has(courseKey(course)),
        )
      }

      return next
    })
  }, [completedKeys, plan, setPlan])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPickerSem(null)
    }

    window.addEventListener("keydown", onKeyDown)

    return () => window.removeEventListener("keydown", onKeyDown)
  }, [])

  const handleOpenCourseFromPicker = (course: Course) => {
    if (pickerSem !== null) {
      try {
        window.sessionStorage.setItem(PICKER_REOPEN_KEY, String(pickerSem))
      } catch {
        // sessionStorage tidak tersedia: kembali tanpa membuka ulang modal.
      }
    }
    onNavigate?.("course-finder", { course, returnTo: "degree-planner" })
  }

  const handleAddCourseFromModal = (course: Course) => {
    if (pickerSem === null) return

    const key = courseKey(course)

    if (placedMap.has(key)) return

    const newCourse: PlacedCourse = {
      ...course,

      semester: pickerSem,

      status: "planned",
    }

    setPlan((prev) => ({
      ...prev,

      [pickerSem]: [...(prev[pickerSem] || []), newCourse],
    }))

    removePendingCourse(course.id)
  }

  const catalogSemesterByKey = useMemo(
    () =>
      new Map(catalog.map((course) => [courseKey(course), course.semester])),
    [catalog],
  )

  const earliestSemesterFor = (course: PlacedCourse): number =>
    catalogSemesterByKey.get(courseKey(course)) ?? course.semester

  const [dragging, setDragging] = useState<{
    course: PlacedCourse

    fromSem: number | "bank"

    fromIndex?: number
  } | null>(null)

  const [hoverSem, setHoverSem] = useState<number | null>(null)

  const [dropTarget, setDropTarget] = useState<{
    sem: number

    index: number
  } | null>(null)

  useEffect(() => {
    const wajibCourses = pendingCourses.filter((c) => c.type === "Wajib")

    if (wajibCourses.length === 0) return

    setPlan((prev) => {
      const next = { ...prev }

      wajibCourses.forEach((course) => {
        const sem = course.semester

        if (!next[sem]) next[sem] = []

        if (!next[sem].find((c) => courseKey(c) === courseKey(course))) {
          next[sem] = [...next[sem], { ...course, status: "planned" }]
        }
      })

      return next
    })

    wajibCourses.forEach((course) => removePendingCourse(course.id))
  }, [pendingCourses, removePendingCourse, setPlan])

  const semState = (sem: number): SemesterState => {
    if (!dragging) return "idle"

    const valid = canDrop(
      dragging.course,
      sem,
      dragging.fromSem,
      earliestSemesterFor(dragging.course),
    )

    const hovering = hoverSem === sem

    if (!valid) return hovering ? "invalid-hover" : "invalid"

    return hovering ? "valid-hover" : "idle"
  }

  const handleDragStart = (
    e: React.DragEvent,

    course: PlacedCourse,

    from: number | "bank",

    fromIndex?: number,
  ) => {
    setDragging({ course, fromSem: from, fromIndex })

    e.dataTransfer.effectAllowed = "move"

    try {
      e.dataTransfer.setData("text/plain", course.id)
    } catch {}
  }

  const handleCardDragOver = (e: React.DragEvent, sem: number, idx: number) => {
    if (!dragging) return

    if (
      !canDrop(
        dragging.course,
        sem,
        dragging.fromSem,
        earliestSemesterFor(dragging.course),
      )
    )
      return

    e.preventDefault()

    e.stopPropagation()

    e.dataTransfer.dropEffect = "move"

    const rect = e.currentTarget.getBoundingClientRect()

    const insertAfter = e.clientY > rect.top + rect.height / 2

    setHoverSem(sem)

    setDropTarget({ sem, index: insertAfter ? idx + 1 : idx })
  }

  const handleCardDrop = (e: React.DragEvent, sem: number, idx: number) => {
    e.preventDefault()

    e.stopPropagation()

    const rect = e.currentTarget.getBoundingClientRect()

    const insertAfter = e.clientY > rect.top + rect.height / 2

    const targetIdx = insertAfter ? idx + 1 : idx

    handleDrop(e, sem, targetIdx)
  }

  const handleDragOver = (e: React.DragEvent, sem: number) => {
    if (!dragging) return

    if (
      canDrop(
        dragging.course,
        sem,
        dragging.fromSem,
        earliestSemesterFor(dragging.course),
      )
    ) {
      e.preventDefault()

      e.dataTransfer.dropEffect = "move"
    }

    setHoverSem(sem)
  }

  const handleDragLeave = (e: React.DragEvent) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node)) {
      setHoverSem(null)

      setDropTarget(null)
    }
  }

  const handleDrop = (
    e: React.DragEvent,

    sem: number,

    explicitTargetIndex?: number,
  ) => {
    e.preventDefault()

    if (
      !dragging ||
      !canDrop(
        dragging.course,
        sem,
        dragging.fromSem,
        earliestSemesterFor(dragging.course),
      )
    )
      return

    const { course, fromSem, fromIndex } = dragging

    const targetIdx =
      explicitTargetIndex !== undefined
        ? explicitTargetIndex
        : dropTarget?.sem === sem
          ? dropTarget.index
          : plan[sem]?.length || 0

    if (fromSem === sem) {
      setPlan((prev) => {
        const currentList = [...(prev[sem] || [])]

        const fromIdx =
          fromIndex !== undefined
            ? fromIndex
            : currentList.findIndex((c) => c.id === course.id)

        if (fromIdx === -1) return prev

        const [removed] = currentList.splice(fromIdx, 1)

        let insertAt =
          explicitTargetIndex !== undefined
            ? explicitTargetIndex
            : dropTarget?.sem === sem
              ? dropTarget.index
              : currentList.length

        if (insertAt > fromIdx) {
          insertAt -= 1
        }

        insertAt = Math.max(0, Math.min(insertAt, currentList.length))

        currentList.splice(insertAt, 0, removed)

        return { ...prev, [sem]: currentList }
      })
    } else if (fromSem === "bank") {
      removePendingCourse(course.id)

      setPlan((prev) => {
        const currentList = [...(prev[sem] || [])]

        const insertAt = Math.max(0, Math.min(targetIdx, currentList.length))

        currentList.splice(insertAt, 0, {
          ...course,

          semester: sem,

          status: course.status || "planned",
        })

        return { ...prev, [sem]: currentList }
      })
    } else {
      setPlan((prev) => {
        const sourceList = (prev[fromSem] || []).filter(
          (c) => c.id !== course.id,
        )

        const targetList = [...(prev[sem] || [])]

        const insertAt = Math.max(0, Math.min(targetIdx, targetList.length))

        targetList.splice(insertAt, 0, {
          ...course,

          semester: sem,

          status: course.status || "planned",
        })

        return {
          ...prev,

          [fromSem]: sourceList,

          [sem]: targetList,
        }
      })
    }

    setDragging(null)

    setHoverSem(null)

    setDropTarget(null)
  }

  const handleDragEnd = () => {
    setDragging(null)

    setHoverSem(null)

    setDropTarget(null)
  }

  const deleteCourse = (courseId: string, sem: number) => {
    setPlan((prev) => ({
      ...prev,

      [sem]: (prev[sem] || []).filter((c) => c.id !== courseId),
    }))
  }

  useEffect(() => () => planValidationController.current?.abort(), [])

  const handleValidatePlan = async () => {
    planValidationController.current?.abort()

    const controller = new AbortController()

    planValidationController.current = controller

    setPlanValidationPending(true)

    setPlanValidation(null)

    setPlanValidationError(null)

    try {
      const result = await planValidationService.validate(
        {
          program_studi:
            user?.student_profile?.study_program ?? "Teknologi Sains Data",

          semester_saat_ini: user?.student_profile?.current_semester ?? 1,

          riwayat_matkul_lulus: [...completedKeys],

          maks_sks_per_semester: 24,

          plan,
        },

        controller.signal,
      )

      if (!controller.signal.aborted) setPlanValidation(result)
    } catch (error) {
      if (controller.signal.aborted) return

      setPlanValidationError(
        apiErrorMessage(error, "Validasi rencana gagal dijalankan."),
      )
    } finally {
      if (!controller.signal.aborted) setPlanValidationPending(false)
    }
  }

  const renderSemesterColumn = (sem: number) => (
    <SemesterColumn
      key={sem}
      sem={sem}
      courses={plan[sem] || []}
      completedCourses={completedBySemester[sem] || []}
      maxSks={maxSks}
      state={semState(sem)}
      dragging={dragging}
      draggingMinSemester={
        dragging ? earliestSemesterFor(dragging.course) : undefined
      }
      dropTarget={dropTarget}
      onDragOverColumn={handleDragOver}
      onDropColumn={handleDrop}
      onDragLeaveColumn={handleDragLeave}
      onCardDragStart={handleDragStart}
      onCardDragOver={handleCardDragOver}
      onCardDrop={handleCardDrop}
      onDragEnd={handleDragEnd}
      onDeleteCourse={deleteCourse}
      onOpenManualPicker={(s) => {
        setPickerSem(s)

        setPickerSearch("")
      }}
      onSelectCourse={(c) => setInspectCourse({ course: c, sem })}
    />
  )

  return (
    <div className="flex flex-col animate-in fade-in duration-500">
      <PlannerHeader
        appliedSummary={appliedSummary}
        onResetPlan={resetPlan}
        dragging={dragging}
        currentUser={user}
        drafts={drafts}
        activeDraftId={activeDraftId}
        onSwitchDraft={switchDraft}
        onCreateDraft={(name) => void createDraft(name)}
        onRenameDraft={(name) => void renameDraft(name)}
        onDuplicateDraft={duplicateCurrentDraft}
        onDeleteDraft={setPendingDeleteDraftId}
        onResetDraft={() => setPendingResetDraft(true)}
        isSaving={isSaving}
        lastSaved={lastSaved}
        saveError={saveError}
        onRetrySave={retrySave}
      />

      {recordError && (
        <div className="mb-3 rounded-xl border border-orange/40 bg-orange/10 px-3.5 py-2.5 text-xs font-medium text-orange">
          {recordError}
        </div>
      )}

      <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center">
        <button
          type="button"
          onClick={() => void handleValidatePlan()}
          disabled={planValidationPending}
          className="min-h-9 px-4 rounded-full brand-gradient text-white text-xs font-semibold cursor-pointer hover:brightness-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2 disabled:opacity-60"
        >
          {planValidationPending
            ? "Memvalidasi rencana..."
            : "Validasi Rencana Studi"}
        </button>
        <div aria-live="polite" className="text-xs text-navy">
          {planValidation && (
            <p className="font-semibold">
              Hasil validasi gateway:{" "}
              {planValidation.isValid
                ? `rencana valid, ${planValidation.totalCredits} SKS terencana`
                : "rencana belum valid"}
            </p>
          )}
          {planValidation?.errors.map((message, index) => (
            <p key={`${message}-${index}`} className="mt-0.5 text-danger">
              {message}
            </p>
          ))}
          {planValidation?.warnings.map((message, index) => (
            <p key={`${message}-${index}`} className="mt-0.5 text-foreground">
              {message}
            </p>
          ))}
          {planValidationError && (
            <p role="alert" className="mt-0.5 font-semibold text-danger">
              {planValidationError}
            </p>
          )}
        </div>
      </div>

      <SemesterSwitcher
        id="roadmap-semester"
        value={activeRoadmapSem}
        counts={Object.fromEntries(
          SEMESTERS.map((sem) => [sem, (plan[sem] || []).length]),
        )}
        onChange={setActiveRoadmapSem}
      />

      <div className="hidden md:block overflow-x-auto pb-1">
        <div className="flex gap-4 min-w-max">
          {SEMESTERS.map((sem) => renderSemesterColumn(sem))}
        </div>
      </div>

      <div className="md:hidden pb-2">
        {renderSemesterColumn(activeRoadmapSem)}
      </div>

      <ElectiveCourseBank
        pendingCourses={pendingCourses}
        onDragStartBank={(e, course) => handleDragStart(e, course, "bank")}
        onDragEnd={handleDragEnd}
        onSelectCourse={(c) =>
          setInspectCourse({ course: c, sem: c.semester || 5 })
        }
      />

      <CoursePickerModal
        pickerSem={pickerSem}
        pickerSearch={pickerSearch}
        setPickerSearch={setPickerSearch}
        pickerType={pickerType}
        setPickerType={setPickerType}
        catalog={catalog}
        placedMap={placedMap}
        completedKeys={completedKeys}
        onClose={() => setPickerSem(null)}
        onAddCourse={handleAddCourseFromModal}
        onOpenCourse={handleOpenCourseFromPicker}
        currentSemesterCourses={
          pickerSem !== null
            ? [
                ...(completedBySemester[pickerSem] || []),
                ...(plan[pickerSem] || []),
              ]
            : []
        }
        maxSks={maxSks}
        activeReligion={activeReligion}
      />

      <CourseInspectModal
        course={inspectCourse ? inspectCourse.course : null}
        currentSem={inspectCourse ? inspectCourse.sem : 1}
        allPlan={displayPlan}
        onClose={() => setInspectCourse(null)}
        onMarkPassed={async (course, grade) => {
          const result = await markPassed(course.code || course.id, grade)

          if (result.ok) setInspectCourse(null)

          return result
        }}
        onUnmarkPassed={async (recordId) => {
          const snapshot = inspectCourse
          const ok = await unmarkPassed(recordId)

          if (ok) {
            if (snapshot) {
              const restored: PlacedCourse = {
                ...snapshot.course,
                id: snapshot.course.code || snapshot.course.id,
                semester: snapshot.sem,
                status: "planned",
              }
              setPlan((prev) => {
                const list = prev[snapshot.sem] ?? []
                if (list.some((c) => courseKey(c) === courseKey(restored))) {
                  return prev
                }
                return { ...prev, [snapshot.sem]: [...list, restored] }
              })
            }
            setInspectCourse(null)
          }

          return ok
        }}
        isMutatingRecord={isMutatingRecord}
        completedGrade={
          inspectCourse
            ? (completedByKey.get(courseKey(inspectCourse.course))
                ?.final_grade ?? null)
            : null
        }
        onOpenInCourseFinder={(c) => {
          onNavigate?.("course-finder", { course: c })
        }}
      />

      {pendingResetDraft && (
        <ConfirmDialog
          labelledBy="reset-draft-title"
          title="Reset skenario rencana?"
          body={
            <p className="text-sm leading-relaxed text-muted">
              Mata kuliah pada skenario aktif akan dikembalikan ke susunan awal
              sesuai kurikulum. Perubahan yang belum tersimpan akan hilang.
            </p>
          }
          confirmLabel="Reset skenario"
          tone="danger"
          onConfirm={async () => {
            await resetCurrentDraft()

            setPendingResetDraft(false)
          }}
          onCancel={() => setPendingResetDraft(false)}
        />
      )}

      {pendingDeleteDraftId && (
        <ConfirmDialog
          labelledBy="delete-draft-title"
          title="Hapus skenario rencana?"
          body={
            <p className="text-sm text-muted leading-relaxed">
              Skenario yang dihapus tidak dapat dipulihkan. Mata kuliah pada
              skenario lain tidak berubah.
            </p>
          }
          confirmLabel="Hapus skenario"
          tone="danger"
          onConfirm={async () => {
            await deleteDraft(pendingDeleteDraftId)

            setPendingDeleteDraftId(null)
          }}
          onCancel={() => setPendingDeleteDraftId(null)}
        />
      )}
    </div>
  )
}
