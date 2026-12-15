import { useState } from "react"
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronRight,
  Download,
  Filter,
  Flame,
  Sparkles,
} from "lucide-react"
import StatusLabel from "@/shared/ui/StatusLabel"
import type { AuthUser } from "@/features/auth/authService"
import type {
  CourseDemandItem,
  DemandAnalyticsResponse,
  PollingPeriod,
  StudentVote,
} from "@/features/polling/pollingService"

interface PollingPanelProps {
  user: AuthUser | null
  studentVotes: StudentVote[]
  pollingPeriod: PollingPeriod | null
  onNavigate: (page: string) => void
  selectedProdi: string
  setSelectedProdi: (value: string) => void
  items: CourseDemandItem[]
  demandAnalytics: DemandAnalyticsResponse | undefined
  isLoadingAnalytics: boolean
  handleExportCSV: () => void
}

export default function PollingPanel({
  user,

  studentVotes,

  pollingPeriod,

  onNavigate,

  selectedProdi,

  setSelectedProdi,

  items,

  demandAnalytics,

  isLoadingAnalytics,

  handleExportCSV,
}: PollingPanelProps) {
  const isProgramCoordinator =
    user?.role === "lecturer" && Boolean(user?.is_program_coordinator)

  type SortKey = "semester" | "total_votes" | "priority_1_votes"
  const [sortKey, setSortKey] = useState<SortKey | null>(null)
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc")
  const sortedItems = sortKey
    ? [...items].sort((a, b) => {
        const diff = a[sortKey] - b[sortKey]
        return sortDir === "asc" ? diff : -diff
      })
    : items

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((previous) => (previous === "asc" ? "desc" : "asc"))
      return
    }
    setSortKey(key)
    setSortDir(key === "semester" ? "asc" : "desc")
  }

  const sortButton = (key: SortKey, label: string) => (
    <button
      type="button"
      onClick={() => handleSort(key)}
      aria-label={`Urutkan berdasarkan ${label}`}
      className="inline-flex cursor-pointer items-center gap-1 font-semibold uppercase hover:text-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      {label}
      {sortKey === key ? (
        sortDir === "asc" ? (
          <ArrowUp className="h-3 w-3" aria-hidden="true" />
        ) : (
          <ArrowDown className="h-3 w-3" aria-hidden="true" />
        )
      ) : (
        <ArrowUpDown className="h-3 w-3 opacity-50" aria-hidden="true" />
      )}
    </button>
  )

  return (
    <>
      {user?.role === "student" ? (
        <div className="bg-surface rounded-xl border border-border overflow-hidden space-y-4 p-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-border/70 pb-4">
            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-xl bg-teal-100 text-navy flex-shrink-0">
                <Sparkles className="w-5 h-5 text-teal-700" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="font-heading font-bold text-lg brand-gradient bg-clip-text text-transparent">
                    Status Partisipasi Polling Pre-KRS Saya
                  </h3>
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-teal-100 text-navy border border-teal-500/40">
                    {pollingPeriod
                      ? `Semester ${
                          pollingPeriod.term === "genap" ? "Genap" : "Ganjil"
                        } ${pollingPeriod.academic_year}`
                      : "Periode belum tersedia"}
                  </span>
                </div>
                <p className="text-xs text-muted mt-0.5">
                  {pollingPeriod
                    ? `Pilihlah hingga ${pollingPeriod.max_votes_per_student} mata kuliah pilihan untuk menentukan pembukaan kelas pada semester mendatang.`
                    : "Periode polling belum tersedia."}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onNavigate("course-finder")}
              className="min-h-9 min-w-11 px-4 rounded-full bg-navy-light hover:bg-navy text-white text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs self-start md:self-center"
            >
              <span>Pilih MK di Course Finder</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {studentVotes.length === 0 ? (
            <div className="p-6 rounded-xl bg-background border border-dashed border-border text-center space-y-2">
              <p className="text-sm font-semibold text-foreground">
                Anda belum memilih mata kuliah pilihan pada periode ini.
              </p>
              <p className="text-xs text-muted max-w-md mx-auto">
                Partisipasi voting Anda sangat penting agar Program Studi dapat
                mengakomodasi kuota dan membuka kelas paralel yang Anda
                butuhkan.
              </p>
              <button
                type="button"
                onClick={() => onNavigate("course-finder")}
                className="mt-2 inline-flex items-center gap-1.5 min-h-9 min-w-11 px-4 rounded-full bg-teal-100 hover:bg-teal-100 text-navy border border-teal-500/40 text-xs font-semibold transition-colors cursor-pointer"
              >
                Mulai Memilih MK Pilihan
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs text-muted">
                <span>
                  Mata Kuliah Pilihan yang Anda Prioritaskan (
                  {studentVotes.length}/
                  {pollingPeriod?.max_votes_per_student || 3}):
                </span>
                <span className="font-mono text-[11px] text-teal-dark font-medium">
                  Tersimpan di Akun Anda
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {studentVotes.map((v) => (
                  <div
                    key={v.vote_id || v.course_id}
                    className="p-4 rounded-xl bg-background border border-border space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-teal-100 text-navy border border-teal-500/40">
                        Prioritas {v.priority}
                      </span>
                      <span className="font-mono text-xs font-bold text-navy">
                        {v.course_code || v.course_id}
                      </span>
                    </div>
                    <p className="text-xs font-semibold text-navy line-clamp-2">
                      {v.course_name || v.course_id}
                    </p>
                    <p className="text-[10px] text-muted font-mono">
                      Waktu Vote:{" "}
                      {new Date(v.created_at).toLocaleDateString("id-ID", {
                        day: "numeric",

                        month: "short",

                        year: "numeric",
                      })}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="bg-surface rounded-xl border border-border overflow-hidden space-y-4 p-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-border/70 pb-4">
            <div className="flex items-start gap-3">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="font-heading font-bold text-lg brand-gradient bg-clip-text text-transparent">
                    Rekap Analitik Peminatan MK Pilihan (Pre-KRS)
                  </h3>
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-teal-100 text-navy border border-teal-500/40">
                    {pollingPeriod
                      ? `Semester ${
                          pollingPeriod.term === "genap" ? "Genap" : "Ganjil"
                        } ${pollingPeriod.academic_year}`
                      : "Periode belum tersedia"}
                  </span>
                </div>
                <p className="text-xs text-muted mt-0.5">
                  Monitoring kuota real-time dan proyeksi pembukaan kelas untuk
                  PJ Prodi &amp; Admin FTMM UNAIR.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 self-start md:self-center">
              {!isProgramCoordinator && (
                <div className="relative">
                  <select
                    value={selectedProdi}
                    onChange={(e) => setSelectedProdi(e.target.value)}
                    className="h-11 pl-8 pr-8 rounded-lg border border-border bg-background text-xs font-semibold text-foreground hover:border-cyan-500 focus:border-blue-700 focus:ring-1 focus:ring-blue-700 outline-hidden cursor-pointer appearance-none transition-colors"
                    aria-label="Filter Program Studi Analitik"
                  >
                    <option value="all">Semua Prodi FTMM</option>
                    <option value="Teknologi Sains Data">
                      Teknologi Sains Data (TSD)
                    </option>
                    <option value="Rekayasa Nanoteknologi">
                      Rekayasa Nanoteknologi (RN)
                    </option>
                    <option value="Teknik Industri">
                      Teknik Industri (TI)
                    </option>
                    <option value="Teknik Elektro">Teknik Elektro (TE)</option>
                    <option value="TRKB">TRKB</option>
                  </select>
                  <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-2.5 text-muted">
                    <Filter className="w-3.5 h-3.5" />
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={handleExportCSV}
                disabled={!items.length || isLoadingAnalytics}
                className="min-h-9 min-w-11 px-4.5 rounded-full bg-navy-light hover:bg-navy text-white text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export CSV</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="p-3 rounded-xl bg-background border border-border">
              <span className="text-muted block text-[11px]">
                Total Mahasiswa Partisipan
              </span>
              <span className="text-xl font-heading font-bold brand-gradient bg-clip-text text-transparent block mt-0.5">
                {demandAnalytics?.total_students_voted || 0}
              </span>
            </div>
            <div className="p-3 rounded-xl bg-background border border-border">
              <span className="text-muted block text-[11px]">
                Mata Kuliah Qualified (&ge; 15)
              </span>
              <span className="text-xl font-heading font-bold text-success block mt-0.5">
                {items.filter((i) => i.status === "QUALIFIED").length}
              </span>
            </div>
            <div className="p-3 rounded-xl bg-background border border-border">
              <span className="text-muted block text-[11px]">
                Total Proyeksi Kelas
              </span>
              <span className="text-xl font-heading font-bold brand-gradient bg-clip-text text-transparent block mt-0.5">
                {items.reduce((acc, curr) => acc + curr.projected_classes, 0)}{" "}
                Kelas
              </span>
            </div>
          </div>

          <div className="overflow-x-auto border border-border rounded-xl">
            <table className="w-full text-left text-xs">
              <thead className="bg-background text-muted uppercase font-mono text-[10px] tracking-wider border-b border-border">
                <tr>
                  <th className="px-3.5 py-3 font-semibold">Kode MK</th>
                  <th className="px-3.5 py-3 font-semibold">Mata Kuliah</th>
                  <th
                    className="px-3.5 py-3 font-semibold text-center"
                    aria-sort={
                      sortKey === "semester"
                        ? sortDir === "asc"
                          ? "ascending"
                          : "descending"
                        : undefined
                    }
                  >
                    {sortButton("semester", "Semester")}
                  </th>
                  <th className="px-3.5 py-3 font-semibold text-center">SKS</th>
                  <th
                    className="px-3.5 py-3 font-semibold text-center"
                    aria-sort={
                      sortKey === "total_votes"
                        ? sortDir === "asc"
                          ? "ascending"
                          : "descending"
                        : undefined
                    }
                  >
                    {sortButton("total_votes", "Total Peminat")}
                  </th>
                  <th
                    className="px-3.5 py-3 font-semibold text-center"
                    aria-sort={
                      sortKey === "priority_1_votes"
                        ? sortDir === "asc"
                          ? "ascending"
                          : "descending"
                        : undefined
                    }
                  >
                    {sortButton("priority_1_votes", "Prioritas 1")}
                  </th>
                  <th className="px-3.5 py-3 font-semibold text-center">
                    Status
                  </th>
                  <th className="px-3.5 py-3 font-semibold text-center">
                    Proyeksi Kelas
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60 font-sans">
                {items.length === 0 ? (
                  <tr>
                    <td
                      colSpan={8}
                      className="px-4 py-8 text-center text-muted"
                    >
                      Tidak ada data analitik untuk filter prodi ini.
                    </td>
                  </tr>
                ) : (
                  sortedItems.map((row) => (
                    <tr
                      key={row.course_id}
                      className="hover:bg-background/60 transition-colors"
                    >
                      <td className="px-3.5 py-3 font-mono font-bold text-navy">
                        {row.course_code}
                      </td>
                      <td className="px-3.5 py-3 font-medium text-foreground">
                        {row.course_name}
                      </td>
                      <td className="px-3.5 py-3 text-center font-mono">
                        {row.semester}
                      </td>
                      <td className="px-3.5 py-3 text-center font-mono">
                        {row.credits}
                      </td>
                      <td className="px-3.5 py-3 text-center">
                        <span className="font-bold font-mono text-navy inline-flex items-center gap-1">
                          {row.total_votes >= 50 && (
                            <Flame
                              className="w-3.5 h-3.5 text-orange"
                              aria-label="Peminat sangat tinggi"
                            />
                          )}
                          {row.total_votes}
                        </span>
                      </td>
                      <td className="px-3.5 py-3 text-center font-mono font-semibold text-navy">
                        <span className="inline-flex items-center gap-1">
                          {row.priority_1_votes >= 15 && (
                            <AlertTriangle
                              className="h-3.5 w-3.5 text-success"
                              aria-label="Dipilih sebagai prioritas pertama oleh 15 mahasiswa atau lebih"
                            />
                          )}
                          {row.priority_1_votes}
                        </span>
                      </td>
                      <td className="px-3.5 py-3 text-center">
                        <StatusLabel
                          variant={
                            row.status === "QUALIFIED" ? "qualified" : "neutral"
                          }
                        >
                          {row.status}
                        </StatusLabel>
                      </td>
                      <td className="px-3.5 py-3 text-center">
                        {row.projected_classes > 0 ? (
                          <StatusLabel variant="neutral">
                            {row.projected_classes} Kelas
                          </StatusLabel>
                        ) : (
                          <span className="text-muted">-</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </>
  )
}
