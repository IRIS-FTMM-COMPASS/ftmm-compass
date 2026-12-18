import { useEffect, useMemo, useState } from "react"
import { AlertTriangle, CalendarClock, RefreshCw, Search } from "lucide-react"
import { useSession } from "@/features/auth/session"
import { apiErrorMessage } from "@/shared/api/client"
import { semesterLabel, semesterMatchesTerm } from "@/shared/domain/academics"
import { cn } from "@/shared/utils"
import StatusLabel from "@/shared/ui/StatusLabel"
import {
  pjService,
  type PjAvailabilityItem,
  type PjAvailabilityMeta,
} from "@/features/polling/pollingService"
import { schedulingService } from "@/features/scheduling/schedulingService"
import DeadlineSettingCard from "@/features/scheduling/components/DeadlineSettingCard"
import PjCourseManageModal from "@/features/pj/components/PjCourseManageModal"

type TypeFilter = "all" | "Wajib" | "Pilihan"
type SemesterFilter = "all" | "ganjil" | "genap"
type CreditsFilter = "all" | "2" | "3" | "4" | "gt4"
type StatusFilter = "all" | "open" | "closed"

const toggleClass = (active: boolean) =>
  cn(
    "inline-flex min-h-9 items-center justify-center rounded-md px-3 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer",
    active
      ? "brand-gradient text-white"
      : "text-muted hover:bg-accent hover:text-navy",
  )

const selectClass =
  "h-9 cursor-pointer appearance-none rounded-lg border border-border bg-background px-3 text-xs font-medium text-foreground transition-colors hover:border-cyan-500 focus:border-blue-700 focus:outline-none focus:ring-1 focus:ring-blue-700"

function formatDeadline(value?: string | null): string {
  if (!value) return "Belum ditetapkan"
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return "Belum ditetapkan"
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "long",
    timeStyle: "short",
  }).format(date)
}

interface CourseManagementPageProps {
  hideTeamManagement?: boolean
}

