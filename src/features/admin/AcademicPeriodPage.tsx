import AcademicPeriodPanel from "@/features/scheduling/components/AcademicPeriodPanel"
import PreferenceDeadlinePanel from "@/features/scheduling/components/PreferenceDeadlinePanel"
import PollingDeadlinePanel from "./PollingDeadlinePanel"
import OperationalDeadlinePanel from "./OperationalDeadlinePanel"

export default function AcademicPeriodPage() {
  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <header className="space-y-1">
        <h1 className="font-heading text-2xl font-bold brand-gradient bg-clip-text text-transparent md:text-3xl">
          Periode Akademik
        </h1>
        <p className="max-w-3xl text-sm text-muted">
          Atur periode aktif, masa pra-KRS, serta batas pengisian survei,
          preferensi jadwal, Kelola MK, dan PJMK dari satu tempat. Rekap
          kelengkapan preferensi dosen tersedia di halaman Manajemen Dosen.
        </p>
      </header>

      <div className="space-y-6 rounded-xl border border-border bg-surface p-4 md:p-5">
        <AcademicPeriodPanel />
        <PreferenceDeadlinePanel showSummary={false} />
        <PollingDeadlinePanel />
        <OperationalDeadlinePanel />
      </div>
    </div>
  )
}
