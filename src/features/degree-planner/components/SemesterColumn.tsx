import React from "react"
import { GripVertical, Lock, X, Plus, BookOpen } from "lucide-react"
import { cn } from "@/shared/utils"
import { Course } from "@/shared/domain/models"
import { BUILDER_COLOR_PALETTE } from "@/features/schedule-builder/builder"
import StatusLabel from "@/shared/ui/StatusLabel"
import {
  PlacedCourse,
  SemesterState,
  isCompleted,
} from "@/features/degree-planner/types"

function coursePalette(course: Pick<PlacedCourse, "code" | "id">): string {
  const key = course.code || course.id
  let hash = 0
  for (let index = 0; index < key.length; index += 1) {
    hash = (hash * 31 + key.charCodeAt(index)) >>> 0
  }
  return BUILDER_COLOR_PALETTE[hash % BUILDER_COLOR_PALETTE.length]
}

interface PlannerCourseCardProps {
  course: PlacedCourse
  sem: number
  idx: number
  isDropTargetTop: boolean
  onDragStart: (
    e: React.DragEvent,
    course: PlacedCourse,
    sem: number,
    idx: number,
  ) => void

  onDragOver: (e: React.DragEvent, sem: number, idx: number) => void
  onDrop: (e: React.DragEvent, sem: number, idx: number) => void
  onDragEnd: () => void
  onDelete: (courseId: string, sem: number) => void
  onSelect: (course: PlacedCourse) => void
}

export function PlannerCourseCard({
  course,

  sem,

  idx,

  isDropTargetTop,

  onDragStart,

  onDragOver,

  onDrop,

  onDragEnd,

  onDelete,

  onSelect,
}: PlannerCourseCardProps) {
  const completed = isCompleted(course)

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={`${course.name} (${course.code || course.id}), ${course.credits} SKS. Klik untuk melihat detail silabus dan prasyarat.`}
      onClick={() => onSelect(course)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault()

          onSelect(course)
        }
      }}
      onDragOver={(e) => onDragOver(e, sem, idx)}
      onDrop={(e) => onDrop(e, sem, idx)}
      className={cn(
        "group relative flex cursor-pointer select-none flex-col gap-2 rounded-xl border p-3 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700/60",
        coursePalette(course),
        !completed && "hover:brightness-95",
        isDropTargetTop && "border-t-2 border-t-teal ring-2 ring-teal/20",
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5">
          <div
            draggable={!completed}
            onDragStart={
              !completed
                ? (e) => {
                    e.stopPropagation()

                    onDragStart(e, course, sem, idx)
                  }
                : undefined
            }
            onDragEnd={(e) => {
              e.stopPropagation()

              onDragEnd()
            }}
            onClick={(e) => e.stopPropagation()}
            className={cn(
              "-ml-1 inline-flex min-h-7 min-w-7 flex-shrink-0 items-center justify-center rounded-full transition-colors",

              completed
                ? "cursor-default text-muted"
                : "cursor-grab text-muted hover:bg-accent hover:text-navy active:cursor-grabbing",
            )}
            title={
              completed
                ? "Mata kuliah sudah lulus (terkunci)"
                : "Tarik titik-titik ini untuk memindahkan mata kuliah"
            }
          >
            {completed ? (
              <Lock className="h-3.5 w-3.5" />
            ) : (
              <GripVertical className="h-4 w-4" />
            )}
          </div>
          <span className="font-mono text-xs font-bold tracking-tight text-navy">
            {course.code || course.id}
          </span>
        </div>

        {!completed && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()

              onDelete(course.id, sem)
            }}
            title="Hapus dari rencana semester"
            aria-label={`Hapus ${course.name} dari semester ${sem}`}
            className="-mr-1 -mt-1 z-10 inline-flex min-h-8 min-w-8 cursor-pointer items-center justify-center rounded-full text-muted transition-colors hover:bg-danger/10 hover:text-danger focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 md:opacity-0 md:group-focus-within:opacity-100 md:group-hover:opacity-100"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      <h5 className="text-sm font-semibold leading-snug text-foreground line-clamp-2">
        {course.name}
      </h5>

      <div className="flex flex-wrap items-center gap-1.5">
        <StatusLabel variant="neutral">{course.type}</StatusLabel>
        <StatusLabel variant="neutral">{course.credits} SKS</StatusLabel>
        {completed && <StatusLabel variant="success">Lulus</StatusLabel>}
      </div>
    </div>
  )
}

