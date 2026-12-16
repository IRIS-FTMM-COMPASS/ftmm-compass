import { useState, type FormEvent } from "react"
import { AlertCircle, Check } from "lucide-react"
import EditProfileModal from "@/features/profile/components/EditProfileModal"
import ProfileBody from "@/features/profile/components/ProfileBody"
import ProfileHeader from "@/features/profile/components/ProfileHeader"
import { useProfileEditor } from "@/features/profile/hooks/useProfileEditor"
import { useAcademicPeriod } from "@/shared/academic-period/academic"
import {
  authService,
  authErrorMessage,
  fieldError,
} from "@/features/auth/authService"

const INPUT_CLASS =
  "min-h-11 w-full rounded-xl border border-border bg-surface px-4 text-foreground placeholder:text-muted transition-colors focus:border-blue-700 focus:outline-none focus:ring-1 focus:ring-blue-700 disabled:cursor-not-allowed disabled:opacity-70"

function FieldMessage({ message }: { message: string | null }) {
  if (!message) return null

  return (
    <p className="mt-1 text-xs text-orange" role="alert">
      {message}
    </p>
  )
}

function ChangePasswordForm() {
  const [currentPassword, setCurrentPassword] = useState("")
  const [newPassword, setNewPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const [success, setSuccess] = useState(false)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()

    setError(null)
    setSuccess(false)

    if (newPassword !== confirmPassword) {
      setError(new Error("Konfirmasi kata sandi baru tidak sama."))
      return
    }

    setIsSaving(true)

    try {
      await authService.changePassword({
        current_password: currentPassword,
        new_password: newPassword,
      })
      setCurrentPassword("")
      setNewPassword("")
      setConfirmPassword("")
      setSuccess(true)
    } catch (err: unknown) {
      setError(err)
    } finally {
      setIsSaving(false)
    }
  }

  const generalError =
    error &&
    !fieldError(error, "current_password") &&
    !fieldError(error, "new_password")
      ? authErrorMessage(error, "Kata sandi gagal diperbarui.")
      : null

  return (
    <section
      aria-labelledby="change-password-title"
      className="rounded-2xl border border-border bg-surface p-6 md:p-8"
    >
      <div className="mb-5 border-b border-border pb-4">
        <h3
          id="change-password-title"
          className="font-heading text-xl font-bold brand-gradient bg-clip-text text-transparent"
        >
          Ganti Kata Sandi
        </h3>
        <p className="mt-1 text-sm text-muted">
          Perbarui kata sandi secara berkala. Sesi Anda tetap aktif setelah
          perubahan.
        </p>
      </div>

      {generalError && (
        <div
          className="mb-4 flex items-start gap-2 rounded-xl border border-orange/30 bg-orange/10 p-3 text-sm text-orange"
          role="alert"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{generalError}</span>
        </div>
      )}
      {success && (
        <div
          className="mb-4 flex items-start gap-2 rounded-xl border border-success/30 bg-success-bg p-3 text-sm text-success"
          role="status"
        >
          <Check className="mt-0.5 h-4 w-4 shrink-0" />
          <span>Kata sandi berhasil diperbarui.</span>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="grid grid-cols-1 gap-4 md:grid-cols-3"
      >
        <div className="space-y-1.5">
          <label
            htmlFor="current-password"
            className="text-sm font-medium text-foreground"
          >
            Kata Sandi Saat Ini
          </label>
          <input
            id="current-password"
            type="password"
            required
            autoComplete="current-password"
            placeholder="Masukkan kata sandi saat ini"
            className={INPUT_CLASS}
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            aria-invalid={Boolean(fieldError(error, "current_password"))}
            disabled={isSaving}
          />
          <FieldMessage message={fieldError(error, "current_password")} />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="new-password"
            className="text-sm font-medium text-foreground"
          >
            Kata Sandi Baru
          </label>
          <input
            id="new-password"
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            placeholder="Minimal delapan karakter"
            className={INPUT_CLASS}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            aria-invalid={Boolean(fieldError(error, "new_password"))}
            disabled={isSaving}
          />
          <FieldMessage message={fieldError(error, "new_password")} />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="confirm-password"
            className="text-sm font-medium text-foreground"
          >
            Ulangi Kata Sandi Baru
          </label>
          <input
            id="confirm-password"
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            placeholder="Ulangi kata sandi baru"
            className={INPUT_CLASS}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            disabled={isSaving}
          />
        </div>

        <div className="flex justify-end md:col-span-3">
          <button
            type="submit"
            disabled={isSaving}
            className="inline-flex min-h-9 cursor-pointer items-center justify-center rounded-full brand-gradient px-4 text-xs font-semibold text-white transition hover:brightness-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-70"
          >
            {isSaving ? "Menyimpan perubahan..." : "Perbarui Kata Sandi"}
          </button>
        </div>
      </form>
    </section>
  )
}

export default function Profile() {
  const { period } = useAcademicPeriod()
  const editor = useProfileEditor()

  return (
    <div className="w-full space-y-6 pb-12 animate-in fade-in duration-300">
      <ProfileHeader
        user={editor.user}
        academicId={editor.academicId}
        isRefreshing={editor.isRefreshing}
        refreshSuccess={editor.refreshSuccess}
        refreshError={editor.refreshError}
        onOpenEditModal={editor.handleOpenEditModal}
        onRefreshProfile={editor.handleRefreshProfile}
      />
      <ProfileBody
        user={editor.user}
        studentProfile={editor.studentProfile}
        academicId={editor.academicId}
        period={period}
      />
      <ChangePasswordForm />
      <EditProfileModal
        isOpen={editor.isEditModalOpen}
        user={editor.user}
        academicId={editor.academicId}
        editPhone={editor.editPhone}
        onPhoneChange={editor.setEditPhone}
        editInterests={editor.editInterests}
        onInterestsChange={editor.setEditInterests}
        isSaving={editor.isSavingProfile}
        saveError={editor.saveErrorMessage}
        saveSuccess={editor.saveSuccessMessage}
        onClose={editor.closeEditModal}
        onSubmit={editor.handleSaveProfile}
      />
    </div>
  )
}
