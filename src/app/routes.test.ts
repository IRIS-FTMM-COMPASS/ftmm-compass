import { describe, expect, it } from "vitest"
import {
  legacyAdminRedirect,
  readTabParam,
  ADMIN_COURSE_TABS,
} from "@/app/adminRoutes"
import { pageTitle } from "@/app/routes"

describe("pageTitle", () => {
  it("labels the admin management pages", () => {
    expect(pageTitle("admin-courses")).toBe("Manajemen MK")
    expect(pageTitle("admin-lecturers")).toBe("Manajemen Dosen")
    expect(pageTitle("admin-rooms")).toBe("Manajemen Ruangan")
    expect(pageTitle("course-finder")).toBe("Course Finder")
  })

  it("uses the real label for preferences instead of the route slug", () => {
    expect(pageTitle("preferences")).toBe("Preferensi Jadwal")
  })

  it("labels the restructured lecturer pages", () => {
    expect(pageTitle("demand-recap")).toBe("Rekap Peminatan")
    expect(pageTitle("course-management")).toBe("Kelola MK")
    expect(pageTitle("pjmk")).toBe("Tim Pengajar")
  })

  it("labels the faculty schedule page consistently", () => {
    expect(pageTitle("scheduling")).toBe("Jadwal Fakultas")
  })
})

describe("admin route helpers", () => {
  it("reads a valid tab and falls back for unknown values", () => {
    expect(readTabParam("?tab=demand", ADMIN_COURSE_TABS, "catalog")).toBe(
      "demand",
    )
    expect(readTabParam("?tab=unknown", ADMIN_COURSE_TABS, "catalog")).toBe(
      "catalog",
    )
  })

  it("redirects legacy admin routes and preserves query parameters", () => {
    expect(
      legacyAdminRedirect("/teaching-team", "?period=p1&course=c1"),
    ).toEqual({
      page: "admin-courses",
      search: "period=p1&course=c1&tab=teaching-team",
    })
    expect(
      legacyAdminRedirect("/class-assignment", "?period=p1&course=c1"),
    ).toEqual({
      page: "scheduling",
      search: "period=p1&course=c1&tab=assignment",
    })
    expect(legacyAdminRedirect("/scheduling", "?tab=rooms")).toEqual({
      page: "admin-rooms",
      search: "",
    })
  })
})
