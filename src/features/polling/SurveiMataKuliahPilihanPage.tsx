import { ArrowLeft } from "lucide-react"
import type { Page } from "@/app/routes"

export default function SurveiMataKuliahPilihanPage({
  onNavigate,
}: {
  onNavigate: (page: Page) => void
}) {
  return (
    <div className="animate-in fade-in duration-500">
      <button
        type="button"
        onClick={() => onNavigate("dashboard")}
        className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-muted transition-colors hover:bg-accent hover:text-navy"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Kembali ke Dashboard
      </button>
      <h1 className="mt-4 font-heading text-2xl font-bold brand-gradient bg-clip-text text-transparent md:text-[30px]">
        Survei Mata Kuliah Pilihan
      </h1>
    </div>
  )
}
