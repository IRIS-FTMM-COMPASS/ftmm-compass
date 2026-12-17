import { Check, Lock, ShieldCheck, X } from "lucide-react"
import type { AuthUser } from "@/features/auth/authService"
import ModalShell from "@/shared/ui/course/ModalShell"
import { useDiscardGuard } from "@/shared/hooks/useDiscardGuard"

const ACADEMIC_LOCK_NOTICE =
  "tidak dapat diubah secara mandiri; perubahan hanya oleh admin FTMM Compass"

const INPUT_CLASS =
  "min-h-11 w-full rounded-xl border border-border bg-surface px-4 text-sm text-foreground placeholder:text-muted transition-colors focus:border-blue-700 focus:outline-none focus:ring-1 focus:ring-blue-700 disabled:cursor-not-allowed disabled:opacity-70"

interface EditProfileModalProps {
  isOpen: boolean
  user: AuthUser | null
  academicId: string
  editPhone: string
  onPhoneChange: (value: string) => void
  editInterests: string
  onInterestsChange: (value: string) => void
  isSaving: boolean
  saveError: string | null
  saveSuccess: string | null
  onClose: () => void
  onSubmit: (event: React.FormEvent) => void
}

export default function EditProfileModal({
  isOpen,
  user,
  academicId,
  editPhone,
  onPhoneChange,
  editInterests,
  onInterestsChange,
  isSaving,
  saveError,
  saveSuccess,
  onClose,
  onSubmit,
}: EditProfileModalProps) {
  const { requestClose, discardDialog } = useDiscardGuard({
    dirty:
      !isSaving &&
      (editPhone !== (user?.phone_number || "") ||
        editInterests !== (user?.career_interests?.join(", ") || "")),
    onClose,
  })

  if (!isOpen) return null

  return (
    <>
      <ModalShell
        onClose={requestClose}
        labelledBy="edit-profile-title"
        overlayClassName="bg-black/60 backdrop-blur-xs animate-in fade-in duration-200"
        panelClassName="max-h-[90vh] w-full max-w-lg space-y-5 overflow-y-auto rounded-2xl border border-border bg-surface p-6 shadow-2xl animate-in zoom-in-95 duration-200"
      >
        <div className="flex items-start justify-between gap-3">
          <h3
            id="edit-profile-title"
            className="font-heading text-lg font-bold brand-gradient bg-clip-text text-transparent"
          >
            Edit Profil
          </h3>
          <button
            type="button"
            onClick={requestClose}
            aria-label="Tutup"
            className="-mr-2 -mt-2 inline-flex min-h-9 min-w-11 cursor-pointer items-center justify-center rounded-full text-muted transition-colors hover:bg-accent hover:text-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {user?.role === "admin" ? (
          <div className="flex items-start gap-2.5 rounded-xl border border-border bg-background p-3.5 text-xs text-muted">
            <ShieldCheck
              className="mt-0.5 h-4 w-4 shrink-0 text-navy"
              aria-hidden="true"
            />
            <div>
              <p className="font-semibold text-foreground">
                Hak Akses Super Administrator
              </p>
              <p className="mt-0.5">
                Akun memiliki wewenang penuh untuk mengelola katalog kurikulum,
                periode survei mata kuliah pilihan pra-KRS, dan konfigurasi
                operasional akademik fakultas.
              </p>
            </div>
          </div>
        ) : (
          <div className="flex items-start gap-2.5 rounded-xl border border-border bg-background p-3.5 text-xs text-muted">
            <Lock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <div>
              <p className="font-semibold text-foreground">
                Data Identitas Akademik Terkunci
              </p>
              <p className="mt-0.5">
                NIM/NIP ({academicId}), Program Studi (
                {user?.unit_name || "FTMM"}), dan Hak Akses ({user?.role}){" "}
                {ACADEMIC_LOCK_NOTICE}.
              </p>
            </div>
          </div>
        )}

        <form onSubmit={onSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="profile-phone"
              className="block text-sm font-medium text-foreground"
            >
              Nomor WhatsApp / Telepon
            </label>
            <input
              id="profile-phone"
              type="tel"
              value={editPhone}
              onChange={(e) => onPhoneChange(e.target.value)}
              placeholder="Contoh: 081234567890"
              className={INPUT_CLASS}
            />
          </div>

          {user?.role === "student" && (
            <div className="space-y-1.5">
              <label
                htmlFor="profile-interests"
                className="block text-sm font-medium text-foreground"
              >
                Bidang Minat &amp; Karir
              </label>
              <input
                id="profile-interests"
                type="text"
                value={editInterests}
                onChange={(e) => onInterestsChange(e.target.value)}
                placeholder="Contoh: Machine Learning, Data Science, Web Backend"
                className={INPUT_CLASS}
              />
              <p className="text-xs leading-relaxed text-muted">
                Pisahkan beberapa bidang dengan koma. Minat ini ditampilkan pada
                header profil dan digunakan Compass AI untuk merekomendasikan
                mata kuliah pilihan.
              </p>
            </div>
          )}

          {saveError && (
            <p
              role="alert"
              className="rounded-xl border border-orange/30 bg-orange/10 p-3 text-xs text-orange"
            >
              {saveError}
            </p>
          )}

          {saveSuccess && (
            <p
              role="status"
              className="flex items-center gap-1.5 rounded-xl border border-success/30 bg-success-bg p-3 text-xs text-success"
            >
              <Check className="h-4 w-4" aria-hidden="true" />
              {saveSuccess}
            </p>
          )}

          <div className="grid grid-cols-2 gap-3 pt-2">
            <button
              type="button"
              onClick={requestClose}
              disabled={isSaving}
              className="inline-flex min-h-9 w-full cursor-pointer items-center justify-center rounded-full border border-border bg-surface px-4 text-xs font-semibold text-navy transition-colors hover:border-danger/40 hover:bg-danger-bg hover:text-danger focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex min-h-9 w-full cursor-pointer items-center justify-center rounded-full brand-gradient px-4 text-xs font-semibold text-white transition hover:brightness-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSaving ? "Menyimpan..." : "Simpan perubahan"}
            </button>
          </div>
        </form>
      </ModalShell>
      {discardDialog}
    </>
  )
}
