import { describe, expect, it } from "vitest"
import {
  courseSemesterLabel,
  getProdiAbbreviation,
  isCourseLocked,
  isCourseOpenThisSemester,
  isSemesterFlexible,
  normalizeCourse,
  normalizeCourseType,
  normalizeProgramName,
  toPrerequisiteNodes,
} from "@/shared/domain/course"

describe("normalizeCourse", () => {
  it("normalizes program, type, id, and parity from one source", () => {
    const course = normalizeCourse({
      code: " TSD201 ",
      name: "Basis Data",
      credits: 3,
      semester: 3,
      type: "Pilihan",
      program: "S1 Teknologi Sains Data",
    })

    expect(course.id).toBe("teknologi-sains-data:TSD201")
    expect(course.program).toBe("Teknologi Sains Data")
    expect(course.prodiAbbr).toBe("TSD")
    expect(course.type).toBe("Pilihan")
    expect(course.parity).toBe("odd")
  })

  it("keeps free-semester electives unlocked in both terms", () => {
    const course = normalizeCourse({
      code: "TIK303",
      name: "Big Data Analysis",
      credits: 3,
      semester: 1,
      semester_fixed: false,
      type: "Pilihan",
      parity: "odd",
      program: "Teknik Elektro",
    })

    expect(isSemesterFlexible(course)).toBe(true)
    expect(courseSemesterLabel(course)).toBe("Semester fleksibel")
    expect(isCourseLocked(course, "genap")).toEqual({
      locked: false,
      reason: null,
    })
    expect(isCourseOpenThisSemester(course, "genap", 0, 0)).toBe(true)
  })

  it("suffixes duplicate ids instead of overwriting", () => {
    const used = new Set<string>()
    const first = normalizeCourse(
      {
        code: "TSD201",
        name: "Basis Data",
        credits: 3,
        semester: 3,
        program: "Teknologi Sains Data",
      },
      used,
    )
    const second = normalizeCourse(
      {
        code: "TSD201",
        name: "Basis Data Lanjutan",
        credits: 3,
        semester: 3,
        program: "Teknologi Sains Data",
      },
      used,
    )

    expect(used.has(first.id)).toBe(true)
    expect(second.id).not.toBe(first.id)
  })
})

describe("program normalization", () => {
  it("removes the S1 prefix and resolves abbreviations", () => {
    expect(normalizeProgramName("S1 Rekayasa Nanoteknologi")).toBe(
      "Rekayasa Nanoteknologi",
    )
    expect(getProdiAbbreviation("S1 Rekayasa Nanoteknologi")).toBe("RN")
  })

  it("treats elective wording as Pilihan", () => {
    expect(normalizeCourseType("mata kuliah pilihan")).toBe("Pilihan")
    expect(normalizeCourseType("wajib")).toBe("Wajib")
  })
})

describe("toPrerequisiteNodes", () => {
  it("keeps the course and SKS requirement as separate nodes", () => {
    const nodes = toPrerequisiteNodes([
      "Agama Buddha I dan Lulus 88 sks",
      "Minimal 95 SKS",
    ])
    expect(nodes.map((node) => node.name)).toEqual([
      "Agama Buddha I",
      "Minimal 88 SKS",
      "Minimal 95 SKS",
    ])
    expect(nodes[1]?.isAdministrative).toBe(true)
    expect(nodes[2]?.isAdministrative).toBe(true)
  })
})
