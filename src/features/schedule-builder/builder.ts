import type { ClassSection, Course, ScheduleItem } from "@/shared/domain/models"
import { formatTime } from "@/shared/domain/models"
import { parityOfSemester } from "@/shared/domain/academics"
import {
  markConflicts,
  type TimetableConflict,
} from "@/shared/domain/timetable"

export interface BuilderCartItem {
  courseId: string
  code: string
  name: string
  credits: number
  semester: number
  semester_fixed?: boolean
  type: Course["type"]
  colorIndex: number
  enabled: boolean
  sectionId: string | null
}

export const BUILDER_COLOR_PALETTE = [
  "bg-teal/20 text-navy border-teal/50",

  "bg-sky-100 text-navy border-sky-400/40",

  "bg-navy/10 text-navy border-navy/30",

  "bg-teal-100 text-teal-700 border-teal-500/40",

  "bg-cyan-100 text-navy border-cyan-400/50",

  "bg-success-bg text-success border-success/30",
]

export const BUILDER_LABEL_CLASS = "min-h-5 px-2 py-0.5 text-[10px]"

const DAY_SHORT: Record<string, string> = {
  Senin: "Sen",

  Selasa: "Sel",

  Rabu: "Rab",

  Kamis: "Kam",

  Jumat: "Jum",
}

export function cartItemFromCourse(
  course: Course,

  colorIndex: number,
): BuilderCartItem {
  return {
    courseId: course.id,

    code: course.code || course.id,

    name: course.name,

    credits: course.credits,

    semester: course.semester,

    semester_fixed: course.semester_fixed,

    type: course.type,

    colorIndex,

    enabled: true,

    sectionId: null,
  }
}

export function activeCartParity(
  items: BuilderCartItem[],
): "odd" | "even" | null {
  const enabled = items.find(
    (item) => item.enabled && item.semester_fixed !== false,
  )
  return enabled ? parityOfSemester(enabled.semester) : null
}

export function normalizeParityEnabled(
  items: BuilderCartItem[],
): BuilderCartItem[] {
  let active: "odd" | "even" | null = null
  let changed = false
  const next = items.map((item) => {
    if (!item.enabled || item.semester_fixed === false) return item
    const parity = parityOfSemester(item.semester)
    if (active !== null && active !== parity) {
      changed = true
      return { ...item, enabled: false }
    }
    active = parity
    return item
  })
  return changed ? next : items
}

export function sectionOptionLabel(section: ClassSection): string {
  if (section.schedules.length === 0) return section.sectionCode

  const slots = section.schedules

    .map(
      (slot) =>
        `${DAY_SHORT[slot.day] ?? slot.day} ${formatTime(slot.start)}–${formatTime(slot.end)} • ${slot.room}`,
    )

    .join(" · ")

  return `${section.sectionCode} • ${slots}`
}

export function resolveSectionId(
  item: BuilderCartItem,

  sections: ClassSection[],
): string | null {
  if (
    item.sectionId &&
    sections.some((section) => section.sectionId === item.sectionId)
  ) {
    return item.sectionId
  }

  return sections[0]?.sectionId ?? null
}

export interface ActiveTimetableSelection {
  course_code: string
  section_id: string
}

export function buildActiveTimetableSelections(
  items: BuilderCartItem[],
  sectionsByCode: Record<string, ClassSection[]>,
): {
  selections: ActiveTimetableSelection[]
  unresolvedCodes: string[]
} {
  const selections: ActiveTimetableSelection[] = []
  const unresolvedCodes: string[] = []
  items
    .filter((item) => item.enabled)
    .forEach((item) => {
      const sectionId = resolveSectionId(item, sectionsByCode[item.code] ?? [])
      if (!sectionId) {
        unresolvedCodes.push(item.code)
        return
      }
      selections.push({ course_code: item.code, section_id: sectionId })
    })
  return { selections, unresolvedCodes }
}

export interface BuilderScheduleResult {
  schedule: ScheduleItem[]
  conflicts: TimetableConflict[]
}

export function buildBuilderSchedule(
  items: BuilderCartItem[],

  sectionsByCode: Record<string, ClassSection[]>,
): BuilderScheduleResult {
  const schedule: ScheduleItem[] = []

  items

    .filter((item) => item.enabled)

    .forEach((item) => {
      const sections = sectionsByCode[item.code] ?? []

      const sectionId = resolveSectionId(item, sections)

      const section = sections.find(
        (candidate) => candidate.sectionId === sectionId,
      )

      if (!section) return

      section.schedules.forEach((slot) => {
        schedule.push({
          id: `${item.courseId}-${section.sectionId}-${slot.dayOfWeek}-${slot.start}`,

          course: item.name,

          code: item.code,

          sectionCode: section.sectionCode,

          day: slot.day,

          start: slot.start,

          duration: slot.end - slot.start,

          color:
            BUILDER_COLOR_PALETTE[
              item.colorIndex % BUILDER_COLOR_PALETTE.length
            ],

          room: slot.room,

          lecturer: section.lecturer,
        })
      })
    })

  const conflicts = markConflicts(schedule)

  return { schedule, conflicts }
}

