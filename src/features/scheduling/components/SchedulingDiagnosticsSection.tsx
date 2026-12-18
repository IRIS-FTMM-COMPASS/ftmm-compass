import StatusLabel from "@/shared/ui/StatusLabel"
import UnassignedClassList from "./UnassignedClassList"
import type { UnassignedItem } from "../schedulingService"

interface SchedulingDiagnosticsSectionProps {
  items: UnassignedItem[]
  onMapping: (item: UnassignedItem) => void
  onAssignment: (item: UnassignedItem) => void
  onDiagnostic: (item: UnassignedItem) => void
}

export default function SchedulingDiagnosticsSection({
  items,
  onMapping,
  onAssignment,
  onDiagnostic,
}: SchedulingDiagnosticsSectionProps) {
  return (
    <section aria-labelledby="diagnostics-title" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2
          id="diagnostics-title"
          className="font-heading text-base font-bold brand-gradient bg-clip-text text-transparent"
        >
          Kelas Belum Terjadwal
        </h2>
        <StatusLabel variant="warning">{items.length} kelas</StatusLabel>
      </div>
      <UnassignedClassList
        items={items}
        onMapping={onMapping}
        onAssignment={onAssignment}
        onDiagnostic={onDiagnostic}
      />
    </section>
  )
}
