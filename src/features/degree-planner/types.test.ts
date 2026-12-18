import { describe, expect, it } from "vitest"
import {
  canDrop,
  courseKey,
  dropWarningMessage,
  isCompleted,
  markPassedBlockReason,
} from "@/features/degree-planner/types"
import type { PlanCourse } from "@/shared/domain/plan"

function course(overrides: Partial<PlanCourse> = {}): PlanCourse {
  return {
    id: "c1",
    code: "TSD201",
    name: "Basis Data",
    credits: 3,
    semester: 3,
    type: "Pilihan",
    parity: "odd",
    desc: "",
    program: "Teknologi Sains Data",
    prerequisites: [],
    status: "planned",
    ...overrides,
  } as PlanCourse
}

describe("planner drop rules", () => {
  it("uses the course code as the stable key", () => {
    expect(courseKey({ id: "id", code: "TSD201" })).toBe("TSD201")
    expect(courseKey({ id: "id" })).toBe("id")
  })

  it("blocks completed and required courses from moving semesters", () => {
    expect(isCompleted(course({ status: "completed" }))).toBe(true)
    expect(canDrop(course({ status: "completed" }), 4, 3)).toBe(false)
    expect(canDrop(course({ type: "Wajib" }), 4, 3)).toBe(false)
  })

  it("enforces parity for electives but allows same-semester moves", () => {
    expect(canDrop(course({ parity: "odd" }), 4, 3)).toBe(false)
    expect(canDrop(course({ parity: "even" }), 4, 3)).toBe(true)
    expect(canDrop(course({ parity: "odd" }), 3, 5)).toBe(true)
  })

  it("lets free-semester electives move to either parity", () => {
    const flexible = course({ parity: "odd", semester_fixed: false })
    expect(canDrop(flexible, 4, 3)).toBe(true)
    expect(canDrop(flexible, 5, 3)).toBe(true)
    expect(dropWarningMessage(flexible, 4, 3, 3)).toBeNull()
  })

  it("blocks placing an elective before its curriculum semester", () => {
    expect(canDrop(course({ parity: "odd" }), 3, 5, 5)).toBe(false)
    expect(canDrop(course({ parity: "odd" }), 5, 3, 5)).toBe(true)
    expect(canDrop(course({ parity: "even" }), 2, 4, 4)).toBe(false)
  })

  it("explains invalid drop reasons for the cursor warning", () => {
    expect(
      dropWarningMessage(course({ parity: "odd", semester: 3 }), 4, 3, 3),
    ).toContain("semester ganjil")
    expect(
      dropWarningMessage(course({ parity: "odd", semester: 5 }), 3, 5, 1),
    ).toContain("mulai semester 5")
    expect(
      dropWarningMessage(course({ parity: "odd", semester: 3 }), 5, 3, 3),
    ).toBeNull()
  })
})

describe("mark passed rules", () => {
  it("blocks a course beyond the student's current semester", () => {
    const reason = markPassedBlockReason(4, 3, {}, new Set())
    expect(reason).toContain("semester 4")
    expect(reason).toContain("baru berada di semester 3")
  })

  it("blocks when an earlier semester still has an unpassed course", () => {
    const plan = {
      1: [course({ code: "TSD101", semester: 1 })],
    }
    const reason = markPassedBlockReason(2, 3, plan, new Set())
    expect(reason).toContain("Semester 1")
    expect(reason).toContain("belum lulus")
  })

  it("allows when every earlier course is completed or in records", () => {
    const completedPlan = {
      1: [course({ code: "TSD101", semester: 1, status: "completed" })],
    }
    expect(markPassedBlockReason(2, 3, completedPlan, new Set())).toBeNull()
    const plannedPlan = {
      1: [course({ code: "TSD101", semester: 1 })],
    }
    expect(
      markPassedBlockReason(2, 3, plannedPlan, new Set(["TSD101"])),
    ).toBeNull()
  })

  it("allows semester one courses and ignores future semesters", () => {
    const plan = {
      2: [course({ code: "TSD201", semester: 2 })],
    }
    expect(markPassedBlockReason(1, 3, plan, new Set())).toBeNull()
  })
})
