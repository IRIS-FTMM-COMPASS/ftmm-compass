import { useState } from "react"
import { cn } from "@/shared/utils"
import ClassDetailDialog from "./ClassDetailDialog"
import type {
  BoardClassItem,
  BoardClassProgram,
  BoardConflictItem,
} from "../schedulingService"
import { BUILDER_COLOR_PALETTE } from "@/features/schedule-builder/builder"

const DAYS = [
  { day: 1, label: "Senin" },

  { day: 2, label: "Selasa" },

  { day: 3, label: "Rabu" },

  { day: 4, label: "Kamis" },

  { day: 5, label: "Jumat" },
] as const

const START_HOUR = 7

const END_HOUR = 17

const CONFLICT_KIND_LABEL: Record<BoardConflictItem["kind"], string> = {
  lecturer: "Dosen",

  room: "Ruangan",
}

export const LINTAS_PRODI_FILTER = "__lintas_prodi__"

function clockLabel(hour: number): string {
  return `${String(hour).padStart(2, "0")}.00`
}

const JAM_KE = [
  { ke: 1, pukul: "07.00-07.50" },
  { ke: 2, pukul: "07.50-08.40" },
  { ke: 3, pukul: "08.50-09.40" },
  { ke: 4, pukul: "09.40-10.30" },
  { ke: 5, pukul: "10.40-11.30" },
  { ke: 6, pukul: "11.30-12.20" },
  { ke: 7, pukul: "13.00-13.50" },
  { ke: 8, pukul: "13.50-14.40" },
  { ke: 9, pukul: "14.50-15.40" },
  { ke: 10, pukul: "15.40-16.30" },
  { ke: 11, pukul: "16.40-17.30" },
  { ke: 12, pukul: "17.30-18.20" },
] as const

function slotLabel(hour: number): string {
  return (
    JAM_KE[hour - START_HOUR]?.pukul ??
    `${clockLabel(hour)}-${clockLabel(hour + 1)}`
  )
}

function conflictFallbackLabel(conflict: BoardConflictItem): string {
  const object = conflict.object_label || CONFLICT_KIND_LABEL[conflict.kind]

  const day = conflict.day_name || `Hari ${conflict.day_of_week}`

  return `Bentrok ${object}: ${conflict.class_section_a_label} dengan ${conflict.class_section_b_label}, ${day} ${clockLabel(conflict.start_hour)}-${clockLabel(conflict.end_hour)}`
}

export function conflictMarkerLabel(conflict: BoardConflictItem): string {
  return conflict.label || conflictFallbackLabel(conflict)
}

export function conflictKindLabel(kind: BoardConflictItem["kind"]): string {
  return CONFLICT_KIND_LABEL[kind]
}

function programsFor(item: BoardClassItem): BoardClassProgram[] {
  if (item.programs.length > 0) return item.programs

  return [
    {
      study_program_id: item.study_program_id,

      study_program_code: item.study_program_code,

      study_program_name:
        item.study_program_name || "Nama program studi tidak tersedia",

      state: item.state,

      label: item.state,
    },
  ]
}

function programNamesFor(item: BoardClassItem): string {
  return programsFor(item)
    .map(
      (program) =>
        `${program.study_program_code} ${program.study_program_name}`,
    )

    .join(", ")
}

function matchesProgramId(item: BoardClassItem, programId: string): boolean {
  return programsFor(item).some(
    (program) => program.study_program_id === programId,
  )
}

export interface BoardGridProps {
  classes: BoardClassItem[]
  conflicts?: BoardConflictItem[]
  selectedProgramId?: string | null
  mineOnly?: boolean
  assignedLecturerId?: string | null
  highlightProgramId?: string | null
  showConflictIndicators?: boolean
  canEditClass?: (item: BoardClassItem) => boolean
  onEditClass?: (item: BoardClassItem) => void
  className?: string
}

