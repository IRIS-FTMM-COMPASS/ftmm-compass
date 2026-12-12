import { useEffect, useMemo, useState } from "react"

import { Check, ChevronLeft, ChevronRight, Plus, Search } from "lucide-react"

import type { Course } from "@/shared/domain/models"

import { cn } from "@/shared/utils"

import { parityLabel } from "../builder"

const PAGE_SIZE = 6

type ParityFilter = "all" | "odd" | "even"

interface ParityOption {
  value: ParityFilter

  label: string
}

const PARITY_OPTIONS: ParityOption[] = [
  { value: "all", label: "Semua" },

  { value: "odd", label: "Ganjil" },

  { value: "even", label: "Genap" },
]

interface CataloguePanelProps {
  courses: Course[]

  programs: string[]

  preferredProgram?: string

  inCartCodes: ReadonlySet<string>

  onAdd: (course: Course) => void
}

export default function CataloguePanel({
  courses,

  programs,

  preferredProgram,

  inCartCodes,

  onAdd,
}: CataloguePanelProps) {
  const [query, setQuery] = useState("")

  const [parity, setParity] = useState<ParityFilter>("all")

  const [program, setProgram] = useState("all")

  const [page, setPage] = useState(1)

  useEffect(() => {
    if (
      preferredProgram &&
      programs.length > 0 &&
      programs.includes(preferredProgram)
    ) {
      setProgram(preferredProgram)
    }
  }, [preferredProgram, programs])

  useEffect(() => {
    setPage(1)
  }, [query, parity, program])

  const filtered = useMemo(() => {
    const keyword = query.trim().toLowerCase()

    return courses.filter((course) => {
      if (parity !== "all" && course.parity !== parity) return false

      if (program !== "all" && course.program !== program) return false

      if (
        keyword &&
        !course.name.toLowerCase().includes(keyword) &&
        !(course.code || "").toLowerCase().includes(keyword)
      ) {
        return false
      }

      return true
    })
  }, [courses, query, parity, program])

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))

  const safePage = Math.min(page, pageCount)

  const visible = filtered.slice(
    (safePage - 1) * PAGE_SIZE,

    safePage * PAGE_SIZE,
  )

  return (
    <div className="space-y-3">
      <div>
        <h3 className="font-heading text-base font-bold brand-gradient bg-clip-text text-transparent">
          Katalog Mata Kuliah
        </h3>
        <p className="mt-0.5 text-xs text-muted">
          Tambahkan mata kuliah, lalu atur kelasnya di keranjang.
        </p>
      </div>

      <div className="relative">
        <Search
          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
          aria-hidden="true"
        />
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Cari kode atau nama mata kuliah"
          aria-label="Cari mata kuliah di katalog"
          className="min-h-11 w-full rounded-xl border border-input bg-surface py-2.5 pl-10 pr-4 text-sm text-foreground placeholder:text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
        />
      </div>

      <div
        className="flex flex-wrap items-center gap-2"
        role="group"
        aria-label="Filter paritas semester"
      >
        {PARITY_OPTIONS.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={parity === option.value}
            onClick={() => setParity(option.value)}
            className={cn(
              "min-h-9 cursor-pointer rounded-full px-4 text-xs font-semibold transition-colors",

              parity === option.value
                ? "brand-gradient text-white"
                : "border border-border bg-surface text-foreground hover:bg-accent",
            )}
          >
            {option.label}
          </button>
        ))}
      </div>

      <div className="space-y-1">
        <label
          htmlFor="sb-program-filter"
          className="text-[10px] font-bold uppercase tracking-wider text-muted"
        >
          Program Studi
        </label>
        <select
          id="sb-program-filter"
          value={program}
          onChange={(event) => setProgram(event.target.value)}
          className="min-h-11 w-full cursor-pointer rounded-xl border border-input bg-surface px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
        >
          <option value="all">Semua Prodi</option>
          {programs.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>
      </div>

      <div className="space-y-2.5">
        {visible.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border px-4 py-8 text-center text-sm text-muted">
            Tidak ada mata kuliah yang cocok dengan filter.
          </p>
        ) : (
          visible.map((course) => {
            const code = course.code || course.id

            const added = inCartCodes.has(code)

            return (
              <article
                key={course.id}
                className="rounded-xl border border-border bg-surface p-3.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="font-heading text-sm font-bold text-foreground">
                    {code}
                  </p>
                  <span className="shrink-0 rounded-full bg-accent px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-navy">
                    {parityLabel(course.parity)}
                  </span>
                </div>
                <p className="mt-0.5 text-sm text-muted line-clamp-2">
                  {course.name}
                </p>
                <p className="mt-1.5 font-mono text-[11px] text-muted">
                  {course.prodiAbbr ?? "—"} • Semester {course.semester} •{" "}
                  {course.credits} SKS • {course.type}
                </p>
                <button
                  type="button"
                  disabled={added}
                  onClick={() => onAdd(course)}
                  className={cn(
                    "mt-3 inline-flex min-h-9 w-full cursor-pointer items-center justify-center gap-1.5 rounded-full px-4 text-sm font-semibold transition",

                    added
                      ? "cursor-not-allowed border border-border bg-background text-muted"
                      : "brand-gradient text-white hover:brightness-105",
                  )}
                >
                  {added ? (
                    <>
                      <Check className="h-4 w-4" aria-hidden="true" />
                      Sudah di Keranjang
                    </>
                  ) : (
                    <>
                      <Plus className="h-4 w-4" aria-hidden="true" />
                      Tambah ke Jadwal
                    </>
                  )}
                </button>
              </article>
            )
          })
        )}
      </div>

      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          disabled={safePage <= 1}
          onClick={() => setPage((prev) => Math.max(1, prev - 1))}
          className="inline-flex min-h-9 cursor-pointer items-center gap-1 rounded-full border border-border bg-surface px-4 text-xs font-semibold text-foreground transition-colors hover:bg-accent disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          Sebelumnya
        </button>
        <span className="font-mono text-xs text-muted">
          {safePage}/{pageCount}
        </span>
        <button
          type="button"
          disabled={safePage >= pageCount}
          onClick={() => setPage((prev) => Math.min(pageCount, prev + 1))}
          className="inline-flex min-h-9 cursor-pointer items-center gap-1 rounded-full border border-border bg-surface px-4 text-xs font-semibold text-foreground transition-colors hover:bg-accent disabled:cursor-not-allowed disabled:opacity-40"
        >
          Berikutnya
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  )
}
