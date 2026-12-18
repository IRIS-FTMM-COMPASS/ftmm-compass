export type AcademicTerm = "ganjil" | "genap"

export const SEMESTERS = [1, 2, 3, 4, 5, 6, 7, 8] as const

export const MAX_PLAN_SEMESTER = 14

export const MAX_SKS_PER_SEMESTER = 24

/** Batas SKS semester berikutnya menurut IPS (SOP Akademik FTMM UNAIR). */
export const SKS_CAP_BY_IPS = [
  { minIps: 3, sks: 24, label: "IPS ≥ 3.00" },
  { minIps: 2.5, sks: 21, label: "2.50–2.99" },
  { minIps: 2, sks: 18, label: "2.00–2.49" },
  { minIps: 0, sks: 15, label: "< 2.00" },
] as const

export function isOddSemester(semester: number): boolean {
  return semester % 2 === 1
}

export function parityOfSemester(semester: number): "odd" | "even" {
  return isOddSemester(semester) ? "odd" : "even"
}

export function termOfSemester(semester: number): AcademicTerm {
  return isOddSemester(semester) ? "ganjil" : "genap"
}

export function semesterMatchesTerm(
  semester: number,
  term: AcademicTerm | null | undefined,
): boolean {
  return !term || termOfSemester(semester) === term
}

/** Label semester; MK pilihan bebas semester tidak punya semester rekomendasi. */
export function semesterLabel(semester: number | null | undefined): string {
  return semester === null || semester === undefined
    ? "Semester fleksibel"
    : `Semester ${semester}`
}

export interface AcademicTermSource {
  term: string
  is_pre_krs?: boolean | null
  availability_term?: string | null
}

/**
 * Term yang mata kuliahnya dibuka. Saat masa pra-KRS, paritas dibalik agar
 * mahasiswa dapat menyiapkan rencana semester berikutnya.
 */
export function availabilityTermOf(
  period: AcademicTermSource | null | undefined,
): AcademicTerm | null {
  if (!period) return null
  if (
    period.availability_term === "ganjil" ||
    period.availability_term === "genap"
  ) {
    return period.availability_term
  }
  if (period.term !== "ganjil" && period.term !== "genap") return null
  if (!period.is_pre_krs) return period.term
  return period.term === "ganjil" ? "genap" : "ganjil"
}