interface SemesterColumnProps {
  sem: number
  courses: PlacedCourse[]
  completedCourses?: PlacedCourse[]
  maxSks: number
  state: SemesterState
  dragging: {
    course: PlacedCourse
    fromSem: number | "bank"
    fromIndex?: number
  } | null
  draggingMinSemester?: number

  dropTarget: {
    sem: number
    index: number
  } | null

  onDragOverColumn: (e: React.DragEvent, sem: number) => void
  onDropColumn: (e: React.DragEvent, sem: number) => void
  onDragLeaveColumn: (e: React.DragEvent) => void
  onCardDragStart: (
    e: React.DragEvent,
    course: PlacedCourse,
    sem: number,
    idx: number,
  ) => void

  onCardDragOver: (e: React.DragEvent, sem: number, idx: number) => void
  onCardDrop: (e: React.DragEvent, sem: number, idx: number) => void
  onDragEnd: () => void
  onDeleteCourse: (courseId: string, sem: number) => void
  onOpenManualPicker: (sem: number) => void
  onSelectCourse: (course: PlacedCourse) => void
}

export function SemesterColumn({
  sem,

  courses,

  completedCourses = [],

  maxSks,

  state,

  dragging,

  draggingMinSemester,

  dropTarget,

  onDragOverColumn,

  onDropColumn,

  onDragLeaveColumn,

  onCardDragStart,

  onCardDragOver,

  onCardDrop,

  onDragEnd,

  onDeleteCourse,

  onOpenManualPicker,

  onSelectCourse,
}: SemesterColumnProps) {
  const totalSKS = [...completedCourses, ...courses].reduce(
    (acc, c) => acc + c.credits,

    0,
  )

  return (
    <div
      className={cn(
        "w-full min-w-0 md:w-[224px] lg:w-[256px] rounded-xl flex flex-col flex-shrink-0 border transition-all duration-150",

        state === "idle" && "bg-background border-border",

        state === "valid-hover" &&
          "bg-teal/5 border-teal ring-2 ring-teal/25 shadow-lg",

        state === "invalid" && "bg-foreground/3 border-border/70 opacity-55",

        state === "invalid-hover" && "bg-danger/5 border-danger/40",
      )}
      onDragOver={(e) => onDragOverColumn(e, sem)}
      onDrop={(e) => onDropColumn(e, sem)}
      onDragLeave={onDragLeaveColumn}
    >
      <div
        className={cn(
          "p-3 border-b rounded-t-xl flex justify-between items-center gap-2 transition-colors",

          state === "valid-hover"
            ? "bg-teal/10 border-teal/30"
            : "bg-surface border-border",
        )}
      >
        <h4 className="font-heading font-bold brand-gradient bg-clip-text text-transparent text-sm">
          Semester {sem}
        </h4>
        <StatusLabel variant={totalSKS > maxSks ? "warning" : "neutral"}>
          {totalSKS}/{maxSks} SKS
        </StatusLabel>
      </div>

      {(state === "invalid" || state === "invalid-hover") && dragging && (
        <div
          className={cn(
            "mx-2 mt-2 rounded-lg px-3 py-2 text-xs font-medium",

            state === "invalid-hover"
              ? "bg-danger-bg text-danger"
              : "bg-background text-muted",
          )}
        >
          {(() => {
            const minSemester = draggingMinSemester ?? dragging.course.semester
            if (sem < minSemester) {
              return `Mata kuliah ini baru tersedia mulai semester ${minSemester}, jadi belum dapat ditempatkan di semester ${sem}.`
            }
            return dragging.course.parity === "odd"
              ? `Mata kuliah ini hanya dapat ditempatkan di semester ganjil (1, 3, 5, 7)${
                  minSemester > 1 ? ` mulai semester ${minSemester}` : ""
                }.`
              : `Mata kuliah ini hanya dapat ditempatkan di semester genap (2, 4, 6, 8)${
                  minSemester > 1 ? ` mulai semester ${minSemester}` : ""
                }.`
          })()}
        </div>
      )}

      {(completedCourses.length > 0 || courses.length > 0) && (
        <div className="grid grid-cols-1 gap-2 p-3 sm:grid-cols-2 md:flex md:flex-col">
          {completedCourses.map((course) => (
            <PlannerCourseCard
              key={course.id}
              course={course}
              sem={sem}
              idx={0}
              isDropTargetTop={false}
              onDragStart={onCardDragStart}
              onDragOver={onCardDragOver}
              onDrop={onCardDrop}
              onDragEnd={onDragEnd}
              onDelete={onDeleteCourse}
              onSelect={onSelectCourse}
            />
          ))}

          {courses.map((course, idx) => (
            <PlannerCourseCard
              key={course.id}
              course={course}
              sem={sem}
              idx={idx}
              isDropTargetTop={
                dropTarget?.sem === sem && dropTarget?.index === idx
              }
              onDragStart={onCardDragStart}
              onDragOver={onCardDragOver}
              onDrop={onCardDrop}
              onDragEnd={onDragEnd}
              onDelete={onDeleteCourse}
              onSelect={onSelectCourse}
            />
          ))}
        </div>
      )}

      <div className="flex-shrink-0 rounded-b-xl p-3">
        <button
          type="button"
          onClick={() => onOpenManualPicker(sem)}
          className="flex min-h-9 w-full cursor-pointer items-center justify-center gap-1.5 rounded-full border border-border bg-surface text-xs font-semibold text-navy transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
        >
          <Plus className="h-3.5 w-3.5" />
          Tambah Mata Kuliah
        </button>
      </div>
    </div>
  )
}

