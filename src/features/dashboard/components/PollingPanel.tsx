import { useState } from "react"
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Download,
  Filter,
  Flame,
} from "lucide-react"
import StatusLabel from "@/shared/ui/StatusLabel"
import { cn } from "@/shared/utils"
import type { AuthUser } from "@/features/auth/authService"
import { isPjProdi } from "@/features/auth/access"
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
  const isProgramCoordinator = isPjProdi(user)

  type SortKey = "semester" | "credits" | "total_votes"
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
    setSortDir(key === "semester" || key === "credits" ? "asc" : "desc")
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

  const surveiFilled = studentVotes.length > 0

  const surveiDeadlineText = pollingPeriod?.end_date
    ? new Date(pollingPeriod.end_date).toLocaleDateString("id-ID", {
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    : "Deadline belum ditetapkan."

  return (
    <>
      {user?.role === "student" ? (
        <div className="bg-surface rounded-xl border border-border p-5">
          <div className="flex items-center justify-between gap-3">
            <h3 className="font-heading font-bold text-lg brand-gradient bg-clip-text text-transparent">
              Survei Mata Kuliah Pilihan
            </h3>
            <span
              className={cn(
                "shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide",

                surveiFilled
                  ? "bg-success-bg text-success"
                  : "bg-danger-bg text-danger",
              )}
            >
              {surveiFilled ? "SUDAH DIISI" : "BELUM DIISI"}
            </span>
          </div>
          <div className="my-4 border-t border-border/70" />
          <p className="text-xs text-muted">Deadline Pengisian</p>
          <p className="mt-0.5 text-sm text-foreground">{surveiDeadlineText}</p>
          {surveiFilled && (
            <div className="mt-4">
              <p className="text-xs text-muted">MK Pilihan Terpilih</p>
              <ul className="mt-1.5 space-y-1">
                {studentVotes.slice(0, 5).map((vote) => (
                  <li
                    key={vote.vote_id}
                    className="truncate text-sm text-foreground"
                    title={vote.course_name ?? vote.course_code}
                  >
                    {vote.course_name ?? vote.course_code}
                    {vote.course_code && vote.course_name ? (
                      <span className="text-muted"> ({vote.course_code})</span>
                    ) : null}
                  </li>
                ))}
              </ul>
              {studentVotes.length > 5 && (
                <p className="mt-1 text-xs text-muted">
                  +{studentVotes.length - 5} mata kuliah lainnya
                </p>
              )}
            </div>
          )}
          <button
            type="button"
            onClick={() => onNavigate("survei")}
            className="mt-4 min-h-9 w-full cursor-pointer rounded-full brand-gradient text-sm font-semibold text-white transition hover:brightness-105"
          >
            {surveiFilled ? "Ubah Jawaban Survei" : "Isi Survei"}
          </button>
        </div>
      ) : (
        <div className="bg-surface rounded-xl border border-border overflow-hidden space-y-4 p-5">
          <div className="flex flex-col justify-between gap-3 border-b border-border/70 pb-4 xl:flex-row xl:items-center">
            <div className="flex items-start gap-3">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="font-heading font-bold text-lg brand-gradient bg-clip-text text-transparent">
                    Rekap Hasil Survei Mata Kuliah Pilihan
                  </h3>
                  <StatusLabel variant="info">
                    {pollingPeriod
                      ? `Semester ${
                          pollingPeriod.term === "genap" ? "Genap" : "Ganjil"
                        } ${pollingPeriod.academic_year}`
                      : "Periode belum tersedia"}
                  </StatusLabel>
                </div>
              </div>
            </div>

            <div className="flex w-full flex-wrap items-center gap-2 self-start xl:w-auto xl:flex-nowrap xl:self-center">
              {!isProgramCoordinator && (
                <div className="relative w-full xl:w-auto">
                  <select
                    value={selectedProdi}
                    onChange={(e) => setSelectedProdi(e.target.value)}
                    className="h-11 w-full pl-8 pr-8 rounded-lg border border-border bg-background text-xs font-semibold text-foreground hover:border-cyan-500 focus:border-blue-700 focus:ring-1 focus:ring-blue-700 outline-hidden cursor-pointer appearance-none transition-colors xl:w-auto"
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
                className="inline-flex min-h-9 min-w-11 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-border bg-surface px-4 text-xs font-semibold text-navy transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Unduh CSV</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="p-3 rounded-xl bg-background border border-border">
              <span className="text-muted block text-xs">
                Total Mahasiswa Partisipan
              </span>
              <span className="mt-0.5 flex items-baseline gap-1">
                <span className="text-xl font-heading font-bold brand-gradient bg-clip-text text-transparent">
                  {demandAnalytics?.total_students_voted || 0}
                </span>
                <span className="text-xs font-medium text-muted">
                  Mahasiswa
                </span>
              </span>
            </div>
            <div className="p-3 rounded-xl bg-background border border-border">
              <span className="text-muted block text-xs">
                Mata Kuliah Pilihan Qualified (&ge; 15 Peminat)
              </span>
              <span className="mt-0.5 flex items-baseline gap-1">
                <span className="text-xl font-heading font-bold brand-gradient bg-clip-text text-transparent">
                  {items.filter((i) => i.status === "QUALIFIED").length}
                </span>
                <span className="text-xs font-medium text-muted">
                  Mata Kuliah Pilihan
                </span>
              </span>
            </div>
            <div className="p-3 rounded-xl bg-background border border-border">
              <span className="text-muted block text-xs">
                Total Proyeksi Kelas Mata Kuliah Pilihan
              </span>
              <span className="mt-0.5 flex items-baseline gap-1">
                <span className="text-xl font-heading font-bold brand-gradient bg-clip-text text-transparent">
                  {items.reduce((acc, curr) => acc + curr.projected_classes, 0)}
                </span>
                <span className="text-xs font-medium text-muted">Kelas</span>
              </span>
            </div>
          </div>

          <div
            role="region"
            aria-label="Tabel rekap hasil survei mata kuliah pilihan"
            tabIndex={0}
            className="overflow-x-auto border border-border rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <table className="w-full text-left text-xs">
              <thead className="bg-secondary text-xs uppercase tracking-wide text-navy/80 border-b border-border">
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
                  <th
                    className="px-3.5 py-3 font-semibold text-center"
                    aria-sort={
                      sortKey === "credits"
                        ? sortDir === "asc"
                          ? "ascending"
                          : "descending"
                        : undefined
                    }
                  >
                    {sortButton("credits", "SKS")}
                  </th>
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
                      colSpan={7}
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
                        {row.semester_fixed === false
                          ? "Fleksibel"
                          : row.semester}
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
