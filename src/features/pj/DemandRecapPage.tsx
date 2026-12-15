import { useSession } from "@/features/auth/session"
import PollingPanel from "@/features/dashboard/components/PollingPanel"
import { useDemandAnalytics } from "@/features/dashboard/hooks/useDemandAnalytics"
import { usePolling } from "@/features/polling/polling"

export default function DemandRecapPage() {
  const { user } = useSession()
  const { period: pollingPeriod } = usePolling()
  const {
    selectedProdi,
    setSelectedProdi,
    demandAnalytics,
    items,
    isLoadingAnalytics,
    handleExportCSV,
  } = useDemandAnalytics(user)

  return (
    <section aria-labelledby="demand-recap-title" className="space-y-6">
      <h1
        id="demand-recap-title"
        className="font-heading text-2xl font-bold text-foreground md:text-3xl"
      >
        Rekap Peminatan
      </h1>
      <PollingPanel
        user={user}
        studentVotes={[]}
        pollingPeriod={pollingPeriod}
        onNavigate={() => {}}
        selectedProdi={selectedProdi}
        setSelectedProdi={setSelectedProdi}
        items={items}
        demandAnalytics={demandAnalytics}
        isLoadingAnalytics={isLoadingAnalytics}
        handleExportCSV={handleExportCSV}
      />
    </section>
  )
}
