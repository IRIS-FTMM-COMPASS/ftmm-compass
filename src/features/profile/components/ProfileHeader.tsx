import { User } from "lucide-react"
import type { AuthUser } from "@/features/auth/authService"
import { getInitials } from "@/shared/utils"

interface ProfileHeaderProps {
  user: AuthUser | null
  academicId: string
  onOpenEditModal: () => void
}

const actionButtonClass =
  "inline-flex min-h-9 min-w-11 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-border bg-surface px-4 text-xs font-semibold text-navy transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"

export default function ProfileHeader({
  user,
  academicId,
  onOpenEditModal,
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

            <div className="space-y-0.5 text-xs font-normal leading-relaxed text-muted">
              <p>
                {user?.role === "student" ? "NIM" : "NIP"} {academicId}
              </p>
              <p>{user?.email || "Belum ada email"}</p>
              {user?.role === "student" && (
                <p>
                  Bidang Minat &amp; Karir:{" "}
                  {interests.length > 0
                    ? interests.join(", ")
                    : "Belum diatur. Perbarui melalui Edit Profil."}
                </p>
              )}
            </div>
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
        </div>
      </div>
    </div>
  )
}
