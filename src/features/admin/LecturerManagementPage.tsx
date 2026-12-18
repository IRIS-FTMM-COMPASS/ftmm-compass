import { useEffect, useRef, useState, type KeyboardEvent } from "react"
import { ADMIN_LECTURER_TABS, type AdminLecturersTab } from "@/app/adminRoutes"
import { cn } from "@/shared/utils"
import LecturerDirectoryTab from "./components/LecturerDirectoryTab"
import LecturerPreferenceTab from "./components/LecturerPreferenceTab"

const TAB_LABELS: Record<AdminLecturersTab, string> = {
  directory: "Data Dosen",
  preferences: "Preferensi Jadwal",
}

interface LecturerManagementPageProps {
  initialTab?: AdminLecturersTab
}

export default function LecturerManagementPage({
  initialTab = "directory",
}: LecturerManagementPageProps) {
  const [activeTab, setActiveTab] = useState<AdminLecturersTab>(initialTab)
  const [mountedTabs, setMountedTabs] = useState<AdminLecturersTab[]>([
    initialTab,
  ])
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([])

  useEffect(() => {
    setActiveTab(initialTab)
    setMountedTabs((previous) =>
      previous.includes(initialTab) ? previous : [...previous, initialTab],
    )
  }, [initialTab])

  const selectTab = (tab: AdminLecturersTab) => {
    setActiveTab(tab)
    setMountedTabs((previous) =>
      previous.includes(tab) ? previous : [...previous, tab],
    )
    const url = new URL(window.location.href)
    url.searchParams.set("tab", tab)
    window.history.replaceState(window.history.state, "", url)
  }

  const handleTabKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) => {
    let nextIndex: number | null = null
    if (event.key === "ArrowRight") {
      nextIndex = (index + 1) % ADMIN_LECTURER_TABS.length
    } else if (event.key === "ArrowLeft") {
      nextIndex =
        (index - 1 + ADMIN_LECTURER_TABS.length) % ADMIN_LECTURER_TABS.length
    } else if (event.key === "Home") {
      nextIndex = 0
    } else if (event.key === "End") {
      nextIndex = ADMIN_LECTURER_TABS.length - 1
    }
    if (nextIndex === null) return
    event.preventDefault()
    const nextTab = ADMIN_LECTURER_TABS[nextIndex]
    selectTab(nextTab)
    tabRefs.current[nextIndex]?.focus()
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <header className="space-y-1">
        <h1 className="font-heading text-2xl font-bold brand-gradient bg-clip-text text-transparent md:text-3xl">
          Manajemen Dosen
        </h1>
        <p className="max-w-3xl text-sm text-muted">
          Lihat data dosen FTMM Compass dan pantau kelengkapan preferensi jadwal
          dosen per periode akademik.
        </p>
      </header>

      <div
        role="tablist"
        aria-label="Bagian Manajemen Dosen"
        className="flex flex-wrap items-center gap-2"
      >
        {ADMIN_LECTURER_TABS.map((tab, index) => (
          <button
            key={tab}
            ref={(element) => {
              tabRefs.current[index] = element
            }}
            type="button"
            role="tab"
            id={`admin-lecturers-tab-${tab}`}
            aria-selected={activeTab === tab}
            aria-controls={`admin-lecturers-panel-${tab}`}
            tabIndex={activeTab === tab ? 0 : -1}
            onClick={() => selectTab(tab)}
            onKeyDown={(event) => handleTabKeyDown(event, index)}
            className={cn(
              "min-h-9 cursor-pointer rounded-full border px-4 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2",
              activeTab === tab
                ? "border-transparent brand-gradient text-white"
                : "border-border bg-surface text-navy hover:bg-accent",
            )}
          >
            {TAB_LABELS[tab]}
          </button>
        ))}
      </div>

      {mountedTabs.map((tab) => (
        <div
          key={tab}
          role="tabpanel"
          id={`admin-lecturers-panel-${tab}`}
          aria-labelledby={`admin-lecturers-tab-${tab}`}
          hidden={activeTab !== tab}
        >
          {tab === "directory" && <LecturerDirectoryTab />}
          {tab === "preferences" && <LecturerPreferenceTab />}
        </div>
      ))}
    </div>
  )
}
