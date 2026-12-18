import type { Course } from "@/shared/domain/models"

export const DRAFT_NAME_MAX_LENGTH = 25

export interface PlanCourse extends Course {
  status: "completed" | "planned"
}

export interface DegreePlanDraft {
  id: string
  name: string
  status: "draft" | "active" | "archived"
  plan: Record<number, PlanCourse[]>
  updatedAt: string
  createdAt?: string
}

export interface DegreePlanCourseItem {
  id?: string
  code?: string
  name: string
  credits?: number
  semester?: number
  semester_fixed?: boolean
  type?: string
  parity?: string
  status?: string
}

export interface DegreePlanPayload {
  action: "APPLY_DEGREE_PLAN"
  summary: {
    program_studi: string
    current_semester: number
    target_semester: number
    total_credits: number
    focus_tracks: string[]
    note?: string
  }
  plan: Record<number, DegreePlanCourseItem[]>
}
