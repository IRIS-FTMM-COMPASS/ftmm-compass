import {
  BookOpen,
  CalendarDays,
  CalendarClock,
  ClipboardList,
  LayoutDashboard,
  Map,
  MessageSquare,
  Search,
  TrendingUp,
  Users,
} from "lucide-react"
import {
  useRef,
  useState,
  useMemo,
  useEffect,
  useCallback,
  type MouseEvent,
} from "react"
import type { Course } from "@/shared/domain/models"
import Dashboard from "@/features/dashboard/DashboardPage"
import DemandRecapPage from "@/features/pj/DemandRecapPage"
import CourseManagementPage from "@/features/pj/CourseManagementPage"
import PjmkPage from "@/features/pj/PjmkPage"
import CourseFinder from "@/features/course-finder/CourseFinderPage"
import DegreePlanner from "@/features/degree-planner/DegreePlannerPage"
import ScheduleBuilderPage from "@/features/schedule-builder/ScheduleBuilderPage"
import SurveiMataKuliahPilihanPage from "@/features/polling/SurveiMataKuliahPilihanPage"
import SchedulingPage from "@/features/scheduling/SchedulingPage"
import PreferencePanel from "@/features/scheduling/components/PreferencePanel"
import InstructorMappingPanel from "@/features/scheduling/components/InstructorMappingPanel"
import AssignmentPanel from "@/features/scheduling/components/AssignmentPanel"
import Chatbot from "@/features/chatbot/ChatbotPage"
import type { DegreePlanPayload } from "@/shared/domain/plan"
import {
  INITIAL_CHAT_MESSAGES,
  INITIAL_STUDENT_PROFILE,
  type ChatMessage,
  type StudentProfileState,
} from "@/features/chatbot/chatService"
import Profile from "@/features/profile/ProfilePage"
import Login from "@/features/auth/LoginPage"
import AdminAccountsPage from "@/features/admin/AdminAccountsPage"
import ConfirmDialog from "@/shared/ui/ConfirmDialog"
import ErrorBoundary from "@/app/components/ErrorBoundary"
import AppNavbar from "@/app/components/AppNavbar"
import { useSession } from "@/features/auth/session"
import { useCatalog } from "@/features/catalog/catalog"
import { usePlanner } from "@/features/degree-planner/state/planner"
import {
  isPage,
  pageFromLocation,
  pageUrlWithContext,
  pathSegment,
  type Page,
} from "@/app/routes"

function historyIndexFromState(state: unknown): number | null {
  if (!state || typeof state !== "object" || !("__ftmmIndex" in state)) {
    return null
  }
  const value = state.__ftmmIndex
  return typeof value === "number" ? value : null
}

