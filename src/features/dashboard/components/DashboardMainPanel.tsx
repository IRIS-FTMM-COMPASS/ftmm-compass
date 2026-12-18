import { AlertTriangle } from "lucide-react"
import type { DashboardMeResponse } from "@/features/dashboard/dashboardService"
import TimetableGrid from "@/shared/timetable/TimetableGrid"
import { TIMETABLE_DAYS, type ScheduleItem } from "@/shared/domain/models"

interface DashboardMainPanelProps {
  dashboardData: DashboardMeResponse | null
  displayedSchedule: ScheduleItem[]
  hasConflict: boolean
  onNavigate: (page: string) => void
}

export default function DashboardMainPanel({
  dashboardData,

  displayedSchedule,

  hasConflict,

  onNavigate,
}: DashboardMainPanelProps) {
  const isLecturer = dashboardData?.stats?.type === "lecturer"
  return (
    <div className="bg-surface rounded-xl border border-border overflow-hidden">
      <div className="p-5 border-b border-border flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <h3 className="font-heading font-bold text-lg brand-gradient bg-clip-text text-transparent">
            {isLecturer
              ? "Jadwal Mengajar Dosen Minggu Ini"
              : "Jadwal Perkuliahan"}
          </h3>
          {hasConflict && (
            <span className="flex items-center gap-1 text-xs font-medium text-danger bg-danger/8 px-2 py-0.5 rounded-full border border-danger/20">
              <AlertTriangle className="w-3 h-3" /> Bentrok
            </span>
          )}
        </div>
      </div>

      <div className="p-4">
        {!isLecturer && displayedSchedule.length === 0 ? (
          <div
            role="status"
            className="flex min-h-[200px] items-center justify-center rounded-xl border border-dashed border-border bg-background px-6 py-10 text-center"
          >
            <p className="max-w-md text-sm leading-relaxed text-muted">
              Aktifkan jadwal di{" "}
              <button
                type="button"
                onClick={() => onNavigate("schedule-builder")}
                className="cursor-pointer rounded-sm font-semibold text-navy underline underline-offset-4 transition-colors hover:text-navy-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Schedule Builder
              </button>{" "}
              untuk menampilkan jadwal.
            </p>
          </div>
        ) : (
          <TimetableGrid
            schedule={displayedSchedule}
            days={TIMETABLE_DAYS}
            showActions={false}
            internalScroll={false}
            onNavigate={onNavigate}
          />
        )}
      </div>
    </div>
  )
}
