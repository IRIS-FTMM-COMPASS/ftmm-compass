import AcademicPeriodPanel from "@/features/scheduling/components/AcademicPeriodPanel"
import PreferenceDeadlinePanel from "@/features/scheduling/components/PreferenceDeadlinePanel"
import PollingDeadlinePanel from "./PollingDeadlinePanel"
import OperationalDeadlinePanel from "./OperationalDeadlinePanel"

export default function AcademicPeriodPage() {
  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <header className="space-y-1">
        <h1 className="font-heading text-2xl font-bold brand-gradient bg-clip-text text-transparent md:text-3xl">
          Periode Akademik
        </h1>
        <p className="max-w-3xl text-sm text-muted">
          Atur periode aktif, masa pra-KRS, serta batas pengisian survei,
          preferensi jadwal, Kelola MK, dan PJMK dari satu tempat.
        </p>
      </header>

      <div className="space-y-8 rounded-2xl border border-border bg-surface p-5">
        <AcademicPeriodPanel />
        <div className="border-t border-border pt-6">
          <PreferenceDeadlinePanel showSummary={false} />
        </div>
        <div className="border-t border-border pt-6">
          <PollingDeadlinePanel />
        </div>
        <div className="border-t border-border pt-6">
          <OperationalDeadlinePanel />
        </div>
      </div>
    </div>
  )
}
