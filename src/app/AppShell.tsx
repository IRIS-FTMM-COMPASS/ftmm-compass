import {
  BookOpen,
  Building2,
  CalendarDays,
  CalendarClock,
  CalendarRange,
  ClipboardList,
  LayoutDashboard,
  Map,
  MessageSquare,
  Search,
  TrendingUp,
  Users,
} from "lucide-react"
import {
  Suspense,
  lazy,
  useRef,
  useState,
  useMemo,
  useEffect,
  useCallback,
  type MouseEvent,
} from "react"
import type { Course } from "@/shared/domain/models"
import type { DegreePlanPayload } from "@/shared/domain/plan"
import {
  INITIAL_CHAT_MESSAGES,
  INITIAL_STUDENT_PROFILE,
  type ChatMessage,
  type StudentProfileState,
} from "@/features/chatbot/chatService"
import ConfirmDialog from "@/shared/ui/ConfirmDialog"
import ErrorBoundary from "@/app/components/ErrorBoundary"
import AppNavbar from "@/app/components/AppNavbar"
import AcademicPhaseBanner from "@/app/components/AcademicPhaseBanner"
import { useSession } from "@/features/auth/session"
import { useAcademicPeriod } from "@/shared/academic-period/academic"
import { isAdmin, isLecturer } from "@/features/auth/access"
import { useCatalog } from "@/features/catalog/catalog"
import { usePlanner } from "@/features/degree-planner/state/planner"
import {
  defaultPageForRole,
  isPage,
  pageFromLocation,
  pageTitle,
  pageUrlWithContext,
  pathSegment,
  type Page,
} from "@/app/routes"
import {
  ADMIN_COURSE_TABS,
  SCHEDULING_ADMIN_TABS,
  legacyAdminRedirect,
  readTabParam,
  type AdminCoursesTab,
  type SchedulingAdminTab,
} from "@/app/adminRoutes"

function historyIndexFromState(state: unknown): number | null {
  if (!state || typeof state !== "object" || !("__ftmmIndex" in state)) {
    return null
  }
  const value = state.__ftmmIndex
  return typeof value === "number" ? value : null
}

const Dashboard = lazy(() => import("@/features/dashboard/DashboardPage"))
const DemandRecapPage = lazy(() => import("@/features/pj/DemandRecapPage"))
const CourseManagementPage = lazy(
  () => import("@/features/pj/CourseManagementPage"),
)
const PjmkPage = lazy(() => import("@/features/pj/PjmkPage"))
const CourseFinder = lazy(
  () => import("@/features/course-finder/CourseFinderPage"),
)
const DegreePlanner = lazy(
  () => import("@/features/degree-planner/DegreePlannerPage"),
)
const ScheduleBuilderPage = lazy(
  () => import("@/features/schedule-builder/ScheduleBuilderPage"),
)
const SurveiMataKuliahPilihanPage = lazy(
  () => import("@/features/polling/SurveiMataKuliahPilihanPage"),
)
const SchedulingPage = lazy(
  () => import("@/features/scheduling/SchedulingPage"),
)
const PreferencePanel = lazy(
  () => import("@/features/scheduling/components/PreferencePanel"),
)
const Chatbot = lazy(() => import("@/features/chatbot/ChatbotPage"))
const Profile = lazy(() => import("@/features/profile/ProfilePage"))
const Login = lazy(() => import("@/features/auth/LoginPage"))
const AdminAccountsPage = lazy(
  () => import("@/features/admin/AdminAccountsPage"),
)
const AcademicPeriodPage = lazy(
  () => import("@/features/admin/AcademicPeriodPage"),
)
const AdminCoursesPage = lazy(() => import("@/features/admin/AdminCoursesPage"))
const LecturerManagementPage = lazy(
  () => import("@/features/admin/LecturerManagementPage"),
)
const RoomManagementPage = lazy(
  () => import("@/features/admin/RoomManagementPage"),
)

function PageLoading() {
  return (
    <div
      role="status"
      className="flex h-full w-full items-center justify-center text-sm text-muted"
    >
      Memuat halaman...
    </div>
  )
}