export function conflictingCodes(conflicts: TimetableConflict[]): Set<string> {
  const codes = new Set<string>()

  conflicts.forEach((conflict) => {
    codes.add(conflict.codeA)

    codes.add(conflict.codeB)
  })

  return codes
}

const STORAGE_PREFIX = "ftmm.scheduleBuilder.v1:"

function storageKey(userId: string): string {
  return `${STORAGE_PREFIX}${userId}`
}

type StoredCartItem = Omit<BuilderCartItem, "type"> & {
  type?: BuilderCartItem["type"]
}

function isCartItem(value: unknown): value is StoredCartItem {
  if (!value || typeof value !== "object") return false

  const item = value as Record<string, unknown>

  return (
    typeof item.courseId === "string" &&
    typeof item.code === "string" &&
    typeof item.name === "string" &&
    typeof item.credits === "number" &&
    typeof item.semester === "number" &&
    (item.semester_fixed === undefined ||
      typeof item.semester_fixed === "boolean") &&
    (item.type === undefined ||
      item.type === "Wajib" ||
      item.type === "Pilihan") &&
    typeof item.colorIndex === "number" &&
    typeof item.enabled === "boolean" &&
    (item.sectionId === null || typeof item.sectionId === "string")
  )
}

export function loadBuilderCart(userId: string): BuilderCartItem[] {
  try {
    const raw = window.localStorage.getItem(storageKey(userId))

    if (!raw) return []

    const parsed: unknown = JSON.parse(raw)

    if (!Array.isArray(parsed)) return []

    return parsed.filter(isCartItem).map((item) => ({
      ...item,
      type: item.type === "Wajib" ? "Wajib" : "Pilihan",
    }))
  } catch {
    return []
  }
}

export function saveBuilderCart(
  userId: string,

  items: BuilderCartItem[],
): void {
  try {
    window.localStorage.setItem(storageKey(userId), JSON.stringify(items))
  } catch {
    // Penyimpanan lokal penuh/dinonaktifkan: cart tetap hidup di sesi ini.
  }
}

export interface BuilderDraft {
  id: string
  name: string
  items: BuilderCartItem[]
  updatedAt: string
}

export interface BuilderWorkspace {
  activeDraftId: string
  activatedDraftId: string | null
  drafts: BuilderDraft[]
}

const WORKSPACE_PREFIX = "ftmm.scheduleBuilder.v2:"

function workspaceKey(userId: string): string {
  return `${WORKSPACE_PREFIX}${userId}`
}

function normalizeCartItems(value: unknown): BuilderCartItem[] {
  if (!Array.isArray(value)) return []
  return normalizeParityEnabled(
    value.filter(isCartItem).map((item) => ({
      ...item,
      type: item.type === "Wajib" ? "Wajib" : "Pilihan",
    })),
  )
}

export function createBuilderDraft(
  name: string,
  items: BuilderCartItem[] = [],
): BuilderDraft {
  const id =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `draft-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  return {
    id,
    name: name.trim() || "Jadwal Semester 1",
    items: normalizeParityEnabled(items),
    updatedAt: new Date().toISOString(),
  }
}

export function loadBuilderWorkspace(userId: string): BuilderWorkspace {
  try {
    const raw = window.localStorage.getItem(workspaceKey(userId))
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<BuilderWorkspace>
      const drafts = Array.isArray(parsed.drafts)
        ? parsed.drafts
            .filter(
              (draft): draft is BuilderDraft =>
                Boolean(draft) &&
                typeof draft.id === "string" &&
                typeof draft.name === "string",
            )
            .map((draft, index) => {
              const trimmed = draft.name.trim()
              const legacy = /^Draft (\d+)$/.exec(trimmed)
              return {
                id: draft.id,
                name: trimmed
                  ? legacy
                    ? `Jadwal Semester ${legacy[1]}`
                    : trimmed
                  : `Jadwal Semester ${index + 1}`,
                items: normalizeCartItems(draft.items),
                updatedAt:
                  typeof draft.updatedAt === "string"
                    ? draft.updatedAt
                    : new Date().toISOString(),
              }
            })
        : []
      if (drafts.length > 0) {
        const activeDraftId = drafts.some(
          (draft) => draft.id === parsed.activeDraftId,
        )
          ? (parsed.activeDraftId as string)
          : drafts[0].id
        const activatedDraftId = drafts.some(
          (draft) => draft.id === parsed.activatedDraftId,
        )
          ? (parsed.activatedDraftId as string)
          : null
        return { activeDraftId, activatedDraftId, drafts }
      }
    }
  } catch {
    // Data lokal rusak atau diblokir: mulai dari draft bersih.
  }

  const legacy = loadBuilderCart(userId)
  const draft = createBuilderDraft("Jadwal Semester 1", legacy)
  return { activeDraftId: draft.id, activatedDraftId: null, drafts: [draft] }
}

export function saveBuilderWorkspace(
  userId: string,
  workspace: BuilderWorkspace,
): void {
  try {
    window.localStorage.setItem(workspaceKey(userId), JSON.stringify(workspace))
  } catch {
    // Penyimpanan lokal penuh/dinonaktifkan: draft tetap hidup di sesi ini.
  }
}
