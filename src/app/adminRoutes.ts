import type { Page } from "./routes"

export const ADMIN_COURSE_TABS = [
  "catalog",
  "availability",
  "demand",
  "teaching-team",
] as const

export type AdminCoursesTab = (typeof ADMIN_COURSE_TABS)[number]

export const ADMIN_LECTURER_TABS = ["directory", "preferences"] as const

export type AdminLecturersTab = (typeof ADMIN_LECTURER_TABS)[number]

export const SCHEDULING_ADMIN_TABS = ["board", "assignment", "pdb"] as const

export type SchedulingAdminTab = (typeof SCHEDULING_ADMIN_TABS)[number]

export function readTabParam<T extends string>(
  search: string,
  allowed: readonly T[],
  fallback: T,
): T {
  const value = new URLSearchParams(search).get("tab")
  return value && (allowed as readonly string[]).includes(value)
    ? (value as T)
    : fallback
}

export interface AdminLegacyRedirect {
  page: Page
  search: string
}

export function legacyAdminRedirect(
  pathname: string,
  search: string,
): AdminLegacyRedirect | null {
  const segment = pathname.replace(/^\/+|\/+$/g, "")
  const params = new URLSearchParams(search)

  const toPage = (page: Page, tab?: string): AdminLegacyRedirect => {
    if (tab) params.set("tab", tab)
    return { page, search: params.toString() }
  }

  if (segment === "dashboard" || segment === "") {
    return toPage("academic-period")
  }
  if (segment === "course-finder") return toPage("admin-courses", "catalog")
  if (segment === "course-management") {
    return toPage("admin-courses", "availability")
  }
  if (segment === "demand-recap") return toPage("admin-courses", "demand")
  if (segment === "teaching-team") {
    return toPage("admin-courses", "teaching-team")
  }
  if (segment === "class-assignment") {
    return toPage("scheduling", "assignment")
  }
  if (segment === "scheduling" && params.get("tab") === "rooms") {
    params.delete("tab")
    return { page: "admin-rooms", search: params.toString() }
  }
  return null
}
