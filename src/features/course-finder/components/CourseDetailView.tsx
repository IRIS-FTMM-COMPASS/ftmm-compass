import { useState, useEffect } from "react"
import { ArrowLeft, CheckCircle2, Plus, BookOpen } from "lucide-react"
import { cn } from "@/shared/utils"
import { Course } from "@/shared/domain/models"
import { type AuthUser } from "@/features/auth/authService"
import PrerequisiteDiagram from "@/features/course-finder/components/PrerequisiteDiagram"
import CourseDescriptionView from "@/features/course-finder/components/CourseDescriptionView"
import WorkloadGrid from "@/shared/ui/course/WorkloadGrid"
import { courseSemesterLabel } from "@/shared/domain/course"

export interface CourseDetailViewProps {
  course: Course
  catalog: Course[]
  onBack: () => void
  backLabel?: string
  onAdd: (c: Course) => void
  addedCourseIds: Set<string>
  currentUser?: AuthUser | null
}

export default function CourseDetailView({
  course,

  catalog,

  onBack,

  backLabel,

  onAdd,

  addedCourseIds,

  currentUser,
}: CourseDetailViewProps) {
  const [currentCourse, setCurrentCourse] = useState<Course>(course)

  const [navHistory, setNavHistory] = useState<Course[]>([])

  useEffect(() => {
    setCurrentCourse(course)

    setNavHistory([])
  }, [course])

  const handleSelectCourse = (target: Course) => {
    setNavHistory((prev) => [...prev, currentCourse])

    setCurrentCourse(target)
  }

  const handleBack = () => {
    if (navHistory.length > 0) {
      const prevCourse = navHistory[navHistory.length - 1]

      setNavHistory((prev) => prev.slice(0, -1))

      setCurrentCourse(prevCourse)
    } else {
      onBack()
    }
  }

  const lastHistoryCourse =
    navHistory.length > 0 ? navHistory[navHistory.length - 1] : null

  return (
    <div className="h-full flex flex-col animate-in fade-in duration-300">
      <div className="mb-4 flex min-h-14 flex-shrink-0 items-center gap-2 rounded-xl border border-border bg-surface px-3 py-2 sm:gap-3 sm:px-4">
        <button
          onClick={handleBack}
          aria-label={
            lastHistoryCourse
              ? `Kembali ke ${
                  lastHistoryCourse.code ? `[${lastHistoryCourse.code}] ` : ""
                }${lastHistoryCourse.name}`
              : (backLabel ?? "Kembali ke Daftar Matkul")
          }
          title={
            lastHistoryCourse
              ? `Kembali ke ${
                  lastHistoryCourse.code ? `[${lastHistoryCourse.code}] ` : ""
                }${lastHistoryCourse.name}`
              : (backLabel ?? "Kembali ke Daftar Matkul")
          }
          className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted transition-colors hover:bg-accent hover:text-navy"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        </button>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h2
              title={currentCourse.name}
              className="min-w-0 truncate font-heading text-base font-bold brand-gradient bg-clip-text text-transparent md:text-xl"
            >
              {currentCourse.name}
            </h2>
            <div className="hidden translate-y-[2px] shrink-0 flex-wrap items-center gap-1.5 min-[560px]:flex">
              <span className="rounded-full bg-accent px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-navy">
                {currentCourse.code}
              </span>
              <span className="rounded-full bg-accent px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-navy">
                {currentCourse.type}
              </span>
              <span className="rounded-full bg-accent px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-navy">
                {currentCourse.credits} SKS
              </span>
              <span className="hidden rounded-full bg-accent px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-navy md:inline-block">
                {courseSemesterLabel(currentCourse)}
              </span>
            </div>
          </div>
        </div>
        {currentUser?.role === "student" && (
          <button
            onClick={() => onAdd(currentCourse)}
            disabled={addedCourseIds.has(currentCourse.id)}
            title="Tambahkan ke Degree Planner"
            className={cn(
              "inline-flex min-h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-colors",

              addedCourseIds.has(currentCourse.id)
                ? "cursor-default border-teal-500/40 bg-teal-100 text-teal-700"
                : "border-border bg-surface text-foreground hover:bg-secondary hover:text-navy",
            )}
          >
            {addedCourseIds.has(currentCourse.id) ? (
              <>
                <CheckCircle2 className="w-4 h-4" />
                <span className="hidden md:inline">Sudah Ditambahkan</span>
                <span className="md:hidden">Ditambahkan</span>
              </>
            ) : (
              <>
                <Plus className="w-4 h-4" />
                <span className="hidden md:inline">
                  Tambahkan ke Degree Planner
                </span>
                <span className="md:hidden">Tambah</span>
              </>
            )}
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto space-y-4 pb-4">
        {currentCourse.category === "pdb_univ" && (
          <div className="bg-blue-50 border border-blue-100 rounded-xl p-4 flex items-start gap-3">
            <div>
              <h3 className="font-heading font-bold text-sm brand-gradient bg-clip-text text-transparent mb-1">
                Pembelajaran Dasar Bersama (PDB) Tingkat Universitas
              </h3>
              <p className="text-xs text-muted leading-relaxed">
                Mata kuliah wajib kurikulum nasional/universitas serta fondasi
                sains dasar yang diselenggarakan oleh Direktorat Pendidikan
                UNAIR. Diikuti secara terpadu oleh mahasiswa tingkat pertama
                (Semester 1–2).
              </p>
            </div>
          </div>
        )}

        {currentCourse.category === "pdb_saintek" && (
          <div className="bg-teal/10 border border-teal/30 rounded-xl p-4 flex items-start gap-3">
            <div className="p-2 bg-teal/20 text-navy rounded-lg flex-shrink-0 mt-0.5">
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-heading font-bold text-sm brand-gradient bg-clip-text text-transparent mb-1">
                Mata Kuliah PDB Saintek (Terapan Dasar FTMM)
              </h3>
              <p className="text-xs text-navy/80 leading-relaxed">
                Mata kuliah terapan sains dan rekayasa dasar bersama fakultas
                FTMM yang diambil oleh mahasiswa di lingkungan FTMM pada
                Semester 1 dan 2.
              </p>
            </div>
          </div>
        )}

        {currentCourse.category === "prodi" &&
          currentCourse.name.toLowerCase().includes("agama") && (
            <div className="bg-navy/5 border border-navy/15 rounded-xl p-4 flex items-start gap-3">
              <div className="p-2 bg-navy/10 text-navy rounded-lg flex-shrink-0 mt-0.5">
                <BookOpen className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-heading font-bold text-sm brand-gradient bg-clip-text text-transparent mb-1">
                  Mata Kuliah Agama Lanjutan (Kelas Khusus Program Studi{" "}
                  {currentCourse.prodiAbbr})
                </h3>
                <p className="text-xs text-foreground/80 leading-relaxed">
                  Berbeda dengan mata kuliah Agama 1 di semester 1 yang
                  merupakan kelas campur PDB se-UNAIR, mata kuliah Agama 2 ini
                  berfokus pada etika keilmuan dan profesi yang diselenggarakan
                  khusus dalam kelas per program studi.
                </p>
              </div>
            </div>
          )}

        <div className="bg-surface rounded-xl border border-border p-6">
          <h3 className="font-heading font-bold text-lg brand-gradient bg-clip-text text-transparent mb-3">
            Deskripsi Mata Kuliah
          </h3>
          <CourseDescriptionView text={currentCourse.desc} />
          {currentCourse.workload && (
            <div className="mt-5">
              <WorkloadGrid
                workload={currentCourse.workload}
                title="Beban Kuliah"
              />
            </div>
          )}
        </div>

        <div className="bg-surface rounded-xl border border-border p-6">
          <h3 className="font-heading font-bold text-lg brand-gradient bg-clip-text text-transparent mb-5">
            Diagram Alur Prasyarat
          </h3>
          <PrerequisiteDiagram
            course={currentCourse}
            catalog={catalog}
            onSelectCourse={handleSelectCourse}
          />
        </div>
      </div>
    </div>
  )
}
