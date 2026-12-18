import { useEffect, useState, type ComponentType, type MouseEvent } from "react"
import { LogOut, Menu, User, X } from "lucide-react"
import { cn, getInitials } from "@/shared/utils"
import BrandLogo from "@/shared/ui/BrandLogo"
import NotificationDropdown from "@/app/components/NotificationDropdown"
import type { AuthUser } from "@/features/auth/authService"
import { pageTitle, pageUrlWithContext, type Page } from "@/app/routes"

interface AppNavbarProps {
  navItems: readonly {
    id: string
    label: string
    icon: ComponentType<{ className?: string }>
  }[]

  visiblePage: Page
  homePage: Page
  user: AuthUser | null
  onNavigate: (event: MouseEvent<HTMLAnchorElement>, page: Page) => void
  onLogoutRequest: () => void
}

export default function AppNavbar({
  navItems,

  visiblePage,

  homePage,

  user,

  onNavigate,

  onLogoutRequest,
}: AppNavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false)

  useEffect(() => {
    setMobileOpen(false)
  }, [visiblePage])

  const isProfileActive = visiblePage === "profile"

  return (
    <header className="relative z-40 flex-shrink-0 border-b border-border bg-surface">
      <div className="flex min-h-16 flex-wrap items-center gap-2 px-4 py-2 md:gap-3 md:px-6">
        <a
          href={pageUrlWithContext(homePage)}
          onClick={(event) => onNavigate(event, homePage)}
          aria-label={`FTMM Compass — ke ${pageTitle(homePage, user?.role)}`}
          className="shrink-0 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
        >
          <BrandLogo variant="sidebar" />
        </a>

        <nav
          aria-label="Navigasi utama"
          className="mx-auto hidden min-w-0 flex-1 flex-wrap items-center justify-center gap-1 lg:flex"
        >
          {navItems.map((item) => {
            const isActive = visiblePage === item.id

            return (
              <a
                key={item.id}
                href={pageUrlWithContext(item.id as Page)}
                onClick={(event) => onNavigate(event, item.id as Page)}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "inline-flex min-h-9 items-center whitespace-nowrap rounded-full px-2.5 text-[13px] font-semibold transition-colors",

                  isActive
                    ? "bg-blue-50 text-blue-800"
                    : "text-foreground hover:bg-accent hover:text-navy",
                )}
              >
                {item.label}
              </a>
            )
          })}
        </nav>

        <div className="ml-auto flex shrink-0 items-center gap-2 md:gap-3 lg:ml-0">
          <NotificationDropdown currentUser={user} />

          <a
            href={pageUrlWithContext("profile")}
            onClick={(event) => onNavigate(event, "profile")}
            aria-current={isProfileActive ? "page" : undefined}
            title="Buka Halaman Profil Pengguna"
            className={cn(
              "flex min-h-9 items-center gap-2.5 rounded-full p-1 pr-1 transition-colors md:pr-3",

              isProfileActive
                ? "bg-blue-50 text-navy"
                : "text-muted hover:bg-accent hover:text-navy",
            )}
          >
            <span
              className={cn(
                "flex h-9 w-9 shrink-0 items-center justify-center rounded-full font-heading text-xs font-bold",

                isProfileActive
                  ? "brand-gradient text-white"
                  : "bg-blue-100 text-navy",
              )}
            >
              {user?.full_name ? (
                getInitials(user.full_name)
              ) : (
                <User className="h-4 w-4" aria-hidden="true" />
              )}
            </span>
            <span className="hidden min-w-0 text-left md:block">
              <span className="block max-w-[150px] truncate text-sm font-medium text-foreground">
                {user?.full_name || "Mahasiswa FTMM"}
              </span>
              <span className="block max-w-[150px] truncate font-mono text-[11px] text-muted">
                {user?.academic_identifier ||
                  user?.student_profile?.student_number ||
                  user?.email ||
                  user?.role}
              </span>
            </span>
          </a>

          <button
            type="button"
            onClick={onLogoutRequest}
            title="Keluar / Logout dari Sesi"
            aria-label="Logout"
            className="inline-flex min-h-9 min-w-11 cursor-pointer items-center justify-center rounded-full border border-input text-muted transition-colors hover:border-danger/40 hover:bg-danger-bg hover:text-danger focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-controls="app-mobile-nav"
            aria-label={mobileOpen ? "Tutup menu" : "Buka menu"}
            className="flex min-h-9 min-w-11 cursor-pointer items-center justify-center rounded-full text-muted transition-colors hover:bg-accent hover:text-navy lg:hidden"
          >
            {mobileOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <nav
          id="app-mobile-nav"
          aria-label="Navigasi utama mobile"
          className="border-t border-border px-4 py-3 lg:hidden"
        >
          <div className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon

              const isActive = visiblePage === item.id

              return (
                <a
                  key={item.id}
                  href={pageUrlWithContext(item.id as Page)}
                  onClick={(event) => onNavigate(event, item.id as Page)}
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "flex min-h-9 items-center gap-3 rounded-xl px-3.5 text-sm font-semibold transition-colors",

                    isActive
                      ? "bg-blue-50 text-blue-800"
                      : "text-foreground hover:bg-accent",
                  )}
                >
                  <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                  {item.label}
                </a>
              )
            })}
          </div>
        </nav>
      )}
    </header>
  )
}