export default function AppShell() {
  const { user, isLoggedIn, login, logout, canAccess } = useSession()

  const { error: catalogError, reload: reloadCatalog } = useCatalog()

  useEffect(() => {
    if (user?.user_id) void reloadCatalog()
  }, [user?.user_id, reloadCatalog])

  const planner = usePlanner()

  const [activePage, setActivePage] = useState<Page>(pageFromLocation)

  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false)

  const [finderInitialCourse, setFinderInitialCourse] = useState<Course | null>(
    null,
  )

  const [finderReturnTo, setFinderReturnTo] = useState<Page | null>(null)

  const [chatMessages, setChatMessages] = useState<ChatMessage[]>(
    INITIAL_CHAT_MESSAGES,
  )

  const [chatProfile, setChatProfile] = useState<StudentProfileState>(
    INITIAL_STUDENT_PROFILE,
  )

  const [chatAppliedPlanId, setChatAppliedPlanId] = useState<string | null>(
    null,
  )

  const [teachingTeamView, setTeachingTeamView] = useState({
    page: 1,

    courseFilter: "all",
  })

  const [classAssignmentView, setClassAssignmentView] = useState({
    page: 1,

    contextFilter: "",
  })

  const hasBeenLoggedIn = useRef(isLoggedIn)

  const pageGuardRef = useRef<{
    requestDispose: (dispose: () => void) => void
  } | null>(null)

  const activePageRef = useRef(activePage)

  activePageRef.current = activePage

  const historyIndexRef = useRef(0)

  const writeHistory = useCallback((url: string, replace: boolean) => {
    const storedIndex = historyIndexFromState(window.history.state)
    const currentIndex = storedIndex ?? historyIndexRef.current
    const nextIndex = replace ? currentIndex : currentIndex + 1
    const nextState = { __ftmmIndex: nextIndex }

    if (replace) {
      window.history.replaceState(nextState, "", url)
    } else {
      window.history.pushState(nextState, "", url)
    }
    historyIndexRef.current = nextIndex
  }, [])

  const registerPageGuard = useCallback(
    (guard: { requestDispose: (dispose: () => void) => void } | null) => {
      pageGuardRef.current = guard
    },
    [],
  )

  const navigate = useCallback(
    (page: Page, replace = false) => {
      const doNavigate = () => {
        const url = pageUrlWithContext(page)

        writeHistory(url, replace)

        setActivePage(page)
      }

      const guard = pageGuardRef.current

      if (
        !replace &&
        guard &&
        activePageRef.current === "preferences" &&
        page !== "preferences"
      ) {
        guard.requestDispose(() => {
          pageGuardRef.current = null
          doNavigate()
        })
        return
      }

      doNavigate()
    },
    [writeHistory],
  )

  const goBack = useCallback(
    (fallback: Page = "dashboard") => {
      if (historyIndexRef.current > 0) {
        window.history.back()
        return
      }
      navigate(fallback, true)
    },
    [navigate],
  )

  const openSchedulingPanel = useCallback(
    (
      target: "teaching-team" | "class-assignment",

      params: {
        period?: string | null

        course?: string | null

        reference?: string | null
      },
    ) => {
      const query = new URLSearchParams()

      if (params.period) query.set("period", params.period)

      if (params.course) query.set("course", params.course)

      if (params.reference) query.set("reference", params.reference)

      const search = query.toString()

      writeHistory(`/${target}${search ? `?${search}` : ""}`, false)

      setTeachingTeamView((view) => ({ ...view, page: 1 }))

      setClassAssignmentView((view) => ({ ...view, page: 1 }))

      setActivePage(target)
    },

    [writeHistory],
  )

  useEffect(() => {
    const syncFromLocation = () => {
      const pathname = pathSegment()

      const page = pageFromLocation()

      const storedIndex = historyIndexFromState(window.history.state)
      if (storedIndex !== null) {
        historyIndexRef.current = storedIndex
      }

      const guard = pageGuardRef.current

      if (
        guard &&
        activePageRef.current === "preferences" &&
        page !== "preferences"
      ) {
        writeHistory(pageUrlWithContext("preferences"), false)

        guard.requestDispose(() => {
          pageGuardRef.current = null

          writeHistory(pageUrlWithContext(page), false)

          setActivePage(page)
        })

        return
      }

      if (pathname !== "" && !isPage(pathname)) {
        writeHistory(pageUrlWithContext("dashboard"), true)
      }

      setActivePage(page)
    }

    if (historyIndexFromState(window.history.state) === null) {
      writeHistory(
        `${window.location.pathname}${window.location.search}${window.location.hash}`,
        true,
      )
    }

    syncFromLocation()

    window.addEventListener("popstate", syncFromLocation)

    return () => window.removeEventListener("popstate", syncFromLocation)
  }, [writeHistory])

  useEffect(() => {
    if (isLoggedIn && !canAccess(activePage)) navigate("dashboard", true)
  }, [activePage, canAccess, isLoggedIn, navigate])

  useEffect(() => {
    if (isLoggedIn) {
      hasBeenLoggedIn.current = true

      return
    }

    if (!hasBeenLoggedIn.current) return

    hasBeenLoggedIn.current = false

    setChatMessages(INITIAL_CHAT_MESSAGES)

    setChatProfile(INITIAL_STUDENT_PROFILE)

    setChatAppliedPlanId(null)

    setIsLogoutModalOpen(false)

    navigate("dashboard", true)
  }, [isLoggedIn, navigate])

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return

      if (isLogoutModalOpen) setIsLogoutModalOpen(false)
    }

    window.addEventListener("keydown", handleKeyDown)

    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [isLogoutModalOpen])

  const handleNavigate = (
    page: string,

    options?: {
      course?: Course

      returnTo?: Page
    },
  ) => {
    const validPage = isPage(page) ? page : "dashboard"

    setFinderInitialCourse(options?.course || null)

    setFinderReturnTo(options?.returnTo ?? null)

    navigate(validPage)
  }

  const handleAnchorNavigate = (
    event: MouseEvent<HTMLAnchorElement>,

    page: Page,
  ) => {
    if (
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return
    }

    event.preventDefault()

    handleNavigate(page)
  }

  const canManageSchedule = canAccess("teaching-team")

  const panelParams = new URLSearchParams(window.location.search)

  const visiblePage = canAccess(activePage) ? activePage : "dashboard"

  const handleApplyPlanFromChatbot = (payload: DegreePlanPayload) => {
    planner.applyPlan(payload)

    handleNavigate("degree-planner")
  }

  const handleLogout = () => {
    logout()

    setIsLogoutModalOpen(false)
  }

  const addedCourseIds = new Set(
    planner.pendingCourses.map((course) => course.id),
  )

  const navItems = useMemo(() => {
    const role = user?.role || "student"

    if (role === "lecturer") {
      return [
        { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
        ...(canManageSchedule
          ? [
              {
                id: "demand-recap",
                label: "Rekap Peminatan",
                icon: TrendingUp,
              },
              {
                id: "course-management",
                label: "Kelola MK",
                icon: BookOpen,
              },
            ]
          : []),
        { id: "scheduling", label: "Jadwal Bersama", icon: CalendarDays },
        { id: "pjmk", label: "PJMK", icon: ClipboardList },
      ] as const
    }

    if (role === "admin") {
      return [
        { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },

        { id: "course-finder", label: "Course Management", icon: BookOpen },

        { id: "demand-recap", label: "Rekap Peminatan", icon: TrendingUp },

        { id: "course-management", label: "Kelola MK", icon: BookOpen },

        { id: "admin-accounts", label: "Manajemen Akun", icon: Users },

        { id: "scheduling", label: "Jadwal Bersama", icon: CalendarDays },

        { id: "teaching-team", label: "Tim Pengajar", icon: Users },

        {
          id: "class-assignment",

          label: "Penugasan Kelas",

          icon: CalendarDays,
        },
      ] as const
    }

    if (role !== "student") {
      return [
        { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },

        { id: "course-finder", label: "Course Finder", icon: Search },
      ] as const
    }

    return [
      { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },

      { id: "course-finder", label: "Course Finder", icon: Search },

      { id: "degree-planner", label: "Degree Planner", icon: Map },

      {
        id: "schedule-builder",

        label: "Schedule Builder",

        icon: CalendarClock,
      },

      { id: "chatbot", label: "Compass AI", icon: MessageSquare },
    ] as const
  }, [user?.role, user?.is_program_coordinator, canManageSchedule])

  if (!isLoggedIn) {
    return (
      <Login
        onLogin={(next, expiresInSeconds) => {
          login(next, expiresInSeconds)

          navigate("dashboard", true)
        }}
      />
    )
  }

  return (
    <div className="flex h-screen w-full flex-col bg-background overflow-hidden font-sans text-foreground">
      <AppNavbar
        navItems={navItems}
        visiblePage={visiblePage}
        user={user}
        onNavigate={handleAnchorNavigate}
        onLogoutRequest={() => setIsLogoutModalOpen(true)}
      />

      <main className="flex flex-1 flex-col overflow-hidden relative">
        <div className="flex-1 overflow-auto relative p-8 md:px-12 md:py-10">
          {catalogError && (
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-orange/30 bg-orange/10 px-4 py-3 text-xs text-navy">
              <span>{catalogError}</span>
              <button
                type="button"
                onClick={() => void reloadCatalog()}
                className="min-h-9 rounded-full border border-orange/40 px-4 font-semibold text-orange transition-colors hover:bg-orange/10 cursor-pointer"
              >
                Coba lagi
              </button>
            </div>
          )}
          <div className="h-full w-full">
            <ErrorBoundary key={visiblePage}>
              {visiblePage === "dashboard" && (
                <Dashboard onNavigate={handleNavigate} />
              )}
              {visiblePage === "survei" && (
                <SurveiMataKuliahPilihanPage
                  onNavigate={handleNavigate}
                  onBack={() => goBack("dashboard")}
                  onOpenCourse={(course) =>
                    handleNavigate("course-finder", {
                      course,
                      returnTo: "survei",
                    })
                  }
                />
              )}
              {visiblePage === "course-finder" && (
                <CourseFinder
                  onAddToPlanner={planner.addPendingCourse}
                  addedCourseIds={addedCourseIds}
                  initialCourse={finderInitialCourse}
                  onClearInitialCourse={() => setFinderInitialCourse(null)}
                  onDetailBack={
                    finderReturnTo || finderInitialCourse
                      ? () => {
                          const fallback = finderReturnTo ?? "dashboard"
                          setFinderInitialCourse(null)
                          setFinderReturnTo(null)
                          goBack(fallback)
                        }
                      : undefined
                  }
                  detailBackLabel={
                    finderReturnTo === "survei"
                      ? "Kembali ke Survei"
                      : finderReturnTo === "schedule-builder"
                        ? "Kembali ke Schedule Builder"
                        : finderReturnTo === "degree-planner"
                          ? "Kembali ke Degree Planner"
                          : finderInitialCourse
                            ? "Kembali"
                            : undefined
                  }
                />
              )}
              {visiblePage === "demand-recap" && <DemandRecapPage />}
              {visiblePage === "course-management" && <CourseManagementPage />}
              {visiblePage === "pjmk" && user?.role === "lecturer" && (
                <PjmkPage />
              )}
              {visiblePage === "scheduling" &&
                (user?.role === "admin" || user?.role === "lecturer") && (
                  <SchedulingPage onOpenPanel={openSchedulingPanel} />
                )}
              {visiblePage === "teaching-team" && canManageSchedule && (
                <InstructorMappingPanel
                  initialAcademicPeriodId={panelParams.get("period")}
                  initialCurriculumCourseId={panelParams.get("course")}
                  initialReferenceId={panelParams.get("reference")}
                  page={teachingTeamView.page}
                  onPageChange={(nextPage) =>
                    setTeachingTeamView((view) => ({ ...view, page: nextPage }))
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
                  }) =>
                    openSchedulingPanel("class-assignment", {
                      period: academicPeriodId,

                      course: curriculumCourseId,
                    })
                  }
                />
              )}
              {visiblePage === "class-assignment" && canManageSchedule && (
                <AssignmentPanel
                  initialAcademicPeriodId={panelParams.get("period")}
                  initialCurriculumCourseId={panelParams.get("course")}
                  page={classAssignmentView.page}
                  onPageChange={(nextPage) =>
                    setClassAssignmentView((view) => ({
                      ...view,

                      page: nextPage,
                    }))
                  }
                  contextFilter={classAssignmentView.contextFilter}
                  onContextFilterChange={(contextFilter) =>
                    setClassAssignmentView((view) => ({
                      ...view,

                      page: 1,

                      contextFilter,
                    }))
                  }
                />
              )}
              {visiblePage === "preferences" && user?.role === "lecturer" && (
                <PreferencePanel
                  onNavigate={handleNavigate}
                  onBack={() => goBack("dashboard")}
                  registerGuard={registerPageGuard}
                />
              )}
              {visiblePage === "degree-planner" && (
                <DegreePlanner onNavigate={handleNavigate} />
              )}
              {visiblePage === "schedule-builder" && (
                <ScheduleBuilderPage
                  key={user?.user_id ?? "anon"}
                  onOpenCourse={(course) =>
                    handleNavigate("course-finder", {
                      course,
                      returnTo: "schedule-builder",
                    })
                  }
                />
              )}
              {visiblePage === "chatbot" && (
                <Chatbot
                  messages={chatMessages}
                  onMessagesChange={setChatMessages}
                  profile={chatProfile}
                  onProfileChange={setChatProfile}
                  appliedPlanId={chatAppliedPlanId}
                  onAppliedPlanIdChange={setChatAppliedPlanId}
                  onResetChat={() => {
                    setChatMessages(INITIAL_CHAT_MESSAGES)

                    setChatProfile(INITIAL_STUDENT_PROFILE)

                    setChatAppliedPlanId(null)
                  }}
                  onApplyPlan={handleApplyPlanFromChatbot}
                />
              )}
              {visiblePage === "profile" && <Profile />}
              {visiblePage === "admin-accounts" && user?.role === "admin" && (
                <AdminAccountsPage />
              )}
            </ErrorBoundary>
          </div>
        </div>
      </main>

      {isLogoutModalOpen && (
        <ConfirmDialog
          labelledBy="logout-dialog-title"
          title="Konfirmasi Keluar"
          body={
            <p className="text-sm text-muted leading-relaxed">
              Apakah Anda yakin ingin mengakhiri sesi akademik di FTMM Compass?
              Anda dapat masuk kembali kapan saja dengan akun FTMM.
            </p>
          }
          cancelLabel="Batal"
          confirmLabel="Ya, Keluar"
          tone="danger"
          panelClassName="max-w-sm"
          overlayClassName="bg-black/60 backdrop-blur-xs animate-in fade-in duration-200"
          onConfirm={handleLogout}
          onCancel={() => setIsLogoutModalOpen(false)}
        />
      )}
    </div>
  )
}
