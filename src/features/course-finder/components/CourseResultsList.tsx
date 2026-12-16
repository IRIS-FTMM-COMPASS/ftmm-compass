import { BookOpen, CheckCircle2, Edit3, Lock } from "lucide-react"
import type { AuthUser } from "@/features/auth/authService"
import type { PollingPeriod } from "@/features/polling/pollingService"
import type { Course } from "@/shared/domain/models"
import StatusLabel from "@/shared/ui/StatusLabel"
import { cn } from "@/shared/utils"
import { isCourseLocked, type CourseLockStatus } from "@/shared/domain/course"

function getLockReason(
  reason: CourseLockStatus["reason"],

  pollingPeriod: PollingPeriod | null,
): string {
  if (reason === "pj") return "MK Terkunci: dinonaktifkan oleh PJ Prodi"

  if (reason === "parity") {
    const term = pollingPeriod?.target_semester_type ?? pollingPeriod?.term

    const termLabel = term === "genap" ? "genap" : "ganjil"

    return `MK Terkunci: paritas MK tidak sesuai dengan semester ${termLabel} pada periode polling`
  }

  return ""
}

interface CourseResultsListProps {
  filtered: Course[]
  catalogLoading: boolean
  onSelectCourse: (course: Course) => void
  currentUser: AuthUser | null
  onEditCourse: (course: Course) => void
  votesFor: (course: Course) => number
  pollingPeriod: PollingPeriod | null
  addedCourseIds: Set<string>
}

export default function CourseResultsList({
  filtered,

  catalogLoading,

  onSelectCourse,

  currentUser,

  onEditCourse,

  votesFor,

  pollingPeriod,

  addedCourseIds,
}: CourseResultsListProps) {
  return (
    <div>
      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-muted">
          <BookOpen className="w-10 h-10 opacity-20 mb-3" />
          <p className="text-sm">
            {catalogLoading
              ? "Memuat katalog dari backend..."
              : "Tidak ada mata kuliah yang sesuai filter."}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 pb-4">
          {filtered.map((course) => {
            const lock = isCourseLocked(course, pollingPeriod)

            const lockReason = getLockReason(lock.reason, pollingPeriod)

            const votes = votesFor(course)

            const minQ = pollingPeriod?.min_quorum ?? 0

            const isElectiveOpen = !lock.locked && votes >= minQ

            return (
              <div
                key={course.id}
                role="button"
                tabIndex={0}
                aria-label={`Lihat detail ${course.name}`}
                onClick={() => onSelectCourse(course)}
                onKeyDown={(event) => {
                  if (event.target !== event.currentTarget) return

                  if (event.key !== "Enter" && event.key !== " ") return

                  event.preventDefault()

                  onSelectCourse(course)
                }}
                className="flex min-h-36 cursor-pointer flex-col gap-3 rounded-xl border border-border bg-card p-4 text-left transition-colors hover:border-navy/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="block font-mono text-sm font-bold text-navy">
                      {course.code}
                    </span>
                    <h3 className="mt-1 block text-sm font-semibold text-foreground line-clamp-2">
                      {course.name}
                    </h3>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-2">
                    <StatusLabel
                      variant={
                        course.is_active === false ? "neutral" : "success"
                      }
                    >
                      {course.is_active === false ? "Nonaktif" : "Aktif"}
                    </StatusLabel>
                    {currentUser?.role === "admin" && (
                      <button
                        type="button"
                        title="Edit Mata Kuliah"
                        onClick={(e) => {
                          e.stopPropagation()

                          onEditCourse(course)
                        }}
                        className="min-h-9 min-w-11 flex items-center justify-center rounded-full text-muted hover:text-navy hover:bg-background border border-border/60 transition-colors cursor-pointer flex-shrink-0"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <StatusLabel variant="neutral">{course.type}</StatusLabel>
                  {course.category === "pdb_univ" && (
                    <StatusLabel
                      variant="info"
                      className="border border-navy/40"
                    >
                      PDB Universitas
                    </StatusLabel>
                  )}
                  {course.category === "pdb_saintek" && (
                    <StatusLabel
                      variant="teal"
                      className="border border-teal-500/50"
                    >
                      PDB Saintek
                    </StatusLabel>
                  )}
                  {course.category === "prodi" && course.program && (
                    <StatusLabel
                      variant="neutral"
                      className="border border-blue-600 bg-blue-600 text-white"
                    >
                      {course.program}
                    </StatusLabel>
                  )}
                  {course.type === "Pilihan" && (
                    <span
                      className={cn(
                        "px-1.5 py-0.5 rounded text-[9px] font-bold",

                        isElectiveOpen
                          ? "bg-teal/10 text-navy border border-teal/30"
                          : "bg-background text-muted border border-border",
                      )}
                    >
                      {isElectiveOpen ? "Dibuka" : "Ditutup"}
                    </span>
                  )}
                </div>
                {course.type === "Pilihan" && (
                  <p
                    id={`lock-reason-${course.id}`}
                    className={cn(
                      "text-xs font-medium",

                      lock.locked || !isElectiveOpen
                        ? "text-muted"
                        : "text-success",
                    )}
                  >
                    {lock.locked ? (
                      <span className="inline-flex items-center gap-1">
                        <Lock
                          className="w-3 h-3 flex-shrink-0"
                          aria-hidden="true"
                        />
                        {lockReason}
                      </span>
                    ) : isElectiveOpen ? (
                      "Tersedia Kelas Kuliah"
                    ) : (
                      "Ditutup Semester Ini"
                    )}
                  </p>
                )}
                <p className="text-xs text-muted line-clamp-2 leading-relaxed">
                  {course.desc}
                </p>
                <div className="mt-auto flex items-baseline justify-between gap-2 border-t border-border pt-2 text-sm text-muted">
                  <span>Semester {course.semester}</span>
                  <span>{course.credits} SKS</span>
                </div>
                {currentUser?.role === "student" &&
                  addedCourseIds.has(course.id) && (
                    <div className="flex items-center gap-1 text-[11px] font-medium text-teal mt-1">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Ditambahkan ke
                      Degree Planner
                    </div>
                  )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
