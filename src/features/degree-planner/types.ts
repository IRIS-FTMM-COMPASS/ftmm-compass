import { type Course } from "@/shared/domain/models"
import { isOddSemester } from "@/shared/domain/academics"
import type { PlanCourse } from "@/shared/domain/plan"
import type { Page } from "@/app/routes"

export type PlacedCourse = PlanCourse

export const INITIAL_PLAN: Record<number, PlacedCourse[]> = {}

interface CourseKeySource {
  id: string
  code?: string
}

export const courseKey = (course: CourseKeySource): string =>
  course.code || course.id

export const isCompleted = (c: PlacedCourse): boolean =>
  c.status === "completed"

export const canDrop = (
  course: PlacedCourse,
  targetSem: number,
  fromSem: number | "bank",
  earliestSemester: number = course.semester,
): boolean => {
  if (isCompleted(course)) return false
  if (fromSem === targetSem) return true
  if (targetSem < earliestSemester) return false
  if (course.parity === "odd") return isOddSemester(targetSem)
  return !isOddSemester(targetSem)
}
export type SemesterState = "idle" | "valid-hover" | "invalid" | "invalid-hover"

export interface DegreePlannerProps {
  onNavigate?: (
    page: string,
    options?: {
      course?: Course
      returnTo?: Page
    },
  ) => void
}
