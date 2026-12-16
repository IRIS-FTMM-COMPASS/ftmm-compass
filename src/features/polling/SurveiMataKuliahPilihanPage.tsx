import { ArrowLeft } from "lucide-react"
import type { Page } from "@/app/routes"
import { usePolling } from "@/features/polling/polling"

const buttonClass =
  "inline-flex min-h-9 cursor-pointer items-center justify-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"

export default function SurveiMataKuliahPilihanPage({
  onNavigate,
}: {
  onNavigate: (page: Page) => void
}) {
  const { period, isLoading, error } = usePolling()

  const periodLabel = period
    ? `${period.academic_year} ${period.term === "ganjil" ? "Ganjil" : "Genap"}`
    : null

  const deadline = period?.end_date
    ? new Date(period.end_date).toLocaleDateString("id-ID", {
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    : null

  return (
    <div className="animate-in fade-in duration-500">
      <section className="flex w-full flex-col gap-6">
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="font-heading text-2xl font-bold brand-gradient bg-clip-text text-transparent">
              Survei Mata Kuliah Pilihan
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-muted">
              Pilih mata kuliah pilihan yang menjadi prioritas Anda untuk
              periode mendatang.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate("dashboard")}
            className={`${buttonClass} border border-border bg-surface text-navy hover:bg-accent`}
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Kembali ke
            Dashboard
          </button>
        </header>

        <section
          aria-label="Periode dan deadline pengisian"
          className="rounded-xl border border-border bg-surface p-4"
        >
          {isLoading ? (
            <p role="status" className="text-sm text-muted">
              Memuat periode polling...
            </p>
          ) : error ? (
            <p role="alert" className="text-sm text-orange">
              {error}
            </p>
          ) : !period || !periodLabel ? (
            <p className="text-sm text-muted">
              Belum ada periode polling aktif. Hubungi admin untuk menyiapkan
              periode.
            </p>
          ) : (
            <p className="text-sm text-navy">
              Silahkan mengisi survei mata kuliah pilihan untuk periode akademik{" "}
              <strong>{periodLabel}</strong> dengan deadline pengisian paling
              lambat <strong>{deadline ?? "belum ditetapkan"}</strong>.
            </p>
          )}
        </section>
      </section>
    </div>
  )
}
