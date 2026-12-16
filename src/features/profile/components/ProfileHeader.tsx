import { Check, User } from "lucide-react"
import type { AuthUser } from "@/features/auth/authService"
import { getInitials } from "@/shared/utils"

interface ProfileHeaderProps {
  user: AuthUser | null
  academicId: string
  isRefreshing: boolean
  refreshSuccess: boolean
  refreshError: string | null
  onOpenEditModal: () => void
  onRefreshProfile: () => void
}

const actionButtonClass =
  "inline-flex min-h-9 min-w-11 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-border bg-surface px-4 text-xs font-semibold text-navy transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"

export default function ProfileHeader({
  user,
  academicId,
  isRefreshing,
  refreshSuccess,
  refreshError,
  onOpenEditModal,
  onRefreshProfile,
}: ProfileHeaderProps) {
  const initials = getInitials(user?.full_name)
  const interests = user?.career_interests ?? []

  return (
    <div className="rounded-2xl border border-border bg-surface p-6 md:p-8">
      <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:gap-5">
          <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full brand-gradient font-heading text-2xl font-bold text-white md:h-24 md:w-24 md:text-3xl">
            {initials || <User className="h-9 w-9" aria-hidden="true" />}
          </div>

          <div className="min-w-0 space-y-2">
            <h2 className="text-2xl font-heading font-bold brand-gradient bg-clip-text text-transparent md:text-3xl">
              {user?.full_name || "Civitas Academica FTMM"}
            </h2>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
              <span>
                {user?.role === "student" ? "NIM" : "NIP"}: {academicId}
              </span>
              <span>{user?.email || "Belum ada email"}</span>
            </div>

            <p className="text-xs leading-relaxed text-muted">
              <span className="font-medium text-foreground">
                Bidang Minat &amp; Karir:
              </span>{" "}
              {interests.length > 0
                ? interests.join(", ")
                : "Belum diatur. Perbarui melalui Edit Profil."}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start md:self-center">
          <button
            type="button"
            onClick={onOpenEditModal}
            className={actionButtonClass}
          >
            Edit Profil
          </button>
          <button
            type="button"
            onClick={onRefreshProfile}
            disabled={isRefreshing}
            title="Sinkronkan data profil terbaru dari basis data lokal FTMM"
            className={actionButtonClass}
          >
            {isRefreshing ? "Memperbarui..." : "Sinkronkan"}
          </button>
        </div>
      </div>

      {refreshSuccess && (
        <div
          role="status"
          className="mt-4 flex items-center gap-2 rounded-xl border border-success/30 bg-success-bg px-3 py-2.5 text-xs text-success"
        >
          <Check className="h-4 w-4" aria-hidden="true" />
          Data profil berhasil disinkronkan dengan basis data lokal FTMM.
        </div>
      )}

      {refreshError && (
        <div
          role="alert"
          className="mt-4 rounded-xl border border-orange/30 bg-orange/10 px-3 py-2.5 text-xs text-orange"
        >
          {refreshError}
        </div>
      )}
    </div>
  )
}
