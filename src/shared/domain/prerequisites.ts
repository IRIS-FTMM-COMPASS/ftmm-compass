import type { Course, PrerequisiteNode } from "@/shared/domain/models"

export interface PlannedCourse {
  id: string
  code?: string
  name: string
  status: string
  credits?: number
  type?: string
}

export interface PrerequisiteStatus {
  node: PrerequisiteNode
  status: "satisfied" | "warning" | "missing" | "administrative"
  detail: string
}

interface Placement {
  semester: number
  status: string
}

interface PlacementIndex {
  prior: Map<string, Placement>
  later: Map<string, Placement>
  completed: Map<string, Placement>
  passedSks: number
  passedElectiveSks: number
}

const MIN_SKS_PATTERN = /(\d+)\s*sks\b/i
const ELECTIVE_SKS_PATTERN = /(?:mk|mata kuliah)\s*pilihan/i

function placementIndex(
  plan: Record<number, PlannedCourse[]>,
  currentSemester: number,
): PlacementIndex {
  const prior = new Map<string, Placement>()
  const later = new Map<string, Placement>()
  const completed = new Map<string, Placement>()
  const countedCompleted = new Set<string>()
  let passedSks = 0
  let passedElectiveSks = 0

  for (const [semesterKey, courses] of Object.entries(plan)) {
    const semester = Number(semesterKey)
    const target = semester < currentSemester ? prior : later
    for (const course of courses) {
      const placement = { semester, status: course.status }
      const keys = [course.id, course.name]
      if (course.code) keys.push(course.code)
      const normalizedKeys = keys.map((key) => key.toLowerCase())
      for (const key of normalizedKeys) target.set(key, placement)

      if (course.status === "completed") {
        for (const key of normalizedKeys) completed.set(key, placement)
        const dedupeKey = (
          course.code ||
          course.id ||
          course.name
        ).toLowerCase()
        if (!countedCompleted.has(dedupeKey)) {
          countedCompleted.add(dedupeKey)
          const credits = Number(course.credits) || 0
          passedSks += credits
          if (course.type === "Pilihan") passedElectiveSks += credits
        }
      }
    }
  }

  return { prior, later, completed, passedSks, passedElectiveSks }
}

/** Status tiap prasyarat terhadap posisi mata kuliah di rencana studi. */
export function evaluatePrerequisites(
  course: Pick<Course, "prerequisites">,
  plan: Record<number, PlannedCourse[]>,
  currentSemester: number,
): PrerequisiteStatus[] {
  const index = placementIndex(plan, currentSemester)
  const { prior, later, completed, passedSks, passedElectiveSks } = index

  return (course.prerequisites ?? []).map((node) => {
    if (node.isAdministrative) {
      const minSksMatch = MIN_SKS_PATTERN.exec(node.name)
      if (minSksMatch) {
        const requiredSks = Number(minSksMatch[1])
        const electiveOnly = ELECTIVE_SKS_PATTERN.test(node.name)
        const earnedSks = electiveOnly ? passedElectiveSks : passedSks
        if (earnedSks >= requiredSks) {
          return {
            node,
            status: "satisfied",
            detail: `SKS lulus ${earnedSks} memenuhi minimal ${requiredSks} SKS`,
          }
        }
        return {
          node,
          status: "missing",
          detail: `SKS lulus ${earnedSks} dari minimal ${requiredSks} SKS`,
        }
      }
      return {
        node,
        status: "administrative",
        detail: `Syarat administratif: ${node.name}`,
      }
    }

    const keys = [node.id.toLowerCase(), node.name.toLowerCase()]
    const completedMatch = keys
      .map((key) => completed.get(key))
      .find((match) => match !== undefined)
    if (completedMatch) {
      return {
        node,
        status: "satisfied",
        detail: `Terpenuhi di Semester ${completedMatch.semester} (Lulus)`,
      }
    }

    const priorMatch = keys
      .map((key) => prior.get(key))
      .find((match) => match !== undefined)
    if (priorMatch) {
      if (priorMatch.status === "completed") {
        return {
          node,
          status: "satisfied",
          detail: `Terpenuhi di Semester ${priorMatch.semester} (Lulus)`,
        }
      }
      return {
        node,
        status: "warning",
        detail: `Direncanakan di Semester ${priorMatch.semester} (belum lulus)`,
      }
    }

    const laterMatch = keys
      .map((key) => later.get(key))
      .find((match) => match !== undefined)
    if (laterMatch) {
      return {
        node,
        status: "warning",
        detail: `Terjadwal di Semester ${laterMatch.semester} (tidak mendahului semester ${currentSemester})`,
      }
    }

    return {
      node,
      status: "missing",
      detail: `Belum terjadwal di semester 1–${Math.max(1, currentSemester - 1)}`,
    }
  })
}

export function unmetPrerequisiteNames(
  course: Pick<Course, "prerequisites">,
  plan: Record<number, PlannedCourse[]>,
  currentSemester: number,
): string[] {
  return evaluatePrerequisites(course, plan, currentSemester)
    .filter(
      (item) =>
        !item.node.isAdministrative &&
        (item.status === "missing" || item.status === "warning"),
    )
    .map((item) => item.node.name)
}
