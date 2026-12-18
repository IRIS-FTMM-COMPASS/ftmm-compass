export type Page =
  | "dashboard"
  | "preferences"
  | "course-finder"
  | "demand-recap"
  | "course-management"
  | "pjmk"
  | "degree-planner"
  | "schedule-builder"
  | "survei"
  | "scheduling"
  | "teaching-team"
  | "class-assignment"
  | "chatbot"
  | "profile"
  | "admin-accounts"
  | "academic-period"
  | "admin-courses"
  | "admin-lecturers"
  | "admin-rooms"

const PAGES: Page[] = [
  "dashboard",
  "preferences",
  "course-finder",
  "demand-recap",
  "course-management",
  "pjmk",
  "degree-planner",
  "schedule-builder",
  "survei",
  "scheduling",
  "teaching-team",
  "class-assignment",
  "chatbot",
  "profile",
  "admin-accounts",
  "academic-period",
  "admin-courses",
  "admin-lecturers",
  "admin-rooms",
]
export function isPage(value: string): value is Page {
  return PAGES.includes(value as Page)
}

export function pathSegment(): string {
  return window.location.pathname.replace(/^\/+|\/+$/g, "")
}

export function pageFromLocation(): Page {
  const path = pathSegment()
  return isPage(path) ? path : "dashboard"
}

export function pageUrl(page: Page): string {
  return `/${page}`
}

const PRESERVED_QUERY_KEYS = ["timetable", "tt"] as const

export function pageUrlWithContext(page: Page): string {
  const params = new URLSearchParams(window.location.search)
  const preserved = new URLSearchParams()

  for (const key of PRESERVED_QUERY_KEYS) {
    const value = params.get(key)
    if (value !== null) preserved.set(key, value)
  }

  const search = preserved.toString()
  return pageUrl(page) + (search ? `?${search}` : "") + window.location.hash
}

const PAGE_TITLES: Record<Page, string> = {
  dashboard: "Dashboard",
  preferences: "Preferensi Jadwal",
  "course-finder": "Course Finder",
  "demand-recap": "Rekap Peminatan",
  "course-management": "Kelola MK",
  pjmk: "Tim Pengajar",
  "degree-planner": "Degree Planner",
  "schedule-builder": "Schedule Builder",
  survei: "Survei Mata Kuliah Pilihan",
  scheduling: "Jadwal Fakultas",
  "teaching-team": "Tim Pengajar",
  "class-assignment": "Penugasan Kelas",
  chatbot: "Compass AI",
  profile: "Profil Pengguna",
  "admin-accounts": "Manajemen Akun",
  "academic-period": "Periode Akademik",
  "admin-courses": "Manajemen MK",
  "admin-lecturers": "Manajemen Dosen",
  "admin-rooms": "Manajemen Ruangan",
}

export function defaultPageForRole(role?: string | null): Page {
  return role === "admin" ? "academic-period" : "dashboard"
}

export function pageTitle(page: Page, role?: string): string {
  if (page === "course-finder" && role === "admin") {
    return "Manajemen MK"
  }
  return PAGE_TITLES[page]
}
