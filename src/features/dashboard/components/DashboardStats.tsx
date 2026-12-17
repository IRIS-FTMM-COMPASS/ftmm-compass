import type { DashboardMeResponse } from "@/features/dashboard/dashboardService"
import type { PollingPeriod } from "@/features/polling/pollingService"
import type { AcademicPeriod } from "@/shared/academic-period/academicService"

interface DashboardStatsProps {
  dashboardData: DashboardMeResponse | null
  pollingPeriod: PollingPeriod | null
  period: AcademicPeriod | null
}

const TARGET_SEMESTER = 8

export default function DashboardStats({
  dashboardData,

  pollingPeriod,

  period,
}: DashboardStatsProps) {
  const currentSemester =
    dashboardData?.stats?.type === "student"
      ? dashboardData.stats.current_semester
      : null
  const semesterProgress =
    currentSemester !== null
      ? Math.min(100, Math.max(0, (currentSemester / TARGET_SEMESTER) * 100))
      : 0

  return (
    <>
      {dashboardData?.stats?.type === "admin" ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-surface rounded-xl p-5 border border-border flex flex-col relative overflow-hidden group">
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
            <h3 className="text-muted text-sm font-semibold mb-1.5">
              Dosen Pengajar
            </h3>
            <div className="flex items-end gap-2 mt-2">
              <span className="text-4xl font-heading font-bold brand-gradient bg-clip-text text-transparent">
                {dashboardData.stats.total_lecturers}
              </span>
              <span className="text-muted text-sm mb-1">Dosen</span>
            </div>
            <p className="text-xs text-muted mt-3">Dosen Tetap &amp; LB FTMM</p>
          </div>

          <div className="bg-surface rounded-xl p-5 border border-border flex flex-col relative overflow-hidden group">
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
            <h3 className="text-muted text-sm font-semibold mb-1.5">
              Periode Aktif
            </h3>
            <div className="flex items-end gap-1.5 mt-2">
              <span className="text-2xl font-heading font-bold brand-gradient bg-clip-text text-transparent">
                {pollingPeriod
                  ? `${pollingPeriod.academic_year} ${
                      pollingPeriod.term === "ganjil" ? "Ganjil" : "Genap"
                    }`
                  : "Tidak ada survei aktif"}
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
            <h3 className="text-muted text-sm font-semibold mb-1.5">
              Semester Aktif
            </h3>
            <div className="flex items-end gap-2 mt-2">
              <span className="text-xl sm:text-4xl font-heading font-bold brand-gradient bg-clip-text text-transparent whitespace-nowrap">
                {currentSemester !== null ? `Semester ${currentSemester}` : "-"}
              </span>
            </div>
            <div
              className="w-full bg-border h-1.5 rounded-full mt-3 overflow-hidden"
              role="progressbar"
              aria-label="Progres menuju 8 semester"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(semesterProgress)}
            >
              <div
                className="bg-teal h-full rounded-full transition-all"
                style={{ width: `${semesterProgress}%` }}
              />
            </div>
            <p className="text-xs text-muted mt-1.5">
              {currentSemester !== null
                ? `${semesterProgress.toFixed(1)}% menuju ${TARGET_SEMESTER} semester`
                : ""}
            </p>
            <p className="text-xs text-muted mt-0.5">
              {currentSemester !== null &&
                `Tahun Ajaran ${period?.academic_year ?? "—"}`}
            </p>
          </div>

          <div className="bg-surface rounded-xl p-5 border border-border flex flex-col relative overflow-hidden group">
            <h3 className="text-muted text-sm font-semibold mb-1.5">
              Indeks Prestasi Semester (IPS)
            </h3>
            <div className="flex items-end gap-1.5 mt-2">
              <span className="text-4xl font-heading font-bold brand-gradient bg-clip-text text-transparent">
                {dashboardData?.stats?.type === "student"
                  ? dashboardData.stats.ips.toFixed(2)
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
                      ? (dashboardData.stats.ips / 4.0) * 100
                      : 0
                  }%`,
                }}
              />
            </div>
            <p className="text-xs text-muted mt-1.5">
              Batas SKS semester berikutnya:{" "}
              {dashboardData?.stats?.type === "student"
                ? `${dashboardData.stats.maks_sks_per_semester} SKS`
                : "-"}
            </p>
          </div>

          <div className="bg-surface rounded-xl p-5 border border-border flex flex-col relative overflow-hidden group">
            <h3 className="text-muted text-sm font-semibold mb-1.5">
              Indeks Prestasi Kumulatif (IPK)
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
