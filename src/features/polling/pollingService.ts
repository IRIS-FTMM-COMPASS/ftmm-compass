import { apiFetch } from "@/shared/api/client"

export interface PollingPeriod {
  period_id: string
  academic_year: string
  term: "ganjil" | "genap"
  target_semester_type: "ganjil" | "genap"
  start_date: string
  end_date: string
  status: "upcoming" | "open" | "closed"
  is_active: boolean
  min_quorum: number
  max_votes_per_student: number
  description?: string
}

export interface StudentVote {
  vote_id: string
  course_id: string
  course_code?: string
  course_name?: string
  created_at: string
}

export interface SubmitVotePayload {
  course_id: string
}

export interface SurveyTexts {
  other_course_text: string | null
  retake_text: string | null
}

export interface SurveyTextsPayload {
  other_course_text: string | null
  retake_text: string | null
}

export interface CourseDemandItem {
  course_id: string
  course_code: string
  course_name: string
  study_program: string
  program_code?: string
  credits: number
  semester: number
  semester_fixed?: boolean
  total_votes: number
  min_quorum: number
  status: "QUALIFIED" | "UNQUALIFIED"
  projected_classes: number
}

export interface DemandAnalyticsResponse {
  period: PollingPeriod
  total_students_voted: number
  items: CourseDemandItem[]
}

export interface PjAvailabilityItem {
  curriculum_course_id: string
  course_id: string
  course_code: string
  course_name: string
  credits: number
  semester: number | null
  type: string
  course_scope: string
  is_active: boolean
  can_toggle: boolean
  lock_reason: string | null
  class_count?: number
  capacity_per_class?: number
  total_quota?: number
  enrolled_count?: number
  instructor_count?: number
  deactivated_by_role?: string | null
  deactivation_reason?: string | null
}

export interface PjAvailabilityMeta {
  period_id: string
  target_semester: number
  study_program: string
  total: number
  current_term?: string | null
  current_semester_number?: number | null
  is_pre_krs?: boolean
  availability_term?: "ganjil" | "genap" | null
  course_management_deadline?: string | null
  deadline_passed?: boolean
}

export interface PollingPeriodUpdatePayload {
  title?: string
  academic_year?: string
  target_term?: "ganjil" | "genap"
  target_semester?: number
  start_date?: string
  end_date?: string
  status?: "upcoming" | "open" | "closed"
  min_quota_threshold?: number
  max_votes_per_student?: number
  description?: string | null
}

export interface PollingPeriodCreatePayload {
  title: string
  academic_year: string
  target_term: "ganjil" | "genap"
  target_semester: number
  start_date: string
  end_date: string
  status: "upcoming" | "open" | "closed"
  min_quota_threshold: number
  max_votes_per_student: number
  description?: string | null
}

export interface PjAvailabilityResponse {
  data: PjAvailabilityItem[]
  meta: PjAvailabilityMeta
}

export interface PjAvailabilityParams {
  periodId?: string
  semester?: number
}

export interface CourseQuotaResponse {
  curriculum_course_id: string
  study_program_id: string
  academic_period_id: string
  class_count: number
  capacity_per_class: number
  total_quota: number
  enrolled_count: number
  created: boolean
}

export const pollingService = {
  adminListPeriods(): Promise<PollingPeriod[]> {
    return apiFetch<PollingPeriod[]>("/api/v1/admin/polling/periods", {
      auth: true,
    })
  },

  adminUpdatePeriod(
    periodId: string,
    payload: PollingPeriodUpdatePayload,
  ): Promise<PollingPeriod> {
    return apiFetch<PollingPeriod>(
      `/api/v1/admin/polling/periods/${encodeURIComponent(periodId)}`,
      { method: "PATCH", body: payload, auth: true },
    )
  },

  adminCreatePeriod(
    payload: PollingPeriodCreatePayload,
  ): Promise<PollingPeriod> {
    return apiFetch<PollingPeriod>("/api/v1/admin/polling/periods", {
      method: "POST",
      body: payload,
      auth: true,
    })
  },
  getActivePeriod(): Promise<PollingPeriod> {
    return apiFetch<PollingPeriod>("/api/v1/polling/periods/active", {
      auth: true,
    })
  },

  getMyVotes(): Promise<StudentVote[]> {
    return apiFetch<StudentVote[]>("/api/v1/polling/my-votes", { auth: true })
  },

  submitVote(payload: SubmitVotePayload): Promise<StudentVote> {
    return apiFetch<StudentVote>("/api/v1/polling/votes", {
      method: "POST",
      body: payload,
      auth: true,
    })
  },

  removeVote(courseId: string): Promise<void> {
    return apiFetch<void>(
      `/api/v1/polling/votes/${encodeURIComponent(courseId)}`,
      { method: "DELETE", auth: true },
    )
  },

  getMySurveyTexts(): Promise<SurveyTexts> {
    return apiFetch<SurveyTexts>("/api/v1/polling/my-survey-texts", {
      auth: true,
    })
  },

  saveMySurveyTexts(payload: SurveyTextsPayload): Promise<SurveyTexts> {
    return apiFetch<SurveyTexts>("/api/v1/polling/my-survey-texts", {
      method: "PUT",
      body: payload,
      auth: true,
    })
  },

  getDemandAnalytics(
    studyProgram?: string,
    role?: string,
  ): Promise<DemandAnalyticsResponse> {
    const query =
      studyProgram && studyProgram !== "all"
        ? `?study_program=${encodeURIComponent(studyProgram)}`
        : ""
    const base =
      role === "admin" || role === "lecturer"
        ? "/api/v1/admin/polling/demand-analytics"
        : "/api/v1/polling/demand-analytics"
    return apiFetch<DemandAnalyticsResponse>(`${base}${query}`, { auth: true })
  },
}

export const pjService = {
  getAvailability(
    params: PjAvailabilityParams = {},
  ): Promise<PjAvailabilityResponse> {
    const query: string[] = []
    if (params.periodId) {
      query.push(`period_id=${encodeURIComponent(params.periodId)}`)
    }
    if (params.semester !== undefined) {
      query.push(`semester=${encodeURIComponent(String(params.semester))}`)
    }
    const suffix = query.length > 0 ? `?${query.join("&")}` : ""
    return apiFetch<PjAvailabilityResponse>(
      `/api/v1/pj/course-availability${suffix}`,
      { auth: true },
    )
  },

  setAvailability(
    curriculumCourseId: string,
    isActive: boolean,
    reason?: string,
  ): Promise<PjAvailabilityItem> {
    return apiFetch<PjAvailabilityItem>(
      `/api/v1/pj/course-availability/${encodeURIComponent(curriculumCourseId)}`,
      {
        method: "PATCH",
        body: {
          is_active: isActive,
          ...(reason ? { reason } : {}),
        },
        auth: true,
      },
    )
  },

  setQuota(
    curriculumCourseId: string,
    payload: {
      academic_period_id?: string
      class_count: number
      capacity_per_class: number
      reason?: string
    },
  ): Promise<CourseQuotaResponse> {
    return apiFetch<CourseQuotaResponse>(
      `/api/v1/pj/course-availability/${encodeURIComponent(curriculumCourseId)}/quota`,
      {
        method: "PUT",
        body: payload,
        auth: true,
      },
    )
  },
}
