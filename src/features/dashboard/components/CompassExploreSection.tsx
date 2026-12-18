import {
  BookOpen,
  CalendarClock,
  CalendarDays,
  ClipboardList,
  Clock,
  LayoutDashboard,
  Map,
  MessageSquare,
  Search,
  TrendingUp,
  User,
  Users,
} from "lucide-react"
import type { AuthUser } from "@/features/auth/authService"
import { canAccessPage } from "@/features/auth/access"
import type { Page } from "@/app/routes"

interface CompassExploreSectionProps {
  user: AuthUser | null
  onNavigate: (page: string) => void
}

const studentPages = [
  {
    id: "course-finder" as Page,
    title: "Course Finder",
    description:
      "Telusuri katalog kurikulum, detail mata kuliah, dan alur prasyarat.",
    icon: Search,
  },
  {
    id: "degree-planner" as Page,
    title: "Degree Planner",
    description:
      "Susun rencana studi 8 semester dan pantau beban SKS tiap semester.",
    icon: Map,
  },
  {
    id: "schedule-builder" as Page,
    title: "Schedule Builder",
    description: "Rancang jadwal kuliah mingguan dan hindari bentrok kelas.",
    icon: CalendarClock,
  },
  {
    id: "survei" as Page,
    title: "Survei Mata Kuliah Pilihan",
    description:
      "Pilih mata kuliah pilihan yang berpeluang dibuka pada semester berikutnya.",
    icon: ClipboardList,
  },
  {
    id: "chatbot" as Page,
    title: "Compass AI",
    description:
      "Tanyakan rencana studi dan minta rekomendasi akademik dari asisten AI.",
    icon: MessageSquare,
  },
  {
    id: "profile" as Page,
    title: "Profil Pengguna",
    description: "Kelola informasi akun, kontak, dan keamanan kata sandi Anda.",
    icon: User,
  },
]

const lecturerPages = [
  {
    id: "preferences" as Page,
    title: "Preferensi Jadwal",
    description:
      "Tentukan ketersediaan waktu mengajar dan pantau deadline pengisian preferensi.",
    icon: Clock,
  },
  {
    id: "demand-recap" as Page,
    title: "Rekap Peminatan",
    description:
      "Pantau hasil survei mata kuliah pilihan dan proyeksi pembukaan kelas.",
    icon: TrendingUp,
  },
  {
    id: "course-management" as Page,
    title: "Kelola MK",
    description:
      "Kelola kuota, tim pengajar, dan status ketersediaan mata kuliah.",
    icon: BookOpen,
  },
  {
    id: "scheduling" as Page,
    title: "Jadwal Fakultas",
    description:
      "Lihat jadwal kelas bersama lintas program studi pada periode aktif.",
    icon: CalendarDays,
  },
  {
    id: "pjmk" as Page,
    title: "Tim Pengajar",
    description:
      "Susun rencana pertemuan M1–M16 untuk mata kuliah yang Anda pimpin.",
    icon: ClipboardList,
  },
  {
    id: "profile" as Page,
    title: "Profil Pengguna",
    description: "Kelola informasi akun dan keamanan kata sandi Anda.",
    icon: User,
  },
]

const adminPages = [
  {
    id: "course-finder" as Page,
    title: "Course Management",
    description:
      "Akses dan kelola katalog mata kuliah resmi lima program studi.",
    icon: BookOpen,
  },
  {
    id: "demand-recap" as Page,
    title: "Rekap Peminatan",
    description:
      "Pantau hasil survei mata kuliah pilihan dan proyeksi pembukaan kelas.",
    icon: TrendingUp,
  },
  {
    id: "course-management" as Page,
    title: "Kelola MK",
    description:
      "Kelola kuota, tim pengajar, dan status ketersediaan mata kuliah.",
    icon: BookOpen,
  },
  {
    id: "admin-accounts" as Page,
    title: "Manajemen Akun",
    description: "Kelola akun mahasiswa, dosen, dan admin.",
    icon: Users,
  },
  {
    id: "scheduling" as Page,
    title: "Jadwal Fakultas",
    description:
      "Pantau jadwal kelas bersama lintas program studi pada periode aktif.",
    icon: CalendarDays,
  },
  {
    id: "teaching-team" as Page,
    title: "Tim Pengajar",
    description:
      "Petakan dosen pengampu dan struktur tim pengajar mata kuliah.",
    icon: Users,
  },
  {
    id: "class-assignment" as Page,
    title: "Penugasan Kelas",
    description: "Tetapkan dosen pengajar pada kelas yang dibuka tiap periode.",
    icon: LayoutDashboard,
  },
  {
    id: "profile" as Page,
    title: "Profil Pengguna",
    description: "Kelola informasi akun dan keamanan kata sandi Anda.",
    icon: User,
  },
]

export default function CompassExploreSection({
  user,
  onNavigate,
}: CompassExploreSectionProps) {
  const pages = (
    user?.role === "admin"
      ? adminPages
      : user?.role === "lecturer"
        ? lecturerPages
        : studentPages
  ).filter((page) => canAccessPage(user, page.id))

  if (pages.length === 0) return null

  return (
    <section
      aria-labelledby="compass-explore-title"
      className="rounded-xl border border-border bg-surface p-5"
    >
      <div>
        <h2
          id="compass-explore-title"
          className="font-heading text-lg font-bold brand-gradient bg-clip-text text-transparent"
        >
          Jelajahi FTMM Compass
        </h2>
        <p className="mt-1 text-sm text-muted">
          Panduan singkat fungsi halaman-halaman FTMM Compass sesuai peran Anda.
        </p>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {pages.map((page) => {
          const Icon = page.icon
          return (
            <button
              key={page.id}
              type="button"
              onClick={() => onNavigate(page.id)}
              className="group flex min-h-24 cursor-pointer items-start gap-3 rounded-xl border border-border bg-background p-4 text-left transition-colors hover:border-blue-500/50 hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Icon
                className="mt-0.5 h-5 w-5 shrink-0 text-navy-light"
                aria-hidden="true"
              />
              <span className="min-w-0 flex-1">
                <span className="block font-heading text-sm font-bold text-foreground">
                  {page.title}
                </span>
                <span className="mt-1 block text-xs leading-relaxed text-gray-600">
                  {page.description}
                </span>
              </span>
            </button>
          )
        })}
      </div>
    </section>
  )
}
