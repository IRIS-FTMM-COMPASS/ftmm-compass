import { useEffect, useState } from "react"
import { BookOpen, Plus, Search, X } from "lucide-react"
import { cn } from "@/shared/utils"
import { Course } from "@/shared/domain/models"
import { parityOfSemester } from "@/shared/domain/academics"
import { courseReligion } from "@/shared/domain/course"
import { evaluatePrerequisites } from "@/shared/domain/prerequisites"
import { PlacedCourse, courseKey } from "@/features/degree-planner/types"
import ModalShell from "@/shared/ui/course/ModalShell"
import StatusLabel from "@/shared/ui/StatusLabel"

type CreditsFilter = "all" | "2" | "3" | "4" | "gt4"

const CREDITS_OPTIONS: { value: CreditsFilter; label: string }[] = [
  { value: "all", label: "Semua SKS" },
  { value: "2", label: "2 SKS" },
  { value: "3", label: "3 SKS" },
  { value: "4", label: "4 SKS" },
  { value: "gt4", label: ">4 SKS" },
]

interface CoursePickerModalProps {
  pickerSem: number | null
  pickerSearch: string
  setPickerSearch: (q: string) => void
  pickerType: "all" | "Pilihan" | "Wajib"
  setPickerType: (t: "all" | "Pilihan" | "Wajib") => void
  catalog: Course[]
  placedMap: Map<string, number>
  completedKeys?: Set<string>
  onClose: () => void
  onAddCourse: (course: Course) => void
  onOpenCourse: (course: Course) => void
  currentSemesterCourses?: PlacedCourse[]
  allPlan: Record<number, PlacedCourse[]>
  maxSks: number
  activeReligion?: string | null
}

