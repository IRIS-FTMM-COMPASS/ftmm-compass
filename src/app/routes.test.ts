import { afterEach, describe, expect, it, vi } from "vitest"
import {
  legacyAdminRedirect,
  readTabParam,
  ADMIN_COURSE_TABS,
} from "@/app/adminRoutes"
import { defaultPageForRole, pageTitle, pageUrlWithContext } from "@/app/routes"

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

describe("defaultPageForRole", () => {
  it("routes admin away from the removed admin dashboard", () => {
    expect(defaultPageForRole("admin")).toBe("academic-period")
    expect(defaultPageForRole("student")).toBe("dashboard")
    expect(defaultPageForRole("lecturer")).toBe("dashboard")
    expect(defaultPageForRole(null)).toBe("dashboard")
  })
})

describe("pageUrlWithContext", () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it("keeps timetable context without leaking page-specific query params", () => {
    vi.stubGlobal("window", {
      location: {
        search: "?tab=teaching-team&period=p1&timetable=abc&tt=def",
        hash: "#timetable=abc",
      },
    })

    expect(pageUrlWithContext("dashboard")).toBe(
      "/dashboard?timetable=abc&tt=def#timetable=abc",
    )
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

  it("redirects admin dashboard and root URLs to the academic period page", () => {
    expect(legacyAdminRedirect("/dashboard", "?period=p1")).toEqual({
      page: "academic-period",
      search: "period=p1",
    })
    expect(legacyAdminRedirect("/", "")).toEqual({
      page: "academic-period",
      search: "",
    })
  })
})
