import { describe, expect, it } from "vitest"
import {
  canAccessPage,
  canManageCourses,
  canManageSchedule,
  isAdmin,
  isLecturer,
  isPjProdi,
} from "@/features/auth/access"
import type { AuthUser } from "@/features/auth/authService"

function user(role: string, coordinator = false): AuthUser {
  return {
    user_id: "u1",
    email: "u@example.test",
    full_name: "Uji",
    role,
    is_program_coordinator: coordinator,
  }
}

describe("canAccessPage", () => {
  it("keeps student pages student-only", () => {
    expect(canAccessPage(user("student"), "dashboard")).toBe(true)
    expect(canAccessPage(user("student"), "degree-planner")).toBe(true)
    expect(canAccessPage(user("student"), "chatbot")).toBe(true)
    expect(canAccessPage(user("student"), "schedule-builder")).toBe(true)
    expect(canAccessPage(user("lecturer"), "schedule-builder")).toBe(false)
    expect(canAccessPage(user("admin"), "schedule-builder")).toBe(false)
    expect(canAccessPage(user("admin"), "dashboard")).toBe(false)
    expect(canAccessPage(user("student"), "scheduling")).toBe(false)
    expect(canAccessPage(user("student"), "admin-accounts")).toBe(false)
  })

  it("keeps lecturers read-only on scheduling; only admin manages the board", () => {
    expect(canAccessPage(user("lecturer"), "scheduling")).toBe(true)
    expect(canAccessPage(user("lecturer"), "preferences")).toBe(true)
    expect(canAccessPage(user("lecturer"), "teaching-team")).toBe(false)
    expect(canAccessPage(user("lecturer", true), "teaching-team")).toBe(false)
    expect(canAccessPage(user("admin"), "teaching-team")).toBe(true)
  })

  it("gates recap and course management to PJ and admin", () => {
    for (const page of ["demand-recap", "course-management"]) {
      expect(canAccessPage(user("lecturer", true), page)).toBe(true)
      expect(canAccessPage(user("admin"), page)).toBe(true)
      expect(canAccessPage(user("lecturer"), page)).toBe(false)
      expect(canAccessPage(user("student"), page)).toBe(false)
    }
    expect(canAccessPage(user("lecturer"), "pjmk")).toBe(true)
    expect(canAccessPage(user("lecturer", true), "pjmk")).toBe(true)
    expect(canAccessPage(user("admin"), "pjmk")).toBe(false)
    expect(canAccessPage(user("student"), "pjmk")).toBe(false)
  })

  it("gives admins every guarded page", () => {
    for (const page of [
      "admin-accounts",
      "academic-period",
      "admin-courses",
      "admin-lecturers",
      "admin-rooms",
      "scheduling",
      "teaching-team",
      "class-assignment",
    ]) {
      expect(canAccessPage(user("admin"), page)).toBe(true)
    }
    for (const page of ["admin-courses", "admin-lecturers", "admin-rooms"]) {
      expect(canAccessPage(user("lecturer"), page)).toBe(false)
      expect(canAccessPage(user("student"), page)).toBe(false)
      expect(canAccessPage(user("lecturer", true), page)).toBe(false)
    }
  })

  it("denies unlisted roles from guarded pages", () => {
    expect(canAccessPage(user("guest"), "dashboard")).toBe(true)
    expect(canAccessPage(user("guest"), "scheduling")).toBe(false)
    expect(canAccessPage(user("guest"), "admin-accounts")).toBe(false)
    expect(canAccessPage(user("guest"), "academic-period")).toBe(false)
  })
})

describe("isAdmin/isLecturer/isPjProdi", () => {
  it("classifies roles and null", () => {
    expect(isAdmin(user("admin"))).toBe(true)
    expect(isAdmin(user("lecturer", true))).toBe(false)
    expect(isAdmin(null)).toBe(false)
    expect(isLecturer(user("lecturer"))).toBe(true)
    expect(isLecturer(user("student"))).toBe(false)
    expect(isLecturer(null)).toBe(false)
    expect(isPjProdi(user("lecturer", true))).toBe(true)
    expect(isPjProdi(user("lecturer"))).toBe(false)
    expect(isPjProdi(user("admin"))).toBe(false)
    expect(isPjProdi(user("guest", true))).toBe(false)
    expect(isPjProdi(null)).toBe(false)
  })
})

describe("canManageSchedule", () => {
  it("allows admins only", () => {
    expect(canManageSchedule(user("admin"))).toBe(true)
    expect(canManageSchedule(user("lecturer", true))).toBe(false)
    expect(canManageSchedule(user("lecturer"))).toBe(false)
    expect(canManageSchedule(user("student"))).toBe(false)
    expect(canManageSchedule(null)).toBe(false)
  })
})

describe("canManageCourses", () => {
  it("allows admins and PJ prodi", () => {
    expect(canManageCourses(user("admin"))).toBe(true)
    expect(canManageCourses(user("lecturer", true))).toBe(true)
    expect(canManageCourses(user("lecturer"))).toBe(false)
    expect(canManageCourses(user("student"))).toBe(false)
    expect(canManageCourses(null)).toBe(false)
  })
})
