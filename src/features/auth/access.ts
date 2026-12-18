import type { AuthUser } from "@/features/auth/authService"

const STUDENT_ONLY_PAGES: Record<string, true> = {
  "degree-planner": true,
  "schedule-builder": true,
  survei: true,
  chatbot: true,
}

const ADMIN_ONLY_PAGES: Record<string, true> = {
  "admin-accounts": true,
  "academic-period": true,
  "admin-courses": true,
  "admin-lecturers": true,
  "admin-rooms": true,
}

const LECTURER_ONLY_PAGES: Record<string, true> = {
  pjmk: true,
  preferences: true,
}

const PJ_MANAGED_PAGES: Record<string, true> = {
  "demand-recap": true,
  "course-management": true,
}

const SCHEDULING_PAGES: Record<string, true> = {
  scheduling: true,
}

const SCHEDULE_MANAGE_PAGES: Record<string, true> = {
  "teaching-team": true,
  "class-assignment": true,
}

export function isAdmin(user: AuthUser | null): boolean {
  return user?.role === "admin"
}

export function isLecturer(user: AuthUser | null): boolean {
  return user?.role === "lecturer"
}

export function isPjProdi(user: AuthUser | null): boolean {
  return isLecturer(user) && user?.is_program_coordinator === true
}

export function canManageSchedule(user: AuthUser | null): boolean {
  return isAdmin(user)
}

export function canManageCourses(user: AuthUser | null): boolean {
  return isAdmin(user) || isPjProdi(user)
}

export function canAccessPage(user: AuthUser | null, page: string): boolean {
  if (page === "dashboard") return !isAdmin(user)
  if (ADMIN_ONLY_PAGES[page]) return isAdmin(user)
  if (STUDENT_ONLY_PAGES[page]) return (user?.role ?? "student") === "student"
  if (LECTURER_ONLY_PAGES[page]) return isLecturer(user)
  if (PJ_MANAGED_PAGES[page]) return canManageCourses(user)
  if (SCHEDULING_PAGES[page]) return isAdmin(user) || isLecturer(user)
  if (SCHEDULE_MANAGE_PAGES[page]) return canManageSchedule(user)
  return true
}
