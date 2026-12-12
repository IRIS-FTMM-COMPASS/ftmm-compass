import type { DashboardMeResponse } from "@/features/dashboard/dashboardService"
import type { PollingPeriod } from "@/features/polling/pollingService"
import type { AcademicPeriod } from "@/shared/academic-period/academicService"

interface DashboardStatsProps {
  dashboardData: DashboardMeResponse | null
  pollingPeriod: PollingPeriod | null
  period: AcademicPeriod | null
}

export default function DashboardStats({
  dashboardData,
  pollingPeriod,
  period,
}: DashboardStatsProps) {
  return (
    <>
      {dashboardData?.stats?.type === "admin" ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-surface rounded-xl p-5 border border-border flex flex-col relative overflow-hidden group">
            <div className="absolute -right-6 -top-6 w-24 h-24 bg-teal/10 rounded-full blur-2xl group-hover:bg-teal/20 transition-colors" />
            <h3 className="text-muted text-sm font-semibold mb-1.5">
              Mahasiswa Aktif
            </h3>
            <div className="flex items-end gap-2 mt-2">
              <span className="text-4xl font-heading font-bold brand-gradient bg-clip-text text-transparent">
                {dashboardData.stats.total_active_students.toLocaleString(
                  "id-ID",
                )}
              </span>
              <span className="text-muted text-sm mb-1">Mahasiswa</span>
            </div>
            <p className="text-xs text-muted mt-3">
              Tersebar di 5 Program Studi
            </p>
          </div>

          <div className="bg-surface rounded-xl p-5 border border-border flex flex-col relative overflow-hidden group">
            <div className="absolute -right-6 -top-6 w-24 h-24 bg-teal-100 rounded-full blur-2xl group-hover:bg-teal-100 transition-colors" />
            <h3 className="text-muted text-sm font-semibold mb-1.5">
              Dosen Pengajar
            </h3>
            <div className="flex items-end gap-2 mt-2">
              <span className="text-4xl font-heading font-bold brand-gradient bg-clip-text text-transparent">
                {dashboardData.stats.total_lecturers}
              </span>
              <span className="text-muted text-sm mb-1">Dosen</span>
            </div>
            <p className="text-[10px] text-muted mt-3 font-mono">
              Dosen Tetap &amp; LB FTMM
            </p>
          </div>

          <div className="bg-surface rounded-xl p-5 border border-border flex flex-col relative overflow-hidden group">
            <div className="absolute -right-6 -top-6 w-24 h-24 bg-navy-light/10 rounded-full blur-2xl group-hover:bg-navy-light/20 transition-colors" />
            <h3 className="text-muted text-sm font-semibold mb-1.5">
              Kurikulum &amp; MK
            </h3>
            <div className="flex items-end gap-2 mt-2">
              <span className="text-4xl font-heading font-bold brand-gradient bg-clip-text text-transparent">
                {dashboardData.stats.total_courses}
              </span>
              <span className="text-muted text-sm mb-1">Mata Kuliah</span>
            </div>
            <p className="text-xs text-muted mt-3">
              {dashboardData.stats.total_study_programs} Program Studi Aktif
            </p>
          </div>

          <div className="bg-surface rounded-xl p-5 border border-border flex flex-col relative overflow-hidden group">
            <div className="absolute -right-6 -top-6 w-24 h-24 bg-teal-dark/10 rounded-full blur-2xl group-hover:bg-teal-dark/20 transition-colors" />
            <h3 className="text-muted text-sm font-semibold mb-1.5">
              Periode Aktif
            </h3>
            <div className="flex items-end gap-1.5 mt-2">
              <span className="text-2xl font-heading font-bold brand-gradient bg-clip-text text-transparent">
                {pollingPeriod
                  ? `${pollingPeriod.academic_year} ${
                      pollingPeriod.term === "ganjil" ? "Ganjil" : "Genap"
                    }`
                  : "Tidak ada polling aktif"}
              </span>
            </div>
            <p className="text-xs text-muted mt-3">
              Status: {dashboardData.stats.system_status}
            </p>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-surface rounded-xl p-5 border border-border flex flex-col relative overflow-hidden group">
            <div className="absolute -right-6 -top-6 w-24 h-24 bg-teal-light/10 rounded-full blur-2xl group-hover:bg-teal-light/20 transition-colors" />
            <h3 className="text-muted text-sm font-semibold mb-1.5">
              SKS Ditempuh
            </h3>
            <div className="flex items-end gap-2 mt-2">
              <span className="text-4xl font-heading font-bold brand-gradient bg-clip-text text-transparent">
                {dashboardData?.stats?.type === "student"
                  ? dashboardData.stats.sks_completed
                  : "-"}
              </span>
              <span className="text-muted text-sm mb-1">
                /{" "}
                {dashboardData?.stats?.type === "student"
                  ? dashboardData.stats.sks_target
                  : "-"}{" "}
                SKS
              </span>
            </div>
            <div className="w-full bg-border h-1.5 rounded-full mt-3 overflow-hidden">
              <div
                className="bg-teal h-full rounded-full transition-all"
                style={{
                  width: `${
                    dashboardData?.stats?.type === "student"
                      ? dashboardData.stats.completion_percentage
                      : 0
                  }%`,
                }}
              />
            </div>
            <p className="text-xs text-muted mt-1.5">
              {dashboardData?.stats?.type === "student"
                ? `${dashboardData.stats.completion_percentage.toFixed(1)}% selesai`
                : ""}
            </p>
          </div>

          <div className="bg-surface rounded-xl p-5 border border-border flex flex-col relative overflow-hidden group">
            <div className="absolute -right-6 -top-6 w-24 h-24 bg-teal-100 rounded-full blur-2xl group-hover:bg-teal-100 transition-colors" />
            <h3 className="text-muted text-sm font-semibold mb-1.5">
              Semester Aktif
            </h3>
            <div className="flex items-end gap-2 mt-2">
              <span className="text-4xl font-heading font-bold brand-gradient bg-clip-text text-transparent">
                {dashboardData?.stats?.type === "student"
                  ? dashboardData.stats.current_semester
                  : "-"}
              </span>
              <span className="text-muted text-sm mb-1">
                {dashboardData?.stats?.type === "student"
                  ? (period?.term_label ?? "")
                  : ""}
              </span>
            </div>
            <p className="text-xs text-muted mt-3">
              {dashboardData?.stats?.type === "student" &&
                "Status: Mahasiswa Aktif"}
            </p>
          </div>

          <div className="bg-surface rounded-xl p-5 border border-border flex flex-col relative overflow-hidden group">
            <div className="absolute -right-6 -top-6 w-24 h-24 bg-navy-light/5 rounded-full blur-2xl group-hover:bg-navy-light/10 transition-colors" />
            <h3 className="text-muted text-sm font-semibold mb-1.5">
              Direncanakan
            </h3>
            <div className="flex items-end gap-2 mt-2">
              <span className="text-4xl font-heading font-bold brand-gradient bg-clip-text text-transparent">
                {dashboardData?.stats?.type === "student"
                  ? dashboardData.stats.courses_planned
                  : "-"}
              </span>
              <span className="text-muted text-sm mb-1">Mata Kuliah</span>
            </div>
            <p className="text-xs text-muted mt-3">
              Total:{" "}
              {dashboardData?.stats?.type === "student"
                ? dashboardData.stats.sks_planned
                : "-"}{" "}
              SKS
            </p>
          </div>

          <div className="bg-surface rounded-xl p-5 border border-border flex flex-col relative overflow-hidden group">
            <div className="absolute -right-6 -top-6 w-24 h-24 bg-teal/10 rounded-full blur-2xl group-hover:bg-teal/20 transition-colors" />
            <h3 className="text-muted text-sm font-semibold mb-1.5">
              IPK Kumulatif
            </h3>
            <div className="flex items-end gap-1.5 mt-2">
              <span className="text-4xl font-heading font-bold brand-gradient bg-clip-text text-transparent">
                {dashboardData?.stats?.type === "student"
                  ? dashboardData.stats.gpa.toFixed(2)
                  : "-"}
              </span>
              <span className="text-muted text-sm mb-1">/ 4.00</span>
            </div>
            <div className="w-full bg-border h-1.5 rounded-full mt-3 overflow-hidden">
              <div
                className="bg-teal h-full rounded-full"
                style={{
                  width: `${
                    dashboardData?.stats?.type === "student"
                      ? (dashboardData.stats.gpa / 4.0) * 100
                      : 0
                  }%`,
                }}
              />
            </div>
            <p className="text-xs text-muted mt-1.5">
              Predikat:{" "}
              {dashboardData?.stats?.type === "student"
                ? dashboardData.stats.predicate
                : "-"}
            </p>
          </div>
        </div>
      )}
    </>
  )
}
