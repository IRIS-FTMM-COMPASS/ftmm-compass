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

export function markPassedBlockReason(
  courseSemester: number,
  currentStudentSemester: number | null,
  allPlan: Record<number, PlacedCourse[]>,
  completedKeys: ReadonlySet<string>,
): string | null {
  if (
    currentStudentSemester !== null &&
    courseSemester > currentStudentSemester
  ) {
    return `Mata kuliah semester ${courseSemester} belum dapat ditandai lulus karena Anda baru berada di semester ${currentStudentSemester}.`
  }

  const blockingSemesters = [
    ...new Set(
      Object.entries(allPlan)
        .filter(([semester]) => Number(semester) < courseSemester)
        .flatMap(([semester, courses]) =>
          courses
            .filter(
              (course) =>
                !isCompleted(course) && !completedKeys.has(courseKey(course)),
            )
            .map(() => Number(semester)),
        ),
    ),
  ].sort((a, b) => a - b)

  if (blockingSemesters.length > 0) {
    const label =
      blockingSemesters.length === 1
        ? `Semester ${blockingSemesters[0]}`
        : `Semester ${blockingSemesters.join(", ")}`
    return `${label} masih memiliki mata kuliah yang belum lulus. Tandai lulus mata kuliah semester sebelumnya terlebih dahulu.`
  }

  return null
}

export const canDrop = (
  course: PlacedCourse,
  targetSem: number,
  fromSem: number | "bank",
  earliestSemester: number = course.semester,
): boolean => {
  if (isCompleted(course)) return false
  if (fromSem === targetSem) return true
  if (targetSem < earliestSemester) return false
  if (course.semester_fixed === false) return true
  if (course.parity === "odd") return isOddSemester(targetSem)
  return !isOddSemester(targetSem)
}

export const dropWarningMessage = (
  course: PlacedCourse,
  targetSem: number,
  earliestSemester: number = course.semester,
  fromSem?: number | "bank",
): string | null => {
  if (isCompleted(course)) {
    return "Mata kuliah yang sudah lulus tidak dapat dipindahkan."
  }
  if (fromSem === targetSem) return null
  if (targetSem < earliestSemester) {
    return `Mata kuliah ini baru tersedia mulai semester ${earliestSemester}, jadi belum dapat ditempatkan di semester ${targetSem}.`
  }
  if (course.semester_fixed === false) return null
  const parityLabel = course.parity === "odd" ? "ganjil" : "genap"
  if (
    (course.parity === "odd" && !isOddSemester(targetSem)) ||
    (course.parity === "even" && isOddSemester(targetSem))
  ) {
    return `Mata kuliah ini hanya dapat ditempatkan di semester ${parityLabel}${
      earliestSemester > 1 ? ` mulai semester ${earliestSemester}` : ""
    }.`
  }
  return null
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
