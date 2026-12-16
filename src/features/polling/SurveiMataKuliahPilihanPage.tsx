import { ArrowLeft } from "lucide-react"
import type { Page } from "@/app/routes"

export default function SurveiMataKuliahPilihanPage({
  onNavigate,
}: {
  onNavigate: (page: Page) => void
}) {
  return (
    <div className="animate-in fade-in duration-500">
      <div className="mb-4 flex min-h-14 items-center gap-2 rounded-xl border border-border bg-surface px-3 py-2 sm:gap-3 sm:px-4">
        <button
          type="button"
          onClick={() => onNavigate("dashboard")}
          aria-label="Kembali ke Dashboard"
          title="Kembali ke Dashboard"
          className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted transition-colors hover:bg-accent hover:text-navy"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        </button>
        <h1 className="min-w-0 truncate font-heading text-base font-bold brand-gradient bg-clip-text text-transparent md:text-xl">
          Survei Mata Kuliah Pilihan
        </h1>
      </div>
    </div>
  )
}
