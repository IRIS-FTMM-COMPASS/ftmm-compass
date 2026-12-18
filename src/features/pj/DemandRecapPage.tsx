import { useSession } from "@/features/auth/session"
import PollingPanel from "@/features/dashboard/components/PollingPanel"
import { useDemandAnalytics } from "@/features/dashboard/hooks/useDemandAnalytics"
import { usePolling } from "@/features/polling/polling"

interface DemandRecapPageProps {
  embedded?: boolean
}

export default function DemandRecapPage({
  embedded = false,
}: DemandRecapPageProps = {}) {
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

  const content = (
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
  )

  if (embedded) return content

  return (
    <section aria-labelledby="demand-recap-title" className="space-y-6">
      <h1 id="demand-recap-title" className="sr-only">
        Rekap Peminatan
      </h1>
      {content}
    </section>
  )
}
