import { useState, useEffect, useMemo, useRef, useCallback } from "react"
import { Download, Plus } from "lucide-react"
import { Course } from "@/shared/domain/models"
import {
  MAX_PLAN_SEMESTER,
  MAX_SKS_PER_SEMESTER,
  SEMESTERS,
} from "@/shared/domain/academics"
import { courseReligion } from "@/shared/domain/course"
import { minGraduationSksForProdi } from "@/shared/domain/prodi"
import {
  PlacedCourse,
  SemesterState,
  DegreePlannerProps,
  canDrop,
  courseKey,
  dropWarningMessage,
  markPassedBlockReason,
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
import StatusLabel from "@/shared/ui/StatusLabel"
import { usePlanner } from "@/features/degree-planner/state/planner"
import { useSession } from "@/features/auth/session"
import { useDashboardData } from "@/features/dashboard/hooks/useDashboardData"
import Toast, { useToast } from "@/shared/ui/Toast"
import { exportStudyPlanPdf } from "@/features/degree-planner/utils/exportStudyPlanPdf"

export type { PlacedCourse } from "@/features/degree-planner/types"

const PICKER_REOPEN_KEY = "ftmm_degree_picker_reopen_sem"
const INSPECT_REOPEN_KEY = "ftmm_degree_inspect_reopen"

export default function DegreePlanner({ onNavigate }: DegreePlannerProps) {
  const planner = usePlanner()

  const { user } = useSession()

  const { dashboardData } = useDashboardData(user)

  const maxSks =
    dashboardData?.stats.type === "student"
      ? dashboardData.stats.maks_sks_per_semester
      : MAX_SKS_PER_SEMESTER

  const minGraduationSks = useMemo(
    () =>
      minGraduationSksForProdi(
        user?.student_profile?.program_code ||
          user?.student_profile?.study_program ||
          dashboardData?.study_program,
      ),
    [
      dashboardData?.study_program,
      user?.student_profile?.program_code,
      user?.student_profile?.study_program,
    ],
  )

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

  const [isExportingPlan, setIsExportingPlan] = useState(false)

  const { toast, showToast, dismissToast } = useToast()

  const [activeRoadmapSem, setActiveRoadmapSem] = useState<number>(() =>
    Math.min(
      MAX_PLAN_SEMESTER,
      Math.max(1, user?.student_profile?.current_semester ?? 1),
    ),
  )

  const [semesterLimit, setSemesterLimit] = useState<number>(
    SEMESTERS[SEMESTERS.length - 1],
  )

  const [dragWarning, setDragWarning] = useState<string | null>(null)

  const dragHintRef = useRef<HTMLDivElement | null>(null)

  const dragHintPos = useRef({ x: 0, y: 0 })

  const [pickerSem, setPickerSem] = useState<number | null>(null)

  useEffect(() => {
    try {
      const raw = window.sessionStorage.getItem(PICKER_REOPEN_KEY)
      if (!raw) return
      window.sessionStorage.removeItem(PICKER_REOPEN_KEY)
      const sem = Number(raw)
      if (sem >= 1 && sem <= MAX_PLAN_SEMESTER) setPickerSem(sem)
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

  useEffect(() => {
    try {
      const raw = window.sessionStorage.getItem(INSPECT_REOPEN_KEY)
      if (!raw) return
      window.sessionStorage.removeItem(INSPECT_REOPEN_KEY)
      const parsed = JSON.parse(raw) as {
        course?: PlacedCourse
        sem?: number
      } | null
      if (
        parsed?.course &&
        typeof parsed.course.name === "string" &&
        typeof parsed.sem === "number" &&
        parsed.sem >= 1 &&
        parsed.sem <= MAX_PLAN_SEMESTER
      ) {
        setInspectCourse({ course: parsed.course, sem: parsed.sem })
      }
    } catch {
      // sessionStorage atau payload rusak: kembali tanpa membuka modal detail.
    }
  }, [])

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

  const currentStudentSemester =
    user?.role === "student"
      ? Math.max(1, user?.student_profile?.current_semester ?? 1)
      : null

  const visibleSemesters = useMemo(() => {
    const planMax = Object.keys(plan).reduce(
      (max, key) => Math.max(max, Number(key) || 0),
      0,
    )
    const requested = Math.max(
      SEMESTERS[SEMESTERS.length - 1],
      semesterLimit,
      planMax,
      user?.student_profile?.current_semester ?? 1,
    )
    const count = Math.min(MAX_PLAN_SEMESTER, Math.max(1, requested))
    return Array.from({ length: count }, (_, index) => index + 1)
  }, [plan, semesterLimit, user?.student_profile?.current_semester])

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

  const inspectPassBlockedReason = useMemo(() => {
    if (!inspectCourse) return null
    return markPassedBlockReason(
      inspectCourse.sem,
      currentStudentSemester,
      displayPlan,
      completedKeys,
    )
  }, [inspectCourse, currentStudentSemester, displayPlan, completedKeys])

  const totalPlannedSks = useMemo(
    () =>
      Object.values(displayPlan)
        .flat()
        .reduce((sum, course) => sum + course.credits, 0),
    [displayPlan],
  )

  const totalPassedSks = useMemo(
    () =>
      Object.values(completedBySemester)
        .flat()
        .reduce((sum, course) => sum + course.credits, 0),
    [completedBySemester],
  )

  const catalogByKey = useMemo(
    () => new Map(catalog.map((course) => [courseKey(course), course])),
    [catalog],
  )

  const planHasWarning = useMemo(
    () =>
      Object.values(displayPlan).some(
        (courses) =>
          courses.reduce((sum, course) => sum + course.credits, 0) > maxSks,
      ),
    [displayPlan, maxSks],
  )

  const withCatalogCourse = useCallback(
    (course: PlacedCourse): PlacedCourse => {
      const reference = catalogByKey.get(courseKey(course))
      if (!reference?.prerequisites?.length) return course
      return { ...course, prerequisites: reference.prerequisites }
    },
    [catalogByKey],
  )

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

  const applyDragHintPosition = useCallback(() => {
    const node = dragHintRef.current
    if (!node) return
    const { x, y } = dragHintPos.current
    const width = node.offsetWidth || 300
    const height = node.offsetHeight || 80
    const left = Math.max(8, Math.min(x + 16, window.innerWidth - width - 8))
    const top = Math.max(8, Math.min(y + 16, window.innerHeight - height - 8))
    node.style.transform = `translate3d(${left}px, ${top}px, 0)`
  }, [])

  const setDragHintNode = useCallback(
    (node: HTMLDivElement | null) => {
      dragHintRef.current = node
      if (node) applyDragHintPosition()
    },
    [applyDragHintPosition],
  )

  const showDragWarning = useCallback(
    (message: string | null, x?: number, y?: number) => {
      if (x !== undefined && y !== undefined) {
        dragHintPos.current = { x, y }
      }
      setDragWarning(message)
      if (message) applyDragHintPosition()
    },
    [applyDragHintPosition],
  )

  useEffect(() => {
    if (dragWarning) applyDragHintPosition()
  }, [dragWarning, applyDragHintPosition])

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

    showDragWarning(null)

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

    const minSemester = earliestSemesterFor(dragging.course)

    if (canDrop(dragging.course, sem, dragging.fromSem, minSemester)) {
      e.preventDefault()

      e.dataTransfer.dropEffect = "move"

      showDragWarning(null)
    } else {
      showDragWarning(
        dropWarningMessage(dragging.course, sem, minSemester, dragging.fromSem),
        e.clientX,
        e.clientY,
      )
    }

    setHoverSem(sem)
  }

  const handleDragLeave = (e: React.DragEvent) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node)) {
      setHoverSem(null)

      setDropTarget(null)

      showDragWarning(null)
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

    showDragWarning(null)
  }

  const deleteCourse = (targetKey: string, sem: number) => {
    setPlan((prev) => ({
      ...prev,

      [sem]: (prev[sem] || []).filter((c) => courseKey(c) !== targetKey),
    }))
  }

  const renderSemesterColumn = (sem: number) => (
    <SemesterColumn
      key={sem}
      sem={sem}
      courses={plan[sem] || []}
      completedCourses={completedBySemester[sem] || []}
      maxSks={maxSks}
      state={semState(sem)}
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
      onSelectCourse={(c) =>
        setInspectCourse({ course: withCatalogCourse(c), sem })
      }
    />
  )

  const handleDownloadStudyPlan = async () => {
    if (isExportingPlan) return
    setIsExportingPlan(true)
    try {
      const draftName =
        drafts.find((draft) => draft.id === activeDraftId)?.name ||
        "Rencana Studi"
      const semesters = visibleSemesters.map((semester) => {
        const entries = new Map<
          string,
          {
            code: string
            name: string
            credits: number
            type: string
            status: string
          }
        >()
        for (const course of completedBySemester[semester] ?? []) {
          entries.set(courseKey(course), {
            code: course.code || course.id,
            name: course.name,
            credits: course.credits,
            type: course.type,
            status: "Lulus",
          })
        }
        for (const course of plan[semester] ?? []) {
          const key = courseKey(course)
          if (entries.has(key)) continue
          entries.set(key, {
            code: course.code || course.id,
            name: course.name,
            credits: course.credits,
            type: course.type,
            status: completedKeys.has(key) ? "Lulus" : "Direncanakan",
          })
        }
        return {
          semester,
          courses: [...entries.values()].sort((a, b) =>
            a.code.localeCompare(b.code),
          ),
        }
      })
      await exportStudyPlanPdf({
        draftName,
        studentName: user?.full_name,
        programName:
          user?.student_profile?.study_program ||
          dashboardData?.study_program ||
          "",
        semesters,
        totalSks: totalPlannedSks,
      })
    } catch {
      showToast("Gagal mengunduh rencana studi. Coba lagi.")
    } finally {
      setIsExportingPlan(false)
    }
  }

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
        onCreateDraft={async (name) => {
          const ok = await createDraft(name)
          if (ok) showToast("Skenario baru berhasil ditambahkan.")
        }}
        onRenameDraft={async (name) => {
          const ok = await renameDraft(name)
          if (ok) showToast("Nama skenario berhasil diubah.")
        }}
        onDuplicateDraft={async () => {
          const ok = await duplicateCurrentDraft()
          if (ok) showToast("Skenario berhasil disalin.")
        }}
        onDeleteDraft={setPendingDeleteDraftId}
        onResetDraft={() => setPendingResetDraft(true)}
        isSaving={isSaving}
        lastSaved={lastSaved}
        planHasWarning={planHasWarning}
        saveError={saveError}
        onRetrySave={retrySave}
      />

      {recordError && (
        <div className="mb-3 rounded-xl border border-orange/40 bg-orange/10 px-3.5 py-2.5 text-xs font-medium text-orange">
          {recordError}
        </div>
      )}

      <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-base font-semibold text-navy">
              Jumlah SKS Direncanakan
            </span>
            <StatusLabel
              variant={totalPlannedSks >= minGraduationSks ? "success" : "info"}
            >
              {totalPlannedSks}/{minGraduationSks} SKS
            </StatusLabel>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-base font-semibold text-navy">
              Jumlah SKS Lulus
            </span>
            <StatusLabel
              variant={totalPassedSks >= minGraduationSks ? "success" : "info"}
            >
              {totalPassedSks}/{minGraduationSks} SKS
            </StatusLabel>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleDownloadStudyPlan()}
            disabled={isExportingPlan}
            title="Unduh rencana studi dalam format PDF"
            className="flex min-h-9 w-fit cursor-pointer items-center justify-center gap-1.5 rounded-full border border-border bg-surface px-4 text-xs font-semibold text-navy transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            {isExportingPlan ? "Menyiapkan PDF..." : "Unduh Rencana Studi"}
          </button>
          <button
            type="button"
            onClick={() => {
              const next = Math.min(
                MAX_PLAN_SEMESTER,
                visibleSemesters.length + 1,
              )
              if (next === visibleSemesters.length) return
              setSemesterLimit(next)
              setActiveRoadmapSem(next)
            }}
            disabled={visibleSemesters.length >= MAX_PLAN_SEMESTER}
            title={
              visibleSemesters.length >= MAX_PLAN_SEMESTER
                ? "Maksimal 14 semester"
                : "Tambah semester rencana studi"
            }
            className="flex min-h-9 w-fit cursor-pointer items-center justify-center gap-1.5 rounded-full border border-border bg-surface px-4 text-xs font-semibold text-navy transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Tambah Semester
          </button>
        </div>
      </div>

      <SemesterSwitcher
        id="roadmap-semester"
        value={activeRoadmapSem}
        semesters={visibleSemesters}
        counts={Object.fromEntries(
          visibleSemesters.map((sem) => [sem, (plan[sem] || []).length]),
        )}
        onChange={setActiveRoadmapSem}
      />

      <div className="hidden md:block overflow-x-auto pb-1">
        <div className="flex gap-4 min-w-max">
          {visibleSemesters.map((sem) => renderSemesterColumn(sem))}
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
        allPlan={displayPlan}
        maxSks={maxSks}
        activeReligion={activeReligion}
      />

      <CourseInspectModal
        course={inspectCourse ? inspectCourse.course : null}
        currentSem={inspectCourse ? inspectCourse.sem : 1}
        allPlan={displayPlan}
        onClose={() => setInspectCourse(null)}
        passBlockedReason={inspectPassBlockedReason}
        onMarkPassed={async (course, grade) => {
          if (inspectPassBlockedReason) {
            return { ok: false, error: inspectPassBlockedReason }
          }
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
          try {
            window.sessionStorage.setItem(
              INSPECT_REOPEN_KEY,
              JSON.stringify({
                course: c,
                sem: inspectCourse?.sem ?? c.semester ?? 1,
              }),
            )
          } catch {
            // sessionStorage tidak tersedia: kembali tanpa membuka ulang modal.
          }
          onNavigate?.("course-finder", {
            course: c,
            returnTo: "degree-planner",
          })
        }}
      />

      {dragWarning && (
        <div
          ref={setDragHintNode}
          role="alert"
          aria-live="assertive"
          style={{ maxWidth: "min(20rem, calc(100vw - 2rem))" }}
          className="pointer-events-none fixed left-0 top-0 z-50 w-max rounded-xl border border-danger/40 bg-danger-bg px-3.5 py-2.5 text-xs font-medium leading-relaxed text-danger shadow-lg"
        >
          {dragWarning}
        </div>
      )}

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
            const ok = await resetCurrentDraft()

            setPendingResetDraft(false)

            if (ok) showToast("Skenario berhasil direset.")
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
            const ok = await deleteDraft(pendingDeleteDraftId)

            setPendingDeleteDraftId(null)

            if (ok) showToast("Skenario berhasil dihapus.")
          }}
          onCancel={() => setPendingDeleteDraftId(null)}
        />
      )}

      <Toast toast={toast} onDismiss={dismissToast} />
    </div>
  )
}