export default function CoursePickerModal({
  pickerSem,
  pickerSearch,
  setPickerSearch,
  pickerType,
  setPickerType,
  catalog,
  placedMap,
  completedKeys,
  onClose,
  onAddCourse,
  onOpenCourse,
  currentSemesterCourses,
  allPlan,
  maxSks,
  activeReligion,
}: CoursePickerModalProps) {
  const [creditsFilter, setCreditsFilter] = useState<CreditsFilter>("all")
  const [prereqWarning, setPrereqWarning] = useState<{
    courseName: string
    names: string[]
  } | null>(null)

  useEffect(() => {
    if (pickerSem !== null) {
      setCreditsFilter("all")
      setPrereqWarning(null)
    }
  }, [pickerSem])

  if (pickerSem === null) return null

  const q = pickerSearch.toLowerCase().trim()

  const plannedSKS = (currentSemesterCourses || [])
    .filter((c) => c.status === "planned" || c.status === "completed")
    .reduce((sum, c) => sum + c.credits, 0)

  const targetParity = parityOfSemester(pickerSem)

  const basePool = catalog.filter((c) => {
    if (c.parity !== targetParity) return false
    if (c.semester > pickerSem) return false

    if (creditsFilter !== "all") {
      const credits = c.credits ?? 0
      if (creditsFilter === "gt4") {
        if (credits <= 4) return false
      } else if (credits !== Number(creditsFilter)) {
        return false
      }
    }

    if (q) {
      const matchName = c.name.toLowerCase().includes(q)
      const matchId = c.id.toLowerCase().includes(q)
      const matchCode = c.code ? c.code.toLowerCase().includes(q) : false
      if (!matchName && !matchId && !matchCode) return false
    }

    return true
  })

  const filtered = basePool
    .filter((c) => (pickerType === "all" ? true : c.type === pickerType))
    .sort((a, b) => a.name.localeCompare(b.name))

  const handleAdd = (course: Course) => {
    const missing = evaluatePrerequisites(course, allPlan, pickerSem).filter(
      (item) => item.status === "missing" || item.status === "warning",
    )
    if (missing.length > 0) {
      setPrereqWarning({
        courseName: course.name,
        names: [...new Set(missing.map((item) => item.node.name))],
      })
      return
    }
    setPrereqWarning(null)
    onAddCourse(course)
  }

  return (
    <ModalShell
      onClose={onClose}
      labelledBy="course-picker-title"
      overlayClassName="bg-navy-dark/60 animate-in fade-in duration-200"
      panelClassName="h-[85vh] max-h-[680px] w-full max-w-2xl overflow-hidden rounded-2xl border border-border bg-surface shadow-2xl animate-in zoom-in-95 duration-200 flex flex-col"
    >
      <div className="flex items-start justify-between gap-3 border-b border-border p-5">
        <div className="min-w-0">
          <h3
            id="course-picker-title"
            className="font-heading text-lg font-bold brand-gradient bg-clip-text text-transparent"
          >
            Tambah Mata Kuliah ke Semester {pickerSem}
          </h3>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <span className="text-sm text-muted">
              Beban SKS semester {pickerSem}:
            </span>
            <StatusLabel variant={plannedSKS > maxSks ? "warning" : "info"}>
              {plannedSKS}/{maxSks} SKS Direncanakan
            </StatusLabel>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="inline-flex min-h-9 min-w-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted transition-colors hover:bg-accent hover:text-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
          aria-label="Tutup modal"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      <div className="space-y-3 border-b border-border p-4">
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
            aria-hidden="true"
          />
          <input
            type="text"
            value={pickerSearch}
            onChange={(e) => {
              setPrereqWarning(null)
              setPickerSearch(e.target.value)
            }}
            placeholder="Cari kode atau nama mata kuliah"
            aria-label="Cari mata kuliah"
            className="min-h-11 w-full rounded-xl border border-border bg-surface py-2 pl-10 pr-9 text-sm text-foreground placeholder:text-muted focus:border-blue-700 focus:outline-none focus:ring-1 focus:ring-blue-700"
            autoFocus
          />
          {pickerSearch && (
            <button
              type="button"
              onClick={() => {
                setPrereqWarning(null)
                setPickerSearch("")
              }}
              className="absolute right-1 top-1/2 inline-flex min-h-9 min-w-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-muted hover:text-navy"
              aria-label="Hapus pencarian"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Filter tipe mata kuliah"
            className="inline-flex rounded-lg border border-border bg-background p-1"
          >
            {(
              [
                { key: "all", label: "Semua Tipe" },
                { key: "Pilihan", label: "Pilihan" },
                { key: "Wajib", label: "Wajib" },
              ] as const
            ).map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setPickerType(t.key)}
                aria-pressed={pickerType === t.key}
                className={cn(
                  "inline-flex min-h-9 items-center justify-center rounded-md px-3 text-xs font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700",
                  pickerType === t.key
                    ? "brand-gradient text-white"
                    : "text-muted hover:bg-accent hover:text-navy",
                )}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div
            role="group"
            aria-label="Filter jumlah SKS"
            className="inline-flex flex-wrap rounded-lg border border-border bg-background p-1"
          >
            {CREDITS_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => setCreditsFilter(option.value)}
                aria-pressed={creditsFilter === option.value}
                className={cn(
                  "inline-flex min-h-9 items-center justify-center rounded-md px-3 text-xs font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700",
                  creditsFilter === option.value
                    ? "brand-gradient text-white"
                    : "text-muted hover:bg-accent hover:text-navy",
                )}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {prereqWarning && (
        <div
          role="alert"
          className="border-b border-warning/30 bg-warning-bg px-4 py-3 text-xs text-warning"
        >
          <p className="font-semibold">Prasyarat belum direncanakan</p>
          <p className="mt-1 leading-relaxed">
            Sebelum mengambil {prereqWarning.courseName}, rencanakan mata kuliah
            prasyarat terlebih dahulu: {prereqWarning.names.join(", ")}.
          </p>
        </div>
      )}

      <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto p-4">
        {filtered.length === 0 ? (
          <div className="flex h-full min-h-44 flex-col items-center justify-center rounded-xl border border-border bg-background p-6 text-center">
            <BookOpen
              className="mb-2 h-8 w-8 text-muted/40"
              aria-hidden="true"
            />
            <p className="text-sm font-medium text-foreground">
              Tidak ada mata kuliah yang cocok
            </p>
            <p className="mt-1 text-xs text-muted">
              Coba ubah kata kunci pencarian atau filter.
            </p>
          </div>
        ) : (
          filtered.map((course) => {
            const placedInSem = placedMap.get(courseKey(course))
            const isCompleted = completedKeys?.has(courseKey(course)) ?? false
            const isAlreadyPlaced = placedInSem !== undefined
            const religion = courseReligion(course)
            const isReligionBlocked = Boolean(
              activeReligion &&
              religion &&
              religion !== "Umum" &&
              religion !== activeReligion,
            )

            return (
              <div
                key={course.id}
                className={cn(
                  "flex items-center justify-between gap-3 rounded-xl border p-3 transition-colors",
                  isAlreadyPlaced
                    ? "border-border/60 bg-background/40 opacity-60"
                    : isReligionBlocked
                      ? "border-border/60 bg-background/40 opacity-55"
                      : "border-border bg-surface hover:border-blue-500/40",
                )}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="shrink-0 font-mono text-xs font-bold text-navy">
                      {course.code || course.id}
                    </span>
                    <button
                      type="button"
                      onClick={() => onOpenCourse(course)}
                      className="min-w-0 truncate rounded text-left text-sm font-semibold text-foreground transition-colors hover:text-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
                    >
                      {course.name}
                    </button>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <StatusLabel variant="neutral">{course.type}</StatusLabel>
                    <StatusLabel variant="neutral">
                      {course.credits} SKS
                    </StatusLabel>
                    {isCompleted && (
                      <StatusLabel variant="success">Lulus</StatusLabel>
                    )}
                    {isReligionBlocked && (
                      <StatusLabel variant="warning">
                        Agama {activeReligion}
                      </StatusLabel>
                    )}
                  </div>
                </div>

                <div className="shrink-0">
                  {isAlreadyPlaced ? (
                    <StatusLabel variant={isCompleted ? "success" : "neutral"}>
                      {isCompleted
                        ? "Sudah lulus"
                        : `Di Semester ${placedInSem}`}
                    </StatusLabel>
                  ) : isReligionBlocked ? (
                    <span
                      title={`Sudah mengambil mata kuliah Agama ${activeReligion}. Maksimal 1 jenis agama per mahasiswa.`}
                    >
                      <StatusLabel variant="neutral">Agama Lain</StatusLabel>
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleAdd(course)}
                      className="inline-flex min-h-9 cursor-pointer items-center justify-center gap-1.5 rounded-full brand-gradient px-4 text-xs font-semibold text-white transition hover:brightness-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      Tambah
                    </button>
                  )}
                </div>
              </div>
            )
          })
        )}
      </div>
    </ModalShell>
  )
}
