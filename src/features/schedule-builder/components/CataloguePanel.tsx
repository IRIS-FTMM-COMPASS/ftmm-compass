import { useEffect, useMemo, useState } from "react"
import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Plus,
  Search,
} from "lucide-react"
import type { Course } from "@/shared/domain/models"
import { SEMESTERS } from "@/shared/domain/academics"
import { courseReligion } from "@/shared/domain/course"
import { cn } from "@/shared/utils"
import StatusLabel from "@/shared/ui/StatusLabel"
import { BUILDER_LABEL_CLASS } from "../builder"

const PAGE_SIZE = 6

interface CataloguePanelProps {
  courses: Course[]
  openCodes: ReadonlySet<string>
  inCartCodes: ReadonlySet<string>
  activeReligion: string | null
  onAdd: (course: Course) => void
  onOpenCourse?: (course: Course) => void
}

export default function CataloguePanel({
  courses,

  openCodes,

  inCartCodes,

  activeReligion,

  onAdd,
  onOpenCourse,
}: CataloguePanelProps) {
  const [query, setQuery] = useState("")

  const [semesterFilter, setSemesterFilter] = useState("all")

  const [page, setPage] = useState(1)

  useEffect(() => {
    setPage(1)
  }, [query, semesterFilter])

  const filtered = useMemo(() => {
    const keyword = query.trim().toLowerCase()

    return courses.filter((course) => {
      if (semesterFilter === "flexible") {
        if (course.semester_fixed !== false) return false
      } else if (
        semesterFilter !== "all" &&
        (course.semester_fixed === false ||
          course.semester !== Number(semesterFilter))
      ) {
        return false
      }

      if (
        keyword &&
        !course.name.toLowerCase().includes(keyword) &&
        !(course.code || "").toLowerCase().includes(keyword)
      ) {
        return false
      }

      return true
    })
  }, [courses, query, semesterFilter])

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))

  const safePage = Math.min(page, pageCount)

  const visible = filtered.slice(
    (safePage - 1) * PAGE_SIZE,

    safePage * PAGE_SIZE,
  )

  return (
    <div className="space-y-3">
      <div>
        <h3 className="font-heading text-base font-bold brand-gradient bg-clip-text text-transparent">
          Katalog Mata Kuliah
        </h3>
      </div>

      <div className="relative">
        <Search
          className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted"
          aria-hidden="true"
        />
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Cari mata kuliah"
          aria-label="Cari mata kuliah di katalog"
          className="h-8 w-full rounded-xl border border-input bg-surface py-1 pl-9 pr-3 text-xs text-foreground placeholder:text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
        />
      </div>

      <div className="relative">
        <select
          value={semesterFilter}
          onChange={(event) => setSemesterFilter(event.target.value)}
          aria-label="Filter semester"
          className="h-8 w-full cursor-pointer appearance-none rounded-xl border border-input bg-surface py-1 pl-3 pr-8 text-xs text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
        >
          <option value="all">Semua Semester</option>
          <option value="flexible">Semester fleksibel</option>
          {SEMESTERS.map((semester) => (
            <option key={semester} value={String(semester)}>
              Semester {semester}
            </option>
          ))}
        </select>
        <ChevronDown
          className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted"
          aria-hidden="true"
        />
      </div>

      <div className="space-y-2.5">
        {visible.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border px-4 py-8 text-center text-sm text-muted">
            Tidak ada mata kuliah yang cocok dengan filter.
          </p>
        ) : (
          visible.map((course) => {
            const code = course.code || course.id

            const added = inCartCodes.has(code)

            const isOpen = openCodes.has(code)

            const religion = courseReligion(course)

            const religionBlocked = Boolean(
              activeReligion &&
              religion &&
              religion !== "Umum" &&
              religion !== activeReligion,
            )

            return (
              <article
                key={course.id}
                className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4"
              >
                <div className="space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-mono text-sm font-bold text-navy">
                      {code}
                    </p>
                    <StatusLabel
                      variant={isOpen ? "success" : "neutral"}
                      className={cn("shrink-0", BUILDER_LABEL_CLASS)}
                    >
                      {isOpen ? "Dibuka" : "Ditutup"}
                    </StatusLabel>
                  </div>
                  {onOpenCourse ? (
                    <button
                      type="button"
                      onClick={() => onOpenCourse(course)}
                      className="block w-full rounded text-left text-sm font-semibold leading-snug text-foreground line-clamp-2 hover:text-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
                    >
                      {course.name}
                    </button>
                  ) : (
                    <p className="w-full text-sm font-semibold leading-snug text-foreground line-clamp-2">
                      {course.name}
                    </p>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <StatusLabel
                    variant="neutral"
                    className={BUILDER_LABEL_CLASS}
                  >
                    {course.type}
                  </StatusLabel>
                  <StatusLabel
                    variant="neutral"
                    className={BUILDER_LABEL_CLASS}
                  >
                    {course.semester_fixed === false
                      ? "FLEKSIBEL"
                      : `SEM ${course.semester}`}
                  </StatusLabel>
                  <StatusLabel
                    variant="neutral"
                    className={BUILDER_LABEL_CLASS}
                  >
                    {course.credits} SKS
                  </StatusLabel>
                </div>
                <button
                  type="button"
                  disabled={added || religionBlocked}
                  title={
                    religionBlocked
                      ? `Sudah memilih mata kuliah Agama ${activeReligion}. Maksimal 1 jenis agama per mahasiswa.`
                      : undefined
                  }
                  onClick={() => onAdd(course)}
                  className={cn(
                    "inline-flex h-8 w-full cursor-pointer items-center justify-center gap-1 whitespace-nowrap rounded-full px-3 text-xs font-semibold transition",

                    added || religionBlocked
                      ? "cursor-not-allowed border border-border bg-background text-muted"
                      : "brand-gradient text-white hover:brightness-105",
                  )}
                >
                  {added ? (
                    <>
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      Sudah Dipilih
                    </>
                  ) : religionBlocked ? (
                    "Agama Lain"
                  ) : (
                    <>
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      Tambah ke Jadwal
                    </>
                  )}
                </button>
              </article>
            )
          })
        )}
      </div>

      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          disabled={safePage <= 1}
          onClick={() => setPage((prev) => Math.max(1, prev - 1))}
          aria-label="Halaman sebelumnya"
          title="Halaman sebelumnya"
          className="inline-flex min-h-9 min-w-11 cursor-pointer items-center justify-center rounded-full border border-border bg-surface text-foreground transition-colors hover:bg-accent disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
        </button>
        <span className="font-mono text-xs text-muted">
          {safePage}/{pageCount}
        </span>
        <button
          type="button"
          disabled={safePage >= pageCount}
          onClick={() => setPage((prev) => Math.min(pageCount, prev + 1))}
          aria-label="Halaman berikutnya"
          title="Halaman berikutnya"
          className="inline-flex min-h-9 min-w-11 cursor-pointer items-center justify-center rounded-full border border-border bg-surface text-foreground transition-colors hover:bg-accent disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  )
}
