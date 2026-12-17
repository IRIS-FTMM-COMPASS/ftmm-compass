import { describe, expect, it } from "vitest"
import {
  evaluatePrerequisites,
  unmetPrerequisiteNames,
} from "@/shared/domain/prerequisites"

const course = {
  prerequisites: [{ id: "Kalkulus I", name: "Kalkulus I" }],
}

describe("unmetPrerequisiteNames", () => {
  it("lists prerequisites missing from the plan", () => {
    expect(unmetPrerequisiteNames(course, {}, 3)).toEqual(["Kalkulus I"])
  })

  it("flags a planned prerequisite in an earlier semester until it is passed", () => {
    const plan = {
      1: [
        {
          id: "TSD101",
          code: "TSD101",
          name: "Kalkulus I",
          status: "planned",
        },
      ],
    }
    expect(unmetPrerequisiteNames(course, plan, 3)).toEqual(["Kalkulus I"])
  })

  it("does not mark a planned prerequisite as satisfied", () => {
    const plan = {
      1: [
        {
          id: "TSD101",
          code: "TSD101",
          name: "Kalkulus I",
          status: "planned",
        },
      ],
    }
    const result = evaluatePrerequisites(course, plan, 3)[0]
    expect(result?.status).toBe("warning")
    expect(result?.detail).toContain("belum lulus")
  })

  it("flags a prerequisite placed in the same or a later semester", () => {
    const plan = {
      3: [
        {
          id: "TSD101",
          code: "TSD101",
          name: "Kalkulus I",
          status: "planned",
        },
      ],
    }
    expect(unmetPrerequisiteNames(course, plan, 3)).toEqual(["Kalkulus I"])
  })

  it("treats a passed prerequisite as satisfied in any semester", () => {
    const plan = {
      3: [
        {
          id: "TSD101",
          code: "TSD101",
          name: "Kalkulus I",
          status: "completed",
          credits: 3,
          type: "Wajib",
        },
      ],
    }
    expect(evaluatePrerequisites(course, plan, 3)[0]?.status).toBe("satisfied")
  })
})

describe("evaluatePrerequisites SKS requirements", () => {
  const sksCourse = {
    prerequisites: [
      {
        id: "Minimal 6 SKS",
        name: "Minimal 6 SKS",
        isAdministrative: true,
      },
    ],
  }

  it("marks the SKS prerequisite satisfied from passed courses", () => {
    const plan = {
      1: [
        {
          id: "TSD101",
          code: "TSD101",
          name: "Dasar Data",
          status: "completed",
          credits: 3,
          type: "Wajib",
        },
        {
          id: "TSD102",
          code: "TSD102",
          name: "Statistika",
          status: "completed",
          credits: 3,
          type: "Wajib",
        },
      ],
    }
    expect(evaluatePrerequisites(sksCourse, plan, 3)[0]?.status).toBe(
      "satisfied",
    )
  })

  it("keeps the SKS prerequisite unmet when passed credits are insufficient", () => {
    const plan = {
      1: [
        {
          id: "TSD101",
          code: "TSD101",
          name: "Dasar Data",
          status: "completed",
          credits: 3,
          type: "Wajib",
        },
      ],
    }
    expect(evaluatePrerequisites(sksCourse, plan, 3)[0]?.status).toBe("missing")
  })

  it("counts only passed electives for elective SKS requirements", () => {
    const electiveSksCourse = {
      prerequisites: [
        {
          id: "Minimal 3 SKS MK Pilihan",
          name: "Minimal 3 SKS MK Pilihan",
          isAdministrative: true,
        },
      ],
    }
    const plan = {
      1: [
        {
          id: "TSD101",
          code: "TSD101",
          name: "Dasar Data",
          status: "completed",
          credits: 3,
          type: "Wajib",
        },
      ],
    }
    expect(evaluatePrerequisites(electiveSksCourse, plan, 3)[0]?.status).toBe(
      "missing",
    )
  })
})
