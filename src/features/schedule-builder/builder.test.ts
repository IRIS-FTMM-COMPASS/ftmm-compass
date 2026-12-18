import { describe, expect, it } from "vitest"
import type { ClassSection } from "@/shared/domain/models"
import {
  activeCartParity,
  buildActiveTimetableSelections,
  buildBuilderSchedule,
  cartItemFromCourse,
  conflictingCodes,
  createBuilderDraft,
  loadBuilderWorkspace,
  normalizeParityEnabled,
  resolveSectionId,
  saveBuilderWorkspace,
  sectionOptionLabel,
  type BuilderCartItem,
} from "./builder"

function section(
  sectionId: string,
  sectionCode: string,
  day: ClassSection["schedules"][number]["day"],
  start: number,
  end: number,
): ClassSection {
  return {
    sectionId,
    sectionCode,
    schedules: [
      {
        day,
        dayOfWeek: 1,
        start,
        end,
        duration: (end - start) * 60,
        room: "R.101",
      },
    ],
  }
}

function item(overrides: Partial<BuilderCartItem> = {}): BuilderCartItem {
  return {
    courseId: "c1",
    code: "IF101",
    name: "Algoritma",
    credits: 3,
    semester: 1,
    type: "Wajib",
    colorIndex: 0,
    enabled: true,
    sectionId: "s1",
    ...overrides,
  }
}

describe("sectionOptionLabel", () => {
  it("summarizes code, day, time, and room", () => {
    expect(sectionOptionLabel(section("s1", "A1", "Senin", 7, 9.5))).toBe(
      "A1 • Sen 07:00–09:30 • R.101",
    )
  })

  it("falls back to the section code when there are no meetings", () => {
    expect(
      sectionOptionLabel({ sectionId: "s9", sectionCode: "B2", schedules: [] }),
    ).toBe("B2")
  })
})

describe("resolveSectionId", () => {
  const sections = [
    section("s1", "A1", "Senin", 7, 9),
    section("s2", "B1", "Selasa", 10, 12),
  ]

  it("keeps a still-valid persisted section", () => {
    expect(resolveSectionId(item({ sectionId: "s2" }), sections)).toBe("s2")
  })

  it("falls back to the first section when the persisted one is gone", () => {
    expect(resolveSectionId(item({ sectionId: "gone" }), sections)).toBe("s1")
    expect(resolveSectionId(item({ sectionId: null }), sections)).toBe("s1")
    expect(resolveSectionId(item(), [])).toBeNull()
  })
})

describe("buildBuilderSchedule", () => {
  it("flags overlapping enabled courses as conflicts", () => {
    const items = [
      item(),
      item({
        courseId: "c2",
        code: "IF102",
        name: "Struktur Data",
        sectionId: "s2",
      }),
    ]
    const sectionsByCode = {
      IF101: [section("s1", "A1", "Senin", 7, 10)],
      IF102: [section("s2", "B1", "Senin", 9, 12)],
    }

    const { schedule, conflicts } = buildBuilderSchedule(items, sectionsByCode)

    expect(schedule).toHaveLength(2)
    expect(schedule.every((entry) => entry.conflict)).toBe(true)
    expect(conflicts).toHaveLength(1)
    expect(conflictingCodes(conflicts)).toEqual(new Set(["IF101", "IF102"]))
  })

  it("excludes disabled items and items without classes", () => {
    const items = [
      item(),
      item({ courseId: "c2", code: "IF102", sectionId: "s2", enabled: false }),
      item({ courseId: "c3", code: "IF103", sectionId: null }),
    ]
    const sectionsByCode = {
      IF101: [section("s1", "A1", "Senin", 7, 10)],
      IF102: [section("s2", "B1", "Senin", 8, 11)],
      IF103: [],
    }

    const { schedule, conflicts } = buildBuilderSchedule(items, sectionsByCode)

    expect(schedule.map((entry) => entry.code)).toEqual(["IF101"])
    expect(conflicts).toHaveLength(0)
  })
})

