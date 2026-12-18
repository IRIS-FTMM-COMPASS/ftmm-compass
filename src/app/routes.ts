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

export function pageUrlWithContext(page: Page): string {
  return pageUrl(page) + window.location.search + window.location.hash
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
}

export function pageTitle(page: Page, role?: string): string {
  if (page === "course-finder" && role === "admin") {
    return "Course Management"
  }
  return PAGE_TITLES[page]
}