export default function AppShell() {
  const { user, isLoggedIn, login, logout, canAccess } = useSession()
  const { period: academicPeriod } = useAcademicPeriod()

  const defaultPage = defaultPageForRole(user?.role)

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
        const url =
          page === activePageRef.current
            ? `${window.location.pathname}${window.location.search}${window.location.hash}`
            : pageUrlWithContext(page)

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
    (fallback: Page = defaultPage) => {
      if (historyIndexRef.current > 0) {
        window.history.back()
        return
      }
      navigate(fallback, true)
    },
    [defaultPage, navigate],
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
      const destination: Page =
        target === "teaching-team" ? "admin-courses" : "scheduling"
      query.set(
        "tab",
        target === "teaching-team" ? "teaching-team" : "assignment",
      )
      if (params.period) query.set("period", params.period)
      if (params.course) query.set("course", params.course)
      if (params.reference) query.set("reference", params.reference)
      const search = query.toString()
      writeHistory(`/${destination}${search ? `?${search}` : ""}`, false)
      setActivePage(destination)
    },
    [writeHistory],
  )

  useEffect(() => {
    const syncFromLocation = () => {
      const pathname = pathSegment()

      const page = isPage(pathname) ? pathname : defaultPage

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
        writeHistory(pageUrlWithContext(defaultPage), true)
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
  }, [defaultPage, writeHistory])

  useEffect(() => {
    if (isLoggedIn && !canAccess(activePage)) navigate(defaultPage, true)
  }, [activePage, canAccess, defaultPage, isLoggedIn, navigate])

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

    navigate(defaultPage, true)
  }, [defaultPage, isLoggedIn, navigate])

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
    const validPage = isPage(page) ? page : defaultPage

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

  const canManageCourses = canAccess("course-management")

  const panelParams = new URLSearchParams(window.location.search)

  const visiblePage = canAccess(activePage) ? activePage : defaultPage

  useEffect(() => {
    if (!isLoggedIn || !isAdmin(user)) return
    const redirect = legacyAdminRedirect(
      window.location.pathname,
      window.location.search,
    )
    if (!redirect) return
    const search = redirect.search ? `?${redirect.search}` : ""
    writeHistory(`/${redirect.page}${search}`, true)
    setActivePage(redirect.page)
  }, [activePage, isAdmin, isLoggedIn, user, writeHistory])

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
        {
          id: "dashboard",
          label: pageTitle("dashboard", user?.role),
          icon: LayoutDashboard,
        },
        ...(canManageCourses
          ? [
              {
                id: "demand-recap",
                label: pageTitle("demand-recap", user?.role),
                icon: TrendingUp,
              },
              {
                id: "course-management",
                label: pageTitle("course-management", user?.role),
                icon: BookOpen,
              },
            ]
          : []),
        {
          id: "scheduling",
          label: pageTitle("scheduling", user?.role),
          icon: CalendarDays,
        },
        {
          id: "pjmk",
          label: pageTitle("pjmk", user?.role),
          icon: ClipboardList,
        },
      ] as const
    }

    if (role === "admin") {
      return [
        {
          id: "academic-period",
          label: pageTitle("academic-period", user?.role),
          icon: CalendarRange,
        },
        {
          id: "admin-courses",
          label: pageTitle("admin-courses", user?.role),
          icon: BookOpen,
        },
        {
          id: "admin-lecturers",
          label: pageTitle("admin-lecturers", user?.role),
          icon: Users,
        },
        {
          id: "admin-rooms",
          label: pageTitle("admin-rooms", user?.role),
          icon: Building2,
        },
        {
          id: "admin-accounts",
          label: pageTitle("admin-accounts", user?.role),
          icon: Users,
        },
        {
          id: "scheduling",
          label: pageTitle("scheduling", user?.role),
          icon: CalendarDays,
        },
      ] as const
    }

    if (role !== "student") {
      return [
        {
          id: "dashboard",
          label: pageTitle("dashboard", user?.role),
          icon: LayoutDashboard,
        },

        {
          id: "course-finder",
          label: pageTitle("course-finder", user?.role),
          icon: Search,
        },
      ] as const
    }

    return [
      {
        id: "dashboard",
        label: pageTitle("dashboard", user?.role),
        icon: LayoutDashboard,
      },

      {
        id: "course-finder",
        label: pageTitle("course-finder", user?.role),
        icon: Search,
      },

      {
        id: "degree-planner",
        label: pageTitle("degree-planner", user?.role),
        icon: Map,
      },

      {
        id: "schedule-builder",

        label: pageTitle("schedule-builder", user?.role),

        icon: CalendarClock,
      },

      {
        id: "chatbot",
        label: pageTitle("chatbot", user?.role),
        icon: MessageSquare,
      },
    ] as const
  }, [user?.role, user?.is_program_coordinator, canManageCourses])

  if (!isLoggedIn) {
    return (
      <Suspense fallback={null}>
        <Login
          onLogin={(next, expiresInSeconds) => {
            login(next, expiresInSeconds)

            navigate(defaultPageForRole(next.role), true)
          }}
        />
      </Suspense>
    )
  }

  return (
    <div className="flex h-screen w-full flex-col bg-background overflow-hidden font-sans text-foreground">
      <AppNavbar
        navItems={navItems}
        visiblePage={visiblePage}
        homePage={defaultPage}
        user={user}
        onNavigate={handleAnchorNavigate}
        onLogoutRequest={() => setIsLogoutModalOpen(true)}
      />

      <AcademicPhaseBanner
        isPreKrs={academicPeriod?.is_pre_krs === true}
        manageHref={
          isAdmin(user) ? pageUrlWithContext("academic-period") : undefined
        }
        onManagePeriod={
          isAdmin(user)
            ? (event) => handleAnchorNavigate(event, "academic-period")
            : undefined
        }
      />

      <main className="flex flex-1 flex-col overflow-hidden relative">
        <div className="flex-1 overflow-auto relative p-4 sm:p-6 md:px-12 md:py-10">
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
              <Suspense fallback={<PageLoading />}>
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
                            const fallback = finderReturnTo ?? defaultPage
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
                {visiblePage === "academic-period" && <AcademicPeriodPage />}
                {visiblePage === "admin-courses" && isAdmin(user) && (
                  <AdminCoursesPage
                    initialTab={readTabParam<AdminCoursesTab>(
                      window.location.search,
                      ADMIN_COURSE_TABS,
                      "catalog",
                    )}
                    initialAcademicPeriodId={panelParams.get("period")}
                    initialCurriculumCourseId={panelParams.get("course")}
                    initialReferenceId={panelParams.get("reference")}
                    onOpenAssignment={({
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
                {visiblePage === "admin-lecturers" && isAdmin(user) && (
                  <LecturerManagementPage />
                )}
                {visiblePage === "admin-rooms" && isAdmin(user) && (
                  <RoomManagementPage />
                )}
                {visiblePage === "demand-recap" && !isAdmin(user) && (
                  <DemandRecapPage />
                )}
                {visiblePage === "course-management" && !isAdmin(user) && (
                  <CourseManagementPage />
                )}
                {visiblePage === "pjmk" && isLecturer(user) && <PjmkPage />}
                {visiblePage === "scheduling" &&
                  (isAdmin(user) || isLecturer(user)) && (
                    <SchedulingPage
                      onOpenPanel={openSchedulingPanel}
                      initialTab={readTabParam<SchedulingAdminTab>(
                        window.location.search,
                        SCHEDULING_ADMIN_TABS,
                        "board",
                      )}
                      initialAcademicPeriodId={panelParams.get("period")}
                      initialCurriculumCourseId={panelParams.get("course")}
                    />
                  )}
                {visiblePage === "preferences" && isLecturer(user) && (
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
                    onNavigate={handleNavigate}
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
                {visiblePage === "admin-accounts" && isAdmin(user) && (
                  <AdminAccountsPage />
                )}
              </Suspense>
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
          confirmLabel="Ya, keluar"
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