describe("buildActiveTimetableSelections", () => {
  it("maps enabled items to their resolved sections", () => {
    const items = [
      item(),
      item({
        courseId: "c2",
        code: "IF102",
        enabled: false,
        sectionId: "s2",
      }),
      item({
        courseId: "c3",
        code: "IF103",
        enabled: true,
        sectionId: "stale",
      }),
    ]
    const sectionsByCode = {
      IF101: [section("s1", "A1", "Senin", 7, 9)],
      IF102: [section("s2", "B1", "Selasa", 10, 12)],
      IF103: [section("s3", "C1", "Rabu", 13, 15)],
    }

    expect(buildActiveTimetableSelections(items, sectionsByCode)).toEqual({
      selections: [
        { course_code: "IF101", section_id: "s1" },
        { course_code: "IF103", section_id: "s3" },
      ],
      unresolvedCodes: [],
    })
  })

  it("reports enabled items that have no resolved section", () => {
    const items = [
      item(),
      item({ courseId: "c2", code: "IF102", enabled: true, sectionId: null }),
    ]

    expect(
      buildActiveTimetableSelections(items, {
        IF101: [section("s1", "A1", "Senin", 7, 9)],
        IF102: [],
      }),
    ).toEqual({
      selections: [{ course_code: "IF101", section_id: "s1" }],
      unresolvedCodes: ["IF102"],
    })
  })
})

describe("parity constraints", () => {
  it("reports the parity of the first enabled course", () => {
    expect(activeCartParity([])).toBeNull()
    expect(
      activeCartParity([
        item({ semester: 2, enabled: false }),
        item({ courseId: "c2", semester: 3, enabled: true }),
      ]),
    ).toBe("odd")
  })

  it("ignores free-semester courses when enforcing parity", () => {
    const normalized = normalizeParityEnabled([
      item({ courseId: "c1", semester: 2, enabled: true }),
      item({
        courseId: "c2",
        semester: 1,
        enabled: true,
        semester_fixed: false,
      }),
      item({ courseId: "c3", semester: 3, enabled: true }),
    ])

    expect(normalized.map((entry) => entry.enabled)).toEqual([
      true,
      true,
      false,
    ])
    expect(activeCartParity(normalized)).toBe("even")
  })

  it("disables opposite-parity courses while keeping the first active parity", () => {
    const normalized = normalizeParityEnabled([
      item({ courseId: "c1", semester: 1, enabled: true }),
      item({ courseId: "c2", semester: 2, enabled: true }),
      item({ courseId: "c3", semester: 3, enabled: true }),
      item({ courseId: "c4", semester: 4, enabled: false }),
    ])

    expect(normalized.map((entry) => entry.enabled)).toEqual([
      true,
      false,
      true,
      false,
    ])
    expect(activeCartParity(normalized)).toBe("odd")
  })

  it("does not allocate a new array when parity is already consistent", () => {
    const items = [
      item({ courseId: "c1", semester: 2, enabled: true }),
      item({ courseId: "c2", semester: 4, enabled: false }),
    ]

    expect(normalizeParityEnabled(items)).toBe(items)
  })
})

describe("builder workspace activation", () => {
  it("keeps one activated scenario and clears unknown ids", () => {
    const store = new Map<string, string>()
    const target = globalThis as { window?: unknown }
    const previousWindow = target.window
    target.window = {
      localStorage: {
        getItem: (key: string) => store.get(key) ?? null,
        setItem: (key: string, value: string) => {
          store.set(key, String(value))
        },
        removeItem: (key: string) => {
          store.delete(key)
        },
      },
    }
    try {
      const first = createBuilderDraft("Skenario A")
      const second = createBuilderDraft("Skenario B")
      saveBuilderWorkspace("u1", {
        activeDraftId: first.id,
        activatedDraftId: second.id,
        drafts: [first, second],
      })
      expect(loadBuilderWorkspace("u1").activatedDraftId).toBe(second.id)

      saveBuilderWorkspace("u1", {
        activeDraftId: first.id,
        activatedDraftId: "missing",
        drafts: [first, second],
      })
      expect(loadBuilderWorkspace("u1").activatedDraftId).toBeNull()
    } finally {
      target.window = previousWindow
    }
  })
})

describe("cartItemFromCourse", () => {
  it("maps a catalog course into a cart item using its official code", () => {
    const mapped = cartItemFromCourse(
      {
        id: "mk-7",
        code: "IF201",
        name: "Basis Data",
        credits: 4,
        semester: 3,
        semester_fixed: false,
        type: "Wajib",
        parity: "odd",
        desc: "",
        program: "Teknik Informatika",
        prodiAbbr: "TI",
      },
      3,
    )

    expect(mapped).toMatchObject({
      courseId: "mk-7",
      code: "IF201",
      credits: 4,
      semester_fixed: false,
      type: "Wajib",
      colorIndex: 3,
      enabled: true,
      sectionId: null,
    })
  })
})
