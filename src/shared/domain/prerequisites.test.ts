import { describe, expect, it } from "vitest"
import { unmetPrerequisiteNames } from "@/shared/domain/prerequisites"

const course = {
  prerequisites: [{ id: "Kalkulus I", name: "Kalkulus I" }],
}

describe("unmetPrerequisiteNames", () => {
  it("lists prerequisites missing from the plan", () => {
    expect(unmetPrerequisiteNames(course, {}, 3)).toEqual(["Kalkulus I"])
  })

  it("accepts a prerequisite placed in an earlier semester", () => {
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
    expect(unmetPrerequisiteNames(course, plan, 3)).toEqual([])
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
})