export default function CourseManagementPage({
  hideTeamManagement = false,
}: CourseManagementPageProps = {}) {
  const { user } = useSession()
  const isAdmin = user?.role === "admin"
  const [items, setItems] = useState<PjAvailabilityItem[]>([])
  const [meta, setMeta] = useState<PjAvailabilityMeta | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [manageItem, setManageItem] = useState<PjAvailabilityItem | null>(null)
  const [academicPeriodId, setAcademicPeriodId] = useState("")
  const [academicPeriodLabel, setAcademicPeriodLabel] = useState("")
  const [query, setQuery] = useState("")
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("all")
  const [semesterFilter, setSemesterFilter] = useState<SemesterFilter>("all")
  const [creditsFilter, setCreditsFilter] = useState<CreditsFilter>("all")
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all")
  const effectiveTerm =
    meta?.availability_term ??
    (meta?.current_term === "ganjil" || meta?.current_term === "genap"
      ? meta.current_term
      : null)
  const deadlinePassed = Boolean(meta?.deadline_passed)
  const editLocked = deadlinePassed && !isAdmin
  const deadlineCopy = editLocked
    ? "Batas sudah lewat. Pengelolaan ketersediaan dan kuota MK dikunci; hubungi admin bila perlu perubahan."
    : deadlinePassed
      ? "Batas sudah lewat. Sebagai admin, Anda tetap dapat mengubah ketersediaan dan kuota MK."
      : meta?.course_management_deadline
        ? "Perubahan ketersediaan dan kuota MK dapat dilakukan hingga batas waktu ini."
        : "Belum ada batas waktu. Pengelolaan ketersediaan dan kuota MK tetap terbuka."

  useEffect(() => {
    let active = true
    schedulingService
      .listPreferencePeriods()
      .then((response) => {
        if (!active) return
        const currentId = response.meta.current_academic_period_id ?? ""
        setAcademicPeriodId(currentId)
        setAcademicPeriodLabel(
          response.data.find(
            (period) => period.academic_period_id === currentId,
          )?.label ?? "",
        )
      })
      .catch(() => {
        if (!active) return
        setAcademicPeriodId("")
        setAcademicPeriodLabel("")
      })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    let active = true
    setIsLoading(true)
    setLoadError(null)
    pjService
      .getAvailability()
      .then((result) => {
        if (!active) return
        setItems(result.data)
        setMeta(result.meta)
      })
      .catch((cause) => {
        if (active)
          setLoadError(
            apiErrorMessage(cause, "Daftar mata kuliah tidak dapat dimuat."),
          )
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })
    return () => {
      active = false
    }
  }, [reloadKey])

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return items.filter((item) => {
      if (needle) {
        const haystack = `${item.course_code} ${item.course_name}`.toLowerCase()
        if (!haystack.includes(needle)) return false
      }
      if (typeFilter !== "all" && item.type !== typeFilter) return false
      if (
        semesterFilter !== "all" &&
        item.semester !== null &&
        item.semester !== undefined
      ) {
        const odd = item.semester % 2 === 1
        if (semesterFilter === "ganjil" && !odd) return false
        if (semesterFilter === "genap" && odd) return false
      }
      if (creditsFilter !== "all") {
        const credits = item.credits ?? 0
        if (creditsFilter === "gt4") {
          if (credits <= 4) return false
        } else if (credits !== Number(creditsFilter)) return false
      }
      const parityOpen =
        item.semester === null ||
        item.semester === undefined ||
        semesterMatchesTerm(item.semester, effectiveTerm)
      const isOpen = item.is_active && parityOpen
      if (statusFilter === "open" && !isOpen) return false
      if (statusFilter === "closed" && isOpen) return false
      return true
    })
  }, [
    items,
    query,
    typeFilter,
    semesterFilter,
    creditsFilter,
    statusFilter,
    effectiveTerm,
  ])

  const handleSaved = (updated: PjAvailabilityItem) => {
    setItems((previous) =>
      previous.map((item) =>
        item.curriculum_course_id === updated.curriculum_course_id
          ? updated
          : item,
      ),
    )
    setManageItem(null)
  }

  return (
    <section aria-label="Kelola MK" className="space-y-6">
      {isAdmin ? (
        <DeadlineSettingCard
          periodId={academicPeriodId || null}
          periodLabel={academicPeriodLabel || null}
          field="course_management_deadline"
          title="Batas pengelolaan Kelola MK"
          description="Ketersediaan dan kuota MK oleh PJ Prodi terkunci setelah batas ini lewat. Admin tetap dapat menyesuaikan setelah batas lewat."
          helperText="Berlaku untuk seluruh program studi pada periode ini. Kosongkan tanggal untuk menghapus batas."
          savedMessage="Batas pengelolaan Kelola MK tersimpan."
          clearedMessage="Batas pengelolaan Kelola MK dihapus."
          loadErrorMessage="Batas pengelolaan Kelola MK tidak dapat dimuat."
          saveErrorMessage="Batas pengelolaan Kelola MK gagal disimpan."
          onSaved={(updated) => {
            const nextDeadline = updated.course_management_deadline ?? null
            setMeta((previous) =>
              previous
                ? {
                    ...previous,
                    course_management_deadline: nextDeadline,
                    deadline_passed: Boolean(
                      nextDeadline &&
                      new Date(nextDeadline).getTime() < Date.now(),
                    ),
                  }
                : previous,
            )
          }}
        />
      ) : (
        <div
          className={cn(
            "flex items-start gap-3 rounded-2xl border px-4 py-3 text-sm",
            editLocked
              ? "border-warning/40 bg-warning-bg text-navy"
              : "border-border bg-surface text-navy",
          )}
        >
          {editLocked ? (
            <AlertTriangle
              className="mt-0.5 h-5 w-5 shrink-0 text-warning"
              aria-hidden="true"
            />
          ) : (
            <CalendarClock
              className="mt-0.5 h-5 w-5 shrink-0 text-navy"
              aria-hidden="true"
            />
          )}
          <div className="space-y-1">
            <p className="font-semibold">
              Batas pengelolaan Kelola MK:{" "}
              {formatDeadline(meta?.course_management_deadline)}
            </p>
            <p className="text-xs text-muted">{deadlineCopy}</p>
          </div>
        </div>
      )}
      <div className="space-y-3 rounded-2xl border border-border bg-surface p-4">
        <div className="relative">
          <Search
            aria-hidden
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
          />
          <label className="sr-only" htmlFor="kelola-mk-search">
            Cari mata kuliah
          </label>
          <input
            id="kelola-mk-search"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Cari kode atau nama mata kuliah"
            className="min-h-11 w-full rounded-xl border border-border bg-surface pl-9 pr-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Filter tipe mata kuliah"
            className="inline-flex rounded-lg border border-border bg-background p-1"
          >
            {(
              [
                ["all", "Semua Tipe"],
                ["Wajib", "Wajib"],
                ["Pilihan", "Pilihan"],
              ] as [TypeFilter, string][]
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                aria-pressed={typeFilter === value}
                onClick={() => setTypeFilter(value)}
                className={toggleClass(typeFilter === value)}
              >
                {label}
              </button>
            ))}
          </div>
          <label className="sr-only" htmlFor="kelola-mk-semester">
            Semester
          </label>
          <select
            id="kelola-mk-semester"
            value={semesterFilter}
            onChange={(event) =>
              setSemesterFilter(event.target.value as SemesterFilter)
            }
            className={selectClass}
          >
            <option value="all">Semua Semester</option>
            <option value="ganjil">Ganjil</option>
            <option value="genap">Genap</option>
          </select>
          <label className="sr-only" htmlFor="kelola-mk-credits">
            Bobot SKS
          </label>
          <select
            id="kelola-mk-credits"
            value={creditsFilter}
            onChange={(event) =>
              setCreditsFilter(event.target.value as CreditsFilter)
            }
            className={selectClass}
          >
            <option value="all">Semua SKS</option>
            <option value="2">2 SKS</option>
            <option value="3">3 SKS</option>
            <option value="4">4 SKS</option>
            <option value="gt4">&gt;4 SKS</option>
          </select>
          <label className="sr-only" htmlFor="kelola-mk-status">
            Status mata kuliah
          </label>
          <select
            id="kelola-mk-status"
            value={statusFilter}
            onChange={(event) =>
              setStatusFilter(event.target.value as StatusFilter)
            }
            className={selectClass}
          >
            <option value="all">Semua Status Kelas</option>
            <option value="open">Dibuka semester ini</option>
            <option value="closed">Tidak dibuka semester ini</option>
          </select>
          <span className="ml-auto text-xs text-muted tabular-nums">
            {filtered.length} dari {items.length} mata kuliah
          </span>
        </div>
      </div>

      {isLoading ? (
        <div
          role="status"
          className="flex items-center justify-center gap-3 rounded-xl border border-border bg-surface py-12 text-sm text-muted"
        >
          <span className="h-6 w-6 animate-spin rounded-full border-2 border-teal-500/40 border-t-teal-500" />
          Memuat daftar mata kuliah...
        </div>
      ) : loadError ? (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-xl border border-orange/30 bg-orange/10 p-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <span className="text-sm text-navy">{loadError}</span>
          <button
            type="button"
            onClick={() => setReloadKey((key) => key + 1)}
            className="inline-flex min-h-9 items-center justify-center gap-2 rounded-full border border-orange bg-surface px-4 text-sm font-semibold text-orange transition-colors hover:bg-orange/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" /> Coba lagi
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-card px-6 py-10 text-center text-sm text-muted">
          Tidak ada mata kuliah yang cocok dengan filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {filtered.map((item) => {
            const isOpen =
              item.is_active &&
              (item.semester === null ||
                item.semester === undefined ||
                semesterMatchesTerm(item.semester, effectiveTerm))
            return (
              <button
                key={item.curriculum_course_id}
                type="button"
                disabled={editLocked}
                onClick={() => setManageItem(item)}
                aria-label={`Kelola ${item.course_code}, ${item.course_name}`}
                title={
                  editLocked
                    ? "Batas pengelolaan Kelola MK sudah lewat."
                    : undefined
                }
                className="flex min-h-36 flex-col gap-3 rounded-xl border border-border bg-card p-4 text-left transition-colors hover:border-navy/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:border-border"
              >
                <span className="flex items-start justify-between gap-2">
                  <span className="min-w-0">
                    <span className="block font-mono text-sm font-bold text-navy">
                      {item.course_code}
                    </span>
                    <span className="mt-1 block text-sm font-semibold text-foreground line-clamp-2">
                      {item.course_name}
                    </span>
                  </span>
                  <StatusLabel
                    variant={isOpen ? "success" : "neutral"}
                    className="shrink-0"
                  >
                    {isOpen ? "Dibuka" : "Ditutup"}
                  </StatusLabel>
                </span>
                <span className="flex flex-wrap items-center gap-2">
                  <StatusLabel variant="neutral">{item.type}</StatusLabel>
                  {(item.total_quota ?? 0) > 0 && (
                    <span className="text-xs text-muted">
                      {item.total_quota} kuota
                    </span>
                  )}
                  {(item.instructor_count ?? 0) > 0 && (
                    <span className="text-xs text-muted">
                      {item.instructor_count} pengajar
                    </span>
                  )}
                </span>
                <span className="mt-auto flex items-baseline justify-between gap-2 border-t border-border pt-2 text-sm text-muted">
                  <span>{semesterLabel(item.semester)}</span>
                  <span>{item.credits} SKS</span>
                </span>
              </button>
            )
          })}
        </div>
      )}

      {manageItem && (
        <PjCourseManageModal
          key={manageItem.curriculum_course_id}
          item={manageItem}
          currentTerm={effectiveTerm}
          academicPeriodId={academicPeriodId}
          hideTeamManagement={hideTeamManagement}
          onClose={() => setManageItem(null)}
          onSaved={handleSaved}
        />
      )}
    </section>
  )
}
