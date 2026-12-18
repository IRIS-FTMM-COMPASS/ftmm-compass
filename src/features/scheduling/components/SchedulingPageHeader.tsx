import { useRef, type KeyboardEvent as ReactKeyboardEvent } from "react"
import { RefreshCw } from "lucide-react"
import { cn } from "@/shared/utils"
import StatusLabel from "@/shared/ui/StatusLabel"

export const SCHEDULING_TABS = [
  { id: "board", label: "Papan Jadwal" },

  { id: "assignment", label: "Penugasan Kelas" },

  { id: "pdb", label: "Jadwal PDB" },
] as const

export type SchedulingTabId = (typeof SCHEDULING_TABS)[number]["id"]

interface SchedulingPageHeaderProps {
  periodLabel?: string
  scopeLabel: string
  canOperateSchedule: boolean
  statusLabel: string
  isCurrentScopeFinal: boolean
  isAdmin: boolean
  activeTab: SchedulingTabId
  onSelectTab: (tab: SchedulingTabId) => void
  onReload: () => void
}

export default function SchedulingPageHeader({
  periodLabel,

  scopeLabel,

  canOperateSchedule,

  statusLabel,

  isCurrentScopeFinal,

  isAdmin,

  activeTab,

  onSelectTab,

  onReload,
}: SchedulingPageHeaderProps) {
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([])

  const visibleTabs = SCHEDULING_TABS.filter((tab) => {
    if (!canOperateSchedule) return tab.id === "board"

    if (tab.id === "assignment") return isAdmin

    if (tab.id === "pdb") return isAdmin

    return true
  })

  const handleKeyDown = (
    event: ReactKeyboardEvent<HTMLButtonElement>,

    index: number,
  ) => {
    let nextIndex: number | null = null

    if (event.key === "ArrowRight") nextIndex = (index + 1) % visibleTabs.length

    if (event.key === "ArrowLeft")
      nextIndex = (index - 1 + visibleTabs.length) % visibleTabs.length

    if (event.key === "Home") nextIndex = 0

    if (event.key === "End") nextIndex = visibleTabs.length - 1

    if (nextIndex === null) return

    event.preventDefault()

    const nextTab = visibleTabs[nextIndex]

    onSelectTab(nextTab.id)

    tabRefs.current[nextIndex]?.focus()
  }

  return (
    <>
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h1 className="font-heading text-2xl font-bold brand-gradient bg-clip-text text-transparent md:text-3xl">
            Jadwal Fakultas
          </h1>
          <p className="text-sm text-muted">
            {periodLabel || "Periode akademik aktif"},{" "}
            {canOperateSchedule
              ? `cakupan ${scopeLabel.toLowerCase()}`
              : "tampilan jadwal hanya-baca"}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span role="status" aria-live="polite">
            <StatusLabel variant={isCurrentScopeFinal ? "success" : "info"}>
              {statusLabel}
            </StatusLabel>
          </span>
          <button
            type="button"
            onClick={onReload}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-border bg-surface px-4 text-xs font-semibold text-navy transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2 cursor-pointer"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Muat ulang
          </button>
        </div>
      </header>

      <div
        role="tablist"
        aria-label="Bagian penjadwalan"
        className="flex flex-wrap items-center gap-2"
      >
        {visibleTabs.map((tab, index) => (
          <button
            key={tab.id}
            ref={(element) => {
              tabRefs.current[index] = element
            }}
            type="button"
            role="tab"
            id={`scheduling-tab-${tab.id}`}
            aria-selected={activeTab === tab.id}
            aria-controls={`scheduling-panel-${tab.id}`}
            tabIndex={activeTab === tab.id ? 0 : -1}
            onClick={() => onSelectTab(tab.id)}
            onKeyDown={(event) => handleKeyDown(event, index)}
            className={cn(
              "min-h-9 cursor-pointer rounded-full border px-4 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2",

              activeTab === tab.id
                ? "border-transparent brand-gradient text-white"
                : "border-border bg-surface text-navy hover:bg-accent",
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>
    </>
  )
}
