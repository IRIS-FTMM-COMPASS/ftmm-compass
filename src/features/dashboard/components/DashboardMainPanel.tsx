import { AlertTriangle } from "lucide-react"
import type { AuthUser } from "@/features/auth/authService"
import type { DashboardMeResponse } from "@/features/dashboard/dashboardService"
import TimetableGrid from "@/shared/timetable/TimetableGrid"
import StatusLabel from "@/shared/ui/StatusLabel"
import { TIMETABLE_DAYS, type ScheduleItem } from "@/shared/domain/models"

interface DashboardMainPanelProps {
  user: AuthUser | null
  dashboardData: DashboardMeResponse | null
  displayedSchedule: ScheduleItem[]
  hasConflict: boolean
  onNavigate: (page: string) => void
}

export default function DashboardMainPanel({
  user,

  dashboardData,

  displayedSchedule,

  hasConflict,

  onNavigate,
}: DashboardMainPanelProps) {
  return (
    <>
      {user?.role === "admin" ? (
        <section className="bg-surface rounded-xl border border-border p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h3 className="font-heading font-bold text-lg brand-gradient bg-clip-text text-transparent">
                Monitoring Operasional &amp; Layanan Akademik FTMM
              </h3>
              <p className="mt-1 max-w-2xl text-xs text-muted">
                Status infrastruktur basis data kurikulum, gateway dual-tier,
                dan kesiapan sistem 5 program studi.
              </p>
            </div>
            <StatusLabel variant="success">
              {dashboardData?.stats.type === "admin"
                ? dashboardData.stats.system_status
                : "Status tidak tersedia"}
            </StatusLabel>
          </div>
        </section>
      ) : (
        <div className="bg-surface rounded-xl border border-border overflow-hidden">
          <div className="p-5 border-b border-border flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <h3 className="font-heading font-bold text-lg brand-gradient bg-clip-text text-transparent">
                {dashboardData?.stats?.type === "lecturer"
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
            <TimetableGrid
              schedule={displayedSchedule}
              days={TIMETABLE_DAYS}
              showActions={false}
              internalScroll={false}
              onNavigate={onNavigate}
            />
          </div>
        </div>
      )}
    </>
  )
}