interface ElectiveCourseBankProps {
  pendingCourses: Course[]
  onDragStartBank: (e: React.DragEvent, course: PlacedCourse) => void
  onDragEnd: () => void
  onSelectCourse?: (course: PlacedCourse) => void
}

export function ElectiveCourseBank({
  pendingCourses,

  onDragStartBank,

  onDragEnd,

  onSelectCourse,
}: ElectiveCourseBankProps) {
  const pilihanPending = pendingCourses.filter((c) => c.type === "Pilihan")

  if (pilihanPending.length === 0) return null

  return (
    <div className="border-t border-border pt-4 mt-3 flex-shrink-0">
      <div className="flex items-center gap-3 mb-3">
        <BookOpen className="w-4 h-4 text-navy" />
        <h4 className="font-heading font-bold text-sm brand-gradient bg-clip-text text-transparent">
          Bank Matkul Pilihan
        </h4>
        <span className="text-xs font-mono text-muted bg-background border border-border px-2 py-0.5 rounded">
          {pilihanPending.length} matkul
        </span>
        <p className="text-xs text-muted">(Tarik ke semester yang sesuai)</p>
      </div>
      <div className="grid grid-cols-1 gap-3 pb-2 sm:flex sm:gap-3 sm:overflow-x-auto">
        {pilihanPending.map((course) => (
          <div
            key={course.id}
            role="button"
            tabIndex={0}
            aria-label={`Lihat detail ${course.code || course.name}`}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault()

                onSelectCourse?.({
                  ...course,

                  status: "planned",
                } as PlacedCourse)
              }
            }}
            onClick={() =>
              onSelectCourse?.({
                ...course,

                status: "planned",
              } as PlacedCourse)
            }
            className={cn(
              coursePalette(course),
              "rounded-xl border p-3 cursor-pointer w-full sm:w-[196px] sm:flex-shrink-0 group hover:brightness-95 transition-all select-none focus-visible:ring-2 focus-visible:ring-blue-700",
            )}
          >
            <div className="flex items-start justify-between mb-1">
              <span className="font-mono text-[10px] font-bold text-navy">
                {course.code || course.id}
              </span>
              <div
                draggable
                onDragStart={(e) => {
                  e.stopPropagation()

                  onDragStartBank(e, {
                    ...course,

                    status: "planned",
                  } as PlacedCourse)
                }}
                onDragEnd={(e) => {
                  e.stopPropagation()

                  onDragEnd()
                }}
                onClick={(e) => e.stopPropagation()}
                className="min-h-11 min-w-11 flex items-center justify-center -m-1 rounded hover:bg-navy/10 text-muted hover:text-navy transition-all cursor-grab active:cursor-grabbing"
                title="Tarik untuk memindahkan ke semester"
              >
                <GripVertical className="w-3.5 h-3.5" />
              </div>
            </div>
            <h5 className="font-medium text-xs text-navy leading-tight">
              {course.name}
            </h5>
            <div className="flex items-center gap-2 mt-2">
              <span className="text-[10px] text-muted">
                {course.credits} SKS
              </span>
              <span
                className={cn(
                  "text-[9px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded-full ml-auto",

                  course.parity === "odd"
                    ? "bg-teal/10 text-navy"
                    : "bg-teal-100 text-navy",
                )}
              >
                {course.parity === "odd" ? "Ganjil" : "Genap"}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
