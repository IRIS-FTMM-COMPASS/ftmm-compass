import { BookOpen, CheckCircle2 } from "lucide-react"
import type { AuthUser } from "@/features/auth/authService"
import type { AcademicTerm } from "@/shared/domain/academics"
import {
  courseSemesterLabel,
  isCourseOpenThisSemester,
} from "@/shared/domain/course"
import type { Course } from "@/shared/domain/models"
import StatusLabel from "@/shared/ui/StatusLabel"

interface CourseResultsListProps {
  filtered: Course[]
  catalogLoading: boolean
  onSelectCourse: (course: Course) => void
  currentUser: AuthUser | null
  onEditCourse: (course: Course) => void
  votesFor: (course: Course) => number
  effectiveTerm: AcademicTerm | null
  minQuorum: number
  addedCourseIds: Set<string>
}

export default function CourseResultsList({
  filtered,

  catalogLoading,

  onSelectCourse,

  currentUser,

  onEditCourse,

  votesFor,

  effectiveTerm,

  minQuorum,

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
            const isOpen = isCourseOpenThisSemester(
              course,
              effectiveTerm,
              votesFor(course),
              minQuorum,
            )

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
                    <StatusLabel variant={isOpen ? "success" : "neutral"}>
                      {isOpen ? "Dibuka" : "Ditutup"}
                    </StatusLabel>
                    {currentUser?.role === "admin" && (
                      <button
                        type="button"
                        title="Ubah Mata Kuliah"
                        onClick={(e) => {
                          e.stopPropagation()

                          onEditCourse(course)
                        }}
                        className="min-h-9 rounded-full border border-border bg-surface px-3 text-xs font-semibold text-navy transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 cursor-pointer"
                      >
                        Ubah
                      </button>
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <StatusLabel variant="neutral">{course.type}</StatusLabel>
                  {course.category === "pdb_univ" && (
                    <StatusLabel variant="info">PDB Universitas</StatusLabel>
                  )}
                  {course.category === "pdb_saintek" && (
                    <StatusLabel variant="teal">PDB Saintek</StatusLabel>
                  )}
                  {course.category === "prodi" && course.program && (
                    <StatusLabel
                      variant="neutral"
                      className="max-w-full whitespace-normal bg-blue-600/10 text-center leading-snug text-blue-600"
                    >
                      {course.program}
                    </StatusLabel>
                  )}
                </div>
                <p className="text-xs text-muted line-clamp-2 leading-relaxed">
                  {course.desc}
                </p>
                <div className="mt-auto flex items-baseline justify-between gap-2 border-t border-border pt-2 text-sm text-muted">
                  <span>{courseSemesterLabel(course)}</span>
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
