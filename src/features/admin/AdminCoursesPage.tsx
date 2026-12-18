import { useEffect, useRef, useState, type KeyboardEvent } from "react"
import { ADMIN_COURSE_TABS, type AdminCoursesTab } from "@/app/adminRoutes"
import CourseManagementPage from "@/features/pj/CourseManagementPage"
import DemandRecapPage from "@/features/pj/DemandRecapPage"
import InstructorMappingPanel from "@/features/scheduling/components/InstructorMappingPanel"
import { cn } from "@/shared/utils"
import AdminCourseCatalogTab from "./components/AdminCourseCatalogTab"

const TAB_LABELS: Record<AdminCoursesTab, string> = {
  catalog: "Katalog MK",
  availability: "Ketersediaan & Kuota",
  demand: "Rekap Peminatan",
  "teaching-team": "PJMK & Tim Pengajar",
}

interface AdminCoursesPageProps {
  initialTab?: AdminCoursesTab
  initialAcademicPeriodId?: string | null
  initialCurriculumCourseId?: string | null
  initialReferenceId?: string | null
  onOpenAssignment?: (payload: {
    academicPeriodId: string
    curriculumCourseId: string
  }) => void
}

export default function AdminCoursesPage({
  initialTab = "catalog",
  initialAcademicPeriodId = null,
  initialCurriculumCourseId = null,
  initialReferenceId = null,
  onOpenAssignment,
}: AdminCoursesPageProps) {
  const [activeTab, setActiveTab] = useState<AdminCoursesTab>(initialTab)
  const [teachingTeamView, setTeachingTeamView] = useState({
    page: 1,
    courseFilter: "all",
  })
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([])

  useEffect(() => {
    setActiveTab(initialTab)
  }, [initialTab])

  const selectTab = (tab: AdminCoursesTab) => {
    setActiveTab(tab)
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
      nextIndex = (index + 1) % ADMIN_COURSE_TABS.length
    } else if (event.key === "ArrowLeft") {
      nextIndex =
        (index - 1 + ADMIN_COURSE_TABS.length) % ADMIN_COURSE_TABS.length
    } else if (event.key === "Home") {
      nextIndex = 0
    } else if (event.key === "End") {
      nextIndex = ADMIN_COURSE_TABS.length - 1
    }
    if (nextIndex === null) return
    event.preventDefault()
    const nextTab = ADMIN_COURSE_TABS[nextIndex]
    selectTab(nextTab)
    tabRefs.current[nextIndex]?.focus()
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <header className="space-y-1">
        <h1 className="font-heading text-2xl font-bold brand-gradient bg-clip-text text-transparent md:text-3xl">
          Manajemen MK
        </h1>
        <p className="max-w-3xl text-sm text-muted">
          Kelola katalog mata kuliah, ketersediaan dan kuota, rekap peminatan,
          serta pemetaan PJMK dan tim pengajar.
        </p>
      </header>

      <div
        role="tablist"
        aria-label="Bagian Manajemen MK"
        className="flex flex-wrap items-center gap-2"
      >
        {ADMIN_COURSE_TABS.map((tab, index) => (
          <button
            key={tab}
            ref={(element) => {
              tabRefs.current[index] = element
            }}
            type="button"
            role="tab"
            id={`admin-courses-tab-${tab}`}
            aria-selected={activeTab === tab}
            aria-controls={`admin-courses-panel-${tab}`}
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

      <div
        role="tabpanel"
        id={`admin-courses-panel-${activeTab}`}
        aria-labelledby={`admin-courses-tab-${activeTab}`}
      >
        {activeTab === "catalog" && <AdminCourseCatalogTab />}
        {activeTab === "availability" && (
          <CourseManagementPage hideTeamManagement />
        )}
        {activeTab === "demand" && <DemandRecapPage embedded />}
        {activeTab === "teaching-team" && (
          <InstructorMappingPanel
            key={`${initialAcademicPeriodId ?? "none"}-${initialCurriculumCourseId ?? "none"}-${initialReferenceId ?? "none"}`}
            initialAcademicPeriodId={initialAcademicPeriodId}
            initialCurriculumCourseId={initialCurriculumCourseId}
            initialReferenceId={initialReferenceId}
            bootstrapKey={
              initialAcademicPeriodId ||
              initialCurriculumCourseId ||
              initialReferenceId
                ? 1
                : 0
            }
            page={teachingTeamView.page}
            onPageChange={(page) =>
              setTeachingTeamView((view) => ({ ...view, page }))
            }
            courseFilter={teachingTeamView.courseFilter}
            onCourseFilterChange={(courseFilter) =>
              setTeachingTeamView((view) => ({
                ...view,
                page: 1,
                courseFilter,
              }))
            }
            onContinueToAssignment={({
              academicPeriodId,
              curriculumCourseId,
            }) => onOpenAssignment?.({ academicPeriodId, curriculumCourseId })}
          />
        )}
      </div>
    </div>
  )
}
