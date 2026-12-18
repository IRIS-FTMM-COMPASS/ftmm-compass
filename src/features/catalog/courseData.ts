import type { Course } from "@/shared/domain/models"
import { apiFetch } from "@/shared/api/client"
import { normalizeCourse, normalizeProgramName } from "@/shared/domain/course"

interface ApiCourseItem {
  id: string
  code?: string | null
  name: string
  credits: number
  semester: number
  semester_fixed?: boolean | null
  type: "Wajib" | "Pilihan"
  parity: "odd" | "even"
  desc?: string
  program: string
  prerequisites?: string[]
  is_active?: boolean | null
  course_scope?: string | null
}

interface ApiCoursesResponse {
  programs?: string[]
  courses?: ApiCourseItem[]
  data?: ApiCourseItem[]
}

interface ApiCurriculumCatalogResponse {
  data?: ApiCourseItem[]
}

interface CatalogResult {
  courses: Course[]
  programs: string[]
}

function normalizeCatalogItems(rawList: ApiCourseItem[]): Course[] {
  const usedIds = new Set<string>()
  return rawList.map((item, index) =>
    normalizeCourse(
      {
        code: item.code ?? item.id,
        fallbackId: `mk-${index + 1}`,
        name: item.name,
        credits: item.credits,
        semester: item.semester,
        semester_fixed: item.semester_fixed ?? undefined,
        type: item.type,
        parity: item.parity,
        desc: item.desc,
        program: item.program ?? "",
        prerequisites: item.prerequisites,
        is_active: item.is_active ?? undefined,
        course_scope: item.course_scope ?? undefined,
      },
      usedIds,
    ),
  )
}

function normalizePrograms(programs: string[], courses: Course[]): string[] {
  const source = programs.length > 0 ? programs : courses.map((c) => c.program)
  return Array.from(new Set(source.map(normalizeProgramName)))
    .filter(Boolean)
    .sort((a, b) => a.localeCompare(b))
}

/** Katalog resmi dari backend; melempar ApiError bila backend tidak tersedia. */
export async function fetchCatalog(program?: string): Promise<CatalogResult> {
  const query =
    program && program !== "all" ? `?prodi=${encodeURIComponent(program)}` : ""
  const data = await apiFetch<ApiCoursesResponse>(`/api/v1/courses${query}`, {
    auth: true,
  })
  const courses = normalizeCatalogItems(data.courses ?? data.data ?? [])
  return {
    courses,
    programs: normalizePrograms(data.programs ?? [], courses),
  }
}

/** Katalog kurikulum yang sedang ditempuh mahasiswa, termasuk MK PDB. */
export async function fetchCurriculumCatalog(): Promise<CatalogResult> {
  const data = await apiFetch<ApiCurriculumCatalogResponse>(
    "/api/v1/degree-plans/catalog?assigned=true",
    { auth: true },
  )
  const courses = normalizeCatalogItems(data.data ?? [])
  return {
    courses,
    programs: normalizePrograms([], courses),
  }
}
