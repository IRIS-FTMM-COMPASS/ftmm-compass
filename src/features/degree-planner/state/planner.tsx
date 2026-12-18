import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react"
import type { Course, ScheduleItem } from "@/shared/domain/models"
import type { DegreePlanPayload } from "@/shared/domain/plan"
import {
  useDegreeDrafts,
  type DegreeDraftsReturn,
} from "@/features/degree-planner/state/degreeDrafts"
import {
  useCourseRecords,
  type CourseRecordsReturn,
} from "@/features/degree-planner/state/courseRecords"
import type { PlacedCourse } from "@/features/degree-planner/types"
import { parityOfSemester } from "@/shared/domain/academics"
import { normalizeCourseType } from "@/shared/domain/course"
import PlanConflictDialog from "@/features/degree-planner/components/PlanConflictDialog"

interface PlannerContextValue extends DegreeDraftsReturn, CourseRecordsReturn {
  /** Jadwal yang sedang ditampilkan planner; dashboard merender ini bila terisi. */
  /** Menulis rencana AI ke draft aktif, menyimpan rencana sebelumnya untuk reset. */
  pendingCourses: Course[]
  addPendingCourse: (course: Course) => void
  removePendingCourse: (courseId: string) => void
  appliedSummary: DegreePlanPayload["summary"] | null
  schedule: ScheduleItem[]
  setSchedule: (schedule: ScheduleItem[]) => void
  applyPlan: (payload: DegreePlanPayload) => void
  resetPlan: () => void
}

const PlannerContext = createContext<PlannerContextValue | null>(null)

function planFromPayload(
  payload: DegreePlanPayload,
): Record<number, PlacedCourse[]> {
  const plan: Record<number, PlacedCourse[]> = {}
  for (const [key, items] of Object.entries(payload.plan)) {
    const semester = Number(key)
    plan[semester] = (items || []).map((item) => {
      const placement = item.semester ?? semester
      return {
        id: item.id || item.code || `${item.name}-${semester}`,
        code: item.code,
        name: item.name,
        credits: item.credits ?? 3,
        semester: placement,
        semester_fixed: item.semester_fixed,
        type: normalizeCourseType(item.type),
        parity:
          item.parity === "odd" || item.parity === "even"
            ? item.parity
            : parityOfSemester(placement),
        desc: "",
        prerequisites: [],
        status: "planned",
      }
    })
  }
  return plan
}

export function PlannerProvider({ children }: { children: ReactNode }) {
  const storage = useDegreeDrafts()
  const courseRecords = useCourseRecords()
  const [pendingCourses, setPendingCourses] = useState<Course[]>([])
  const [appliedSummary, setAppliedSummary] = useState<
    DegreePlanPayload["summary"] | null
  >(null)
  const [schedule, setSchedule] = useState<ScheduleItem[]>([])
  const planRef = useRef(storage.plan)
  planRef.current = storage.plan
  const preApplyRef = useRef<{
    draftId: string
    plan: Record<number, PlacedCourse[]>
  } | null>(null)
  const { setPlan, resetCurrentDraft, activeDraftId } = storage

  useEffect(() => {
    preApplyRef.current = null
    setAppliedSummary(null)
  }, [activeDraftId])

  const addPendingCourse = useCallback((course: Course) => {
    setPendingCourses((prev) =>
      prev.some((item) => item.id === course.id) ? prev : [...prev, course],
    )
  }, [])

  const removePendingCourse = useCallback((courseId: string) => {
    setPendingCourses((prev) => prev.filter((item) => item.id !== courseId))
  }, [])

  const applyPlan = useCallback(
    (payload: DegreePlanPayload) => {
      preApplyRef.current = {
        draftId: activeDraftId,
        plan: planRef.current,
      }
      setAppliedSummary(payload.summary)
      setPlan(planFromPayload(payload))
    },
    [activeDraftId, setPlan],
  )

  const resetPlan = useCallback(() => {
    if (preApplyRef.current?.draftId === activeDraftId) {
      setPlan(preApplyRef.current.plan)
      preApplyRef.current = null
    } else {
      preApplyRef.current = null
      resetCurrentDraft()
    }
    setAppliedSummary(null)
  }, [activeDraftId, resetCurrentDraft, setPlan])

  const value = useMemo(
    () => ({
      ...storage,
      ...courseRecords,
      pendingCourses,
      addPendingCourse,
      removePendingCourse,
      appliedSummary,
      applyPlan,
      resetPlan,
      schedule,
      setSchedule,
    }),
    [
      storage,
      courseRecords,
      pendingCourses,
      addPendingCourse,
      removePendingCourse,
      appliedSummary,
      applyPlan,
      resetPlan,
      schedule,
    ],
  )

  return (
    <PlannerContext.Provider value={value}>
      {children}
      <PlanConflictDialog
        conflict={storage.planConflict}
        onConfirm={() => void storage.confirmPlanConflict()}
        onCancel={storage.cancelPlanConflict}
      />
    </PlannerContext.Provider>
  )
}

export function usePlanner(): PlannerContextValue {
  const context = useContext(PlannerContext)
  if (!context) {
    throw new Error("usePlanner harus dipakai di dalam PlannerProvider")
  }
  return context
}