export default function BoardGrid({
  classes,

  conflicts = [],

  selectedProgramId = null,

  mineOnly = false,

  assignedLecturerId = null,

  highlightProgramId = null,

  showConflictIndicators = true,

  canEditClass,

  onEditClass,

  className,
}: BoardGridProps) {
  const visibleClasses = classes.filter((item) => {
    const matchesSelectedProgram = selectedProgramId
      ? selectedProgramId === LINTAS_PRODI_FILTER
        ? item.programs.length > 1
        : item.programs.some(
            (program) => program.study_program_id === selectedProgramId,
          ) ||
          (!item.programs.length && item.study_program_id === selectedProgramId)
      : true

    const matchesLecturer =
      !mineOnly ||
      (assignedLecturerId !== null &&
        item.assigned_lecturer_id === assignedLecturerId)

    return matchesSelectedProgram && matchesLecturer
  })

  const visibleIds = new Set(
    visibleClasses.map((item) => item.class_section_id),
  )

  const conflictsBySection = new Map<string, BoardConflictItem[]>()

  if (showConflictIndicators) {
    conflicts.forEach((conflict) => {
      const sectionIds = [
        conflict.class_section_a_id,

        conflict.class_section_b_id,
      ].filter((id) => visibleIds.has(id))

      sectionIds.forEach((id) => {
        const sectionConflicts = conflictsBySection.get(id) ?? []

        sectionConflicts.push(conflict)

        conflictsBySection.set(id, sectionConflicts)
      })
    })
  }

  const [dialogItem, setDialogItem] = useState<BoardClassItem | null>(null)

  const roomKeys = Array.from(
    new Set(visibleClasses.map((item) => item.room_code ?? "__no_room__")),
  ).sort()

  const maxEndHour = visibleClasses.reduce(
    (max, item) => Math.max(max, item.end_hour),
    END_HOUR,
  )

  const slotCount = Math.min(
    JAM_KE.length,
    Math.max(END_HOUR - START_HOUR, maxEndHour - START_HOUR),
  )

  const hourRows = Array.from(
    { length: slotCount },
    (_, index) => START_HOUR + index,
  )

  const courseColor = new Map<string, string>()
  Array.from(new Set(visibleClasses.map((item) => item.course_id)))
    .sort()
    .forEach((courseId, index) => {
      courseColor.set(
        courseId,
        BUILDER_COLOR_PALETTE[index % BUILDER_COLOR_PALETTE.length],
      )
    })

  return (
    <section
      aria-labelledby="board-grid-title"
      className={cn("space-y-6", className)}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3
          id="board-grid-title"
          className="font-heading text-base font-bold brand-gradient bg-clip-text text-transparent"
        >
          Papan Jadwal Fakultas
        </h3>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11px] text-muted">
          {highlightProgramId ? (
            <>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-3 w-3 rounded-sm border border-teal/40 bg-teal/20" />
                MK Prodi Anda
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-3 w-3 rounded-sm border border-border bg-gray-50" />
                MK Prodi Lain
              </span>
            </>
          ) : (
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-sm border border-navy/25 bg-accent" />
              Terjadwal
            </span>
          )}
          {showConflictIndicators && (
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-sm border border-danger/40 bg-danger/10" />
              Bentrok
            </span>
          )}
        </div>
      </div>

      {visibleClasses.length === 0 && (
        <p
          role="status"
          className="rounded-lg border border-border bg-background px-3 py-2 text-xs text-muted"
        >
          {mineOnly
            ? "Tidak ada kelas yang ditugaskan kepada Anda pada filter ini."
            : "Belum ada kelas yang ditempatkan pada filter ini."}
        </p>
      )}

      {DAYS.map((day) => {
        const covered = new Set<string>()
        const dayClasses = visibleClasses.filter(
          (item) => item.day_of_week === day.day,
        )
        if (dayClasses.length === 0) return null
        return (
          <div key={day.day} className="space-y-2">
            <h4 className="text-center font-heading text-sm font-bold uppercase tracking-wide text-foreground">
              {day.label}
            </h4>
            <div
              role="region"
              aria-label={`Papan jadwal ${day.label}, geser horizontal untuk melihat semua ruangan`}
              tabIndex={0}
              className="overflow-x-auto rounded-xl border border-border bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
            >
              <table className="w-full min-w-[56rem] border-collapse text-left text-xs">
                <thead>
                  <tr className="bg-background">
                    <th
                      scope="col"
                      className="w-16 border-b border-r border-border px-2 py-2 text-center font-heading text-xs font-semibold text-foreground"
                    >
                      Jam ke
                    </th>
                    <th
                      scope="col"
                      className="w-28 border-b border-r border-border px-2 py-2 text-center font-heading text-xs font-semibold text-foreground"
                    >
                      Pukul
                    </th>
                    {roomKeys.map((roomKey) => (
                      <th
                        key={roomKey}
                        scope="col"
                        className="border-b border-l border-border px-2 py-2 text-center font-heading text-xs font-semibold text-foreground"
                      >
                        {roomKey === "__no_room__" ? "Tanpa ruangan" : roomKey}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {hourRows.map((hour) => (
                    <tr key={hour}>
                      <th
                        scope="row"
                        className="w-16 border-b border-r border-border px-2 py-1 text-center font-mono text-[11px] font-semibold text-muted"
                      >
                        {hour - START_HOUR + 1}
                      </th>
                      <td className="h-12 w-28 whitespace-nowrap border-b border-r border-border px-2 py-1 text-center font-mono text-[11px] text-muted">
                        {slotLabel(hour)}
                      </td>
                      {roomKeys.map((roomKey) => {
                        const cellKey = `${roomKey}-${hour}`
                        if (covered.has(cellKey)) return null
                        const starting = dayClasses
                          .filter(
                            (item) =>
                              (item.room_code ?? "__no_room__") === roomKey &&
                              item.start_hour === hour,
                          )
                          .sort((a, b) =>
                            a.section_code.localeCompare(b.section_code),
                          )
                        const item = starting[0]
                        if (!item) {
                          return (
                            <td
                              key={roomKey}
                              className="h-12 border-b border-l border-border"
                            />
                          )
                        }
                        const duration = Math.max(
                          1,
                          Math.min(item.end_hour, maxEndHour) - hour,
                        )
                        for (let offset = 1; offset < duration; offset += 1) {
                          covered.add(`${roomKey}-${hour + offset}`)
                        }
                        const itemConflicts = showConflictIndicators
                          ? (conflictsBySection.get(item.class_section_id) ??
                            [])
                          : []
                        const isConflict = itemConflicts.length > 0
                        const extra = starting.length - 1
                        const isHighlighted =
                          highlightProgramId === null ||
                          matchesProgramId(item, highlightProgramId)
                        const cellTone =
                          highlightProgramId !== null
                            ? isHighlighted
                              ? "bg-teal/20"
                              : "bg-gray-50"
                            : (courseColor.get(item.course_id) ?? "bg-surface")
                        return (
                          <td
                            key={roomKey}
                            rowSpan={duration}
                            className={cn(
                              "border-b border-l border-border p-1 align-top",
                              isConflict
                                ? "border-danger/50 bg-danger-bg"
                                : cellTone,
                            )}
                          >
                            <button
                              type="button"
                              onClick={() => setDialogItem(item)}
                              aria-haspopup="dialog"
                              aria-label={`${item.course_code} ${item.course_name}, kelas ${item.section_code}. Tampilkan detail kelas`}
                              title={`${item.course_code}, ${item.course_name}, ${programNamesFor(item)}`}
                              className="block h-full w-full rounded-sm px-1 py-0.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
                            >
                              <span
                                className={cn(
                                  "block text-[11px] font-semibold leading-tight",
                                  isHighlighted ? "text-navy" : "text-muted",
                                )}
                              >
                                {item.course_name}
                              </span>
                              <span
                                className={cn(
                                  "mt-0.5 block text-[10px] leading-tight",
                                  isHighlighted ? "text-navy/75" : "text-muted",
                                )}
                              >
                                {item.section_code},{" "}
                                {item.room_code ?? "Tanpa ruangan"}
                              </span>
                              {showConflictIndicators && extra > 0 && (
                                <span className="block text-[10px] font-semibold text-danger">
                                  +{extra} kelas bentrok
                                </span>
                              )}
                            </button>
                          </td>
                        )
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )
      })}

      {dialogItem && (
        <ClassDetailDialog
          item={dialogItem}
          conflicts={
            showConflictIndicators
              ? (conflictsBySection.get(dialogItem.class_section_id) ?? [])
              : []
          }
          canEdit={canEditClass?.(dialogItem) ?? false}
          onEdit={onEditClass}
          onClose={() => setDialogItem(null)}
        />
      )}
    </section>
  )
}
