import { apiFetch } from "@/shared/api/client"

export type AcademicAvailabilityTerm = "ganjil" | "genap"

export interface AcademicPeriod {
  academic_year: string
  term: "ganjil" | "genap" | "pendek"
  label: string
  term_label: string
  week_label: string
  start_date: string
  end_date: string
  first_week_monday: string
  semester_weeks: number
  semester_number: number | null
  is_pre_krs: boolean
  availability_term?: AcademicAvailabilityTerm | null
}

export const academicService = {
  getCurrent(): Promise<AcademicPeriod> {
    return apiFetch<AcademicPeriod>("/api/v1/academic-periods/current", {
      auth: true,
    }).then((period) => ({
      ...period,
      week_label: period.week_label.replace(/^Week\b/, "Minggu"),
    }))
  },
}
