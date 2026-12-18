import { useState } from "react"
import {
  Layers,
  Plus,
  RotateCcw,
  Search,
  SlidersHorizontal,
} from "lucide-react"
import type { AuthUser } from "@/features/auth/authService"
import { isAdmin, isPjProdi } from "@/features/auth/access"
import type { CourseFiltersReturn } from "@/features/course-finder/hooks/useCourseFilters"
import { getProdiAbbreviation } from "@/shared/domain/course"
import { cn } from "@/shared/utils"

interface CourseFilterBarProps {
  filters: CourseFiltersReturn
  currentUser: AuthUser | null
  isPreKrs?: boolean
  onCreateCourse: () => void
}

export default function CourseFilterBar({
  filters,

  currentUser,

  isPreKrs = false,
  onCreateCourse,
}: CourseFilterBarProps) {
  const {
    searchQuery,

    setSearchQuery,

    activeProgram,

    setActiveProgram,

    availablePrograms,

    selectedType,

    setSelectedType,

    selectedAvailability,

    setSelectedAvailability,

    selectedSemester,

    setSelectedSemester,

    selectedCredits,

    setSelectedCredits,

    selectedCategory,

    setSelectedCategory,

    hasActiveFilters,

    handleResetFilters,

    filtered,

    courses,
  } = filters

  const isProdiScoped =
    currentUser?.role === "student" || isPjProdi(currentUser)

  const [filtersOpen, setFiltersOpen] = useState(false)

  return (
    <div className="space-y-3.5 rounded-xl border border-border bg-surface p-4 mb-4 flex-shrink-0">
      <div className="flex items-center gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted" />
          <input
            type="text"
            placeholder="Cari kode atau nama mata kuliah"
            className="w-full min-h-11 pl-10 pr-4 rounded-xl border border-border focus:border-blue-700 focus:ring-1 focus:ring-blue-700 outline-hidden transition-all text-sm font-sans"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
        {isAdmin(currentUser) && (
          <button
            type="button"
            onClick={onCreateCourse}
            title="Tambah Mata Kuliah"
            aria-label="Tambah Mata Kuliah"
            className="min-h-9 min-w-11 px-4.5 rounded-full brand-gradient text-white hover:brightness-105 font-semibold text-xs flex items-center gap-1.5 shadow-sm transition-all cursor-pointer flex-shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span className="hidden sm:inline">Tambah Mata Kuliah</span>
          </button>
        )}
      </div>

      <div className="flex items-center justify-between gap-2 md:hidden">
        <span className="text-[11px] font-mono font-medium text-muted">
          {filtered.length} dari {courses.length} matkul
        </span>
        <button
          type="button"
          onClick={() => setFiltersOpen((open) => !open)}
          aria-expanded={filtersOpen}
          aria-controls="course-filter-controls"
          className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-border bg-background px-4 text-xs font-semibold text-navy transition-colors hover:border-cyan-500"
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
          {filtersOpen ? "Tutup Filter" : "Filter"}
        </button>
      </div>

      <div
        id="course-filter-controls"
        className={cn(
          "space-y-3.5",

          filtersOpen
            ? "max-h-[60vh] overflow-y-auto pr-1 md:max-h-none md:overflow-visible"
            : "hidden md:block",
        )}
      >
        {!isProdiScoped && (
          <div className="flex flex-wrap items-center gap-2 md:flex-nowrap md:overflow-x-auto md:pb-1 md:scrollbar-none">
            <button
              type="button"
              onClick={() => setActiveProgram("all")}
              aria-pressed={activeProgram === "all"}
              className={cn(
                "min-h-9 min-w-11 px-4 rounded-full text-xs font-medium whitespace-nowrap transition-colors cursor-pointer flex items-center gap-1.5 flex-shrink-0",

                activeProgram === "all"
                  ? "brand-gradient text-white shadow-xs font-semibold"
                  : "bg-surface border border-border text-muted hover:text-navy hover:bg-navy/5",
              )}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Semua Program</span>
            </button>
            {availablePrograms.map((p) => {
              const abbr = getProdiAbbreviation(p)

              const isActive = activeProgram === p

              return (
                <button
                  key={p}
                  type="button"
                  onClick={() => setActiveProgram(p)}
                  title={p}
                  aria-pressed={isActive}
                  className={cn(
                    "min-h-9 min-w-11 px-4 rounded-full text-xs whitespace-nowrap transition-colors cursor-pointer flex items-center gap-1.5 flex-shrink-0",

                    isActive
                      ? "brand-gradient text-white shadow-xs font-bold"
                      : "bg-surface border border-border text-muted hover:text-navy hover:bg-navy/5",
                  )}
                >
                  <span className="font-mono font-bold">
                    {abbr}
                    <span className="hidden sm:inline">,</span>
                  </span>
                  <span className="hidden font-normal text-[11px] opacity-80 sm:inline">
                    {p}
                  </span>
                </button>
              )
            })}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex h-9 items-stretch rounded-lg border border-border bg-background p-0.5">
              <button
                type="button"
                onClick={() => setSelectedType("all")}
                aria-pressed={selectedType === "all"}
                className={cn(
                  "flex items-center px-2.5 rounded-md text-xs font-medium transition-colors cursor-pointer",

                  selectedType === "all"
                    ? "brand-gradient text-white font-semibold"
                    : "text-muted hover:text-navy",
                )}
              >
                Semua Tipe
              </button>
              <button
                type="button"
                onClick={() => setSelectedType("Wajib")}
                aria-pressed={selectedType === "Wajib"}
                className={cn(
                  "flex items-center px-2.5 rounded-md text-xs font-medium transition-colors cursor-pointer",

                  selectedType === "Wajib"
                    ? "brand-gradient text-white font-semibold"
                    : "text-muted hover:text-navy",
                )}
              >
                Wajib
              </button>
              <button
                type="button"
                onClick={() => setSelectedType("Pilihan")}
                aria-pressed={selectedType === "Pilihan"}
                className={cn(
                  "flex items-center px-2.5 rounded-md text-xs font-medium transition-colors cursor-pointer",

                  selectedType === "Pilihan"
                    ? "brand-gradient text-white font-bold shadow-xs"
                    : "text-muted hover:text-navy",
                )}
              >
                Pilihan
              </button>
            </div>

            <div className="relative">
              <select
                value={selectedSemester}
                onChange={(e) => setSelectedSemester(e.target.value)}
                className="h-9 pl-3 pr-8 rounded-lg border border-border bg-background text-xs font-medium text-foreground hover:border-cyan-500 focus:border-blue-700 focus:ring-1 focus:ring-blue-700 outline-hidden cursor-pointer appearance-none transition-colors"
                aria-label="Filter Semester"
              >
                <option value="all">Semua Semester</option>
                <option value="flexible">Semester fleksibel</option>
                {[1, 2, 3, 4, 5, 6, 7, 8].map((semester) => (
                  <option key={semester} value={String(semester)}>
                    Semester {semester}
                  </option>
                ))}
              </select>
            </div>

            <div className="relative">
              <select
                value={selectedCredits}
                onChange={(e) => setSelectedCredits(e.target.value)}
                className="h-9 pl-3 pr-8 rounded-lg border border-border bg-background text-xs font-medium text-foreground hover:border-cyan-500 focus:border-blue-700 focus:ring-1 focus:ring-blue-700 outline-hidden cursor-pointer appearance-none transition-colors"
                aria-label="Filter Bobot SKS"
              >
                <option value="all">Semua SKS</option>
                <option value="2">2 SKS</option>
                <option value="3">3 SKS</option>
                <option value="4">4 SKS</option>
                <option value="other">&gt; 4 SKS</option>
              </select>
            </div>

            <div className="relative">
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="h-9 pl-3 pr-8 rounded-lg border border-border bg-background text-xs font-medium text-foreground hover:border-cyan-500 focus:border-blue-700 focus:ring-1 focus:ring-blue-700 outline-hidden cursor-pointer appearance-none transition-colors"
                aria-label="Filter Kategori PDB"
              >
                <option value="all">Semua Cakupan</option>
                <option value="pdb_univ">PDB Universitas</option>
                <option value="pdb_saintek">PDB Saintek</option>
                <option value="prodi">Mata Kuliah Prodi</option>
              </select>
            </div>

            <div className="relative">
              <select
                value={selectedAvailability}
                onChange={(e) =>
                  setSelectedAvailability(
                    e.target.value as "all" | "open" | "closed",
                  )
                }
                className="h-9 pl-3 pr-8 rounded-lg border border-border bg-background text-xs font-medium text-foreground hover:border-cyan-500 focus:border-blue-700 focus:ring-1 focus:ring-blue-700 outline-hidden cursor-pointer appearance-none transition-colors"
                aria-label="Filter Ketersediaan"
              >
                <option value="all">Semua Status Kelas</option>
                <option value="open">Dibuka Semester Ini</option>
                <option value="closed">Ditutup Semester Ini</option>
              </select>
            </div>

            {isPreKrs && (
              <span className="inline-flex items-center rounded-lg bg-blue-50 px-2.5 py-1 text-[11px] font-medium leading-4 text-navy">
                Status kelas: semester berikutnya
              </span>
            )}

            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-background px-4 text-xs font-medium text-muted transition-colors hover:border-cyan-500 hover:text-navy cursor-pointer"
                title="Reset seluruh filter"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset</span>
              </button>
            )}
          </div>

          <span className="hidden text-[11px] text-muted font-mono font-medium md:inline">
            {filtered.length} dari {courses.length} mata kuliah
          </span>
        </div>
      </div>
    </div>
  )
}
