import { AlertCircle, Search } from "lucide-react"
import {
  Fragment,
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react"
import { cn } from "@/shared/utils"
import { useDiscardGuard } from "@/shared/hooks/useDiscardGuard"
import {
  authService,
  authErrorMessage,
  copyToClipboard,
  downloadTextFile,
  fieldError,
  type AdminAccount,
  type AdminAcademicIdentityUpdate,
  type AdminAuthorityTrace,
} from "@/features/auth/authService"
import ConfirmDialog, {
  type ConfirmDialogValues,
} from "@/shared/ui/ConfirmDialog"
import StatusLabel from "@/shared/ui/StatusLabel"
import { TablePager } from "@/shared/ui/TableControls"

const ADMIN_ROLE_LABELS: Record<string, string> = {
  admin: "Administrator",

  lecturer: "Dosen",

  student: "Mahasiswa",
}

const ADMIN_INPUT_CLASS =
  "w-full min-h-11 rounded-xl border border-border bg-surface px-3 text-sm text-foreground placeholder:text-muted focus:border-blue-700 focus:ring-1 focus:ring-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 transition-colors disabled:opacity-70"

const ADMIN_ACTION_CLASS =
  "min-h-9 inline-flex items-center justify-center gap-2 rounded-full px-4 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"

const ADMIN_FILTER_SELECT_CLASS =
  "h-9 cursor-pointer rounded-lg border border-border bg-background px-3 text-xs font-medium text-foreground transition-colors hover:border-cyan-500 focus:border-blue-700 focus:outline-none focus:ring-1 focus:ring-blue-700"

const TRACE_PAGE_SIZE = 10

interface StatusAction {
  kind: "status"
  account: AdminAccount
  nextActive: boolean
}

interface ResetAction {
  kind: "reset"
  account: AdminAccount
}

interface AnonymizeAction {
  kind: "anonymize"
  account: AdminAccount
}

type AccountAction = StatusAction | ResetAction | AnonymizeAction

const TRACE_ACTION_LABELS: Record<string, string> = {
  status_change: "Perubahan status",
  password_reset: "Reset kata sandi",
  profile_correction: "Koreksi identitas akademik",
  anonymize: "Anonimisasi akun",
  instructor_reference_create: "Tambah pengajar",
  instructor_reference_order: "Ubah urutan pengajar",
  course_quota_change: "Ubah kuota mata kuliah",
  course_availability_change: "Ubah ketersediaan mata kuliah",
  class_instructor_assignment_solver_fallback: "Fallback penugasan dosen",
}

function traceSnapshotLabel(raw: string | null): string {
  if (!raw) return "Tidak tersedia"

  try {
    const parsed: unknown = JSON.parse(raw)

    if (
      parsed !== null &&
      typeof parsed === "object" &&
      !Array.isArray(parsed)
    ) {
      const snapshot = parsed as Record<string, unknown>

      const name =
        typeof snapshot.full_name === "string" ? snapshot.full_name : ""

      const identity =
        typeof snapshot.student_number === "string"
          ? snapshot.student_number
          : typeof snapshot.email === "string"
            ? snapshot.email
            : ""

      const label = [name, identity].filter(Boolean).join(", ")

      if (label) return label
    }
  } catch {
    // Snapshot bukan JSON: tampilkan teks aslinya.
  }

  return raw
}

function traceTimeLabel(value: string): string {
  if (!value) return "Tidak tersedia"

  const parsed = new Date(value)

  return Number.isNaN(parsed.getTime())
    ? value
    : parsed.toLocaleString("id-ID", {
        dateStyle: "medium",

        timeStyle: "short",
      })
}

function accountStatusLabel(
  account: AdminAccount,

  anonymized: boolean,
): string {
  if (anonymized || account.anonymized_at) return "Akun dianonimisasi"

  return account.is_active ? "Aktif" : "Akun nonaktif"
}

function AdminFieldMessage({ message }: { message: string | null }) {
  if (!message) return null

  return (
    <p className="mt-1 text-xs text-orange" role="alert">
      {message}
    </p>
  )
}

export default function AdminAccountsPage() {
  const [items, setItems] = useState<AdminAccount[]>([])

  const [total, setTotal] = useState(0)

  const [page, setPage] = useState(1)

  const [pages, setPages] = useState(1)

  const pageSize = 20

  const [searchInput, setSearchInput] = useState("")

  const [search, setSearch] = useState("")

  const [role, setRole] = useState("all")

  const [status, setStatus] = useState("all")

  const [isLoading, setIsLoading] = useState(false)

  const [error, setError] = useState<unknown>(null)

  const [success, setSuccess] = useState<string | null>(null)

  const [action, setAction] = useState<AccountAction | null>(null)

  const [actionBusy, setActionBusy] = useState(false)

  const [actionError, setActionError] = useState<string | null>(null)

  const [anonymizedIds, setAnonymizedIds] = useState<Set<string>>(
    () => new Set<string>(),
  )

  const [identityEditorId, setIdentityEditorId] = useState<string | null>(null)

  const [identityForm, setIdentityForm] = useState({
    study_program_id: "",

    admission_year: "",

    student_number: "",

    current_semester: "",

    reason: "",
  })

  const [identityInitialForm, setIdentityInitialForm] = useState({
    study_program_id: "",

    admission_year: "",

    student_number: "",

    current_semester: "",

    reason: "",
  })

  const identityDirty =
    identityEditorId !== null &&
    (identityForm.study_program_id !== identityInitialForm.study_program_id ||
      identityForm.admission_year !== identityInitialForm.admission_year ||
      identityForm.student_number !== identityInitialForm.student_number ||
      identityForm.current_semester !== identityInitialForm.current_semester ||
      identityForm.reason !== identityInitialForm.reason)

  const {
    requestClose: requestCloseIdentity,
    requestDispose: requestDisposeIdentity,
    discardDialog: identityDiscardDialog,
  } = useDiscardGuard({
    dirty: identityDirty,
    onClose: () => setIdentityEditorId(null),
  })

  const [identityBusy, setIdentityBusy] = useState(false)

  const [identityError, setIdentityError] = useState<unknown>(null)

  const identityLoadRef = useRef(0)

  const identitySubmittingRef = useRef(false)

  const [temporaryPassword, setTemporaryPassword] = useState<string | null>(
    null,
  )

  const [copyMessage, setCopyMessage] = useState<string | null>(null)

  useEffect(() => {
    if (!temporaryPassword) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return
      setTemporaryPassword(null)
      setCopyMessage(null)
    }
    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [temporaryPassword])

  const [reloadToken, setReloadToken] = useState(0)

  const reload = useCallback(() => setReloadToken((value) => value + 1), [])

  const [traces, setTraces] = useState<AdminAuthorityTrace[]>([])

  const [traceTotal, setTraceTotal] = useState(0)

  const [tracePage, setTracePage] = useState(1)

  const [tracePages, setTracePages] = useState(1)

  const [traceLoading, setTraceLoading] = useState(false)

  const [traceError, setTraceError] = useState<unknown>(null)

  useEffect(() => {
    let isCurrent = true

    setTraceLoading(true)

    setTraceError(null)

    authService

      .listAuthorityTraces({ page: tracePage, page_size: TRACE_PAGE_SIZE })

      .then((result) => {
        if (!isCurrent) return

        setTraces(result.items)

        setTraceTotal(result.total)

        setTracePages(result.pages)
      })

      .catch((err: unknown) => {
        if (isCurrent) setTraceError(err)
      })

      .finally(() => {
        if (isCurrent) setTraceLoading(false)
      })

    return () => {
      isCurrent = false
    }
  }, [tracePage, reloadToken])

  useEffect(() => {
    let isCurrent = true

    setIsLoading(true)

    setError(null)

    authService

      .listAccounts({ search, role, status, page, page_size: pageSize })

      .then((result) => {
        if (!isCurrent) return

        setItems(result.items)

        setTotal(result.total)

        setPages(result.pages)
      })

      .catch((err: unknown) => {
        if (isCurrent) setError(err)
      })

      .finally(() => {
        if (isCurrent) setIsLoading(false)
      })

    return () => {
      isCurrent = false
    }
  }, [search, role, status, page, reloadToken])

  const applyFilters = (e: FormEvent) => {
    e.preventDefault()

    setPage(1)

    setSearch(searchInput.trim())

    reload()
  }

  const applySelection = (nextRole: string, nextStatus: string) => {
    setPage(1)

    setRole(nextRole)

    setStatus(nextStatus)

    reload()
  }

  const openAction = (next: AccountAction) => {
    setAction(next)

    setActionBusy(false)

    setActionError(null)

    setSuccess(null)
  }

  const confirmAction = async (values: ConfirmDialogValues) => {
    if (!action || actionBusy) return

    setActionBusy(true)

    setActionError(null)

    const currentAction = action

    try {
      if (currentAction.kind === "status") {
        await authService.setAccountStatus(
          currentAction.account.user_id,

          currentAction.nextActive,

          values.reason || undefined,
        )

        setSuccess(
          currentAction.nextActive
            ? "Akun berhasil diaktifkan kembali. Token lama tetap tidak berlaku."
            : "Akun nonaktif berhasil diterapkan. Login terblokir dan sesi aktif terputus.",
        )
      } else if (currentAction.kind === "reset") {
        const result = await authService.resetAccountPassword(
          currentAction.account.user_id,

          values.reason || undefined,
        )

        if (result.temporary_password) {
          setTemporaryPassword(result.temporary_password)

          setCopyMessage(null)
        }

        setSuccess("Kata sandi akun berhasil direset.")
      } else {
        await authService.anonymizeAccount(
          currentAction.account.user_id,

          currentAction.account.student_number ?? currentAction.account.email,

          values.reason,
        )

        setAnonymizedIds((previous) =>
          new Set(previous).add(currentAction.account.user_id),
        )

        setSuccess(
          "Akun dianonimisasi. Data pribadi dibersihkan dan riwayat akademik tetap tersimpan.",
        )
      }

      setAction(null)

      reload()
    } catch (err: unknown) {
      setActionError(authErrorMessage(err, "Aksi gagal. Silakan coba lagi."))
    } finally {
      setActionBusy(false)
    }
  }

  const beginIdentityEdit = (account: AdminAccount) => {
    const loadId = identityLoadRef.current + 1

    identityLoadRef.current = loadId

    setIdentityError(null)

    const seeded = {
      study_program_id: account.study_program_id ?? "",

      admission_year: account.admission_year?.toString() ?? "",

      student_number: account.student_number ?? "",

      current_semester: account.current_semester?.toString() ?? "",

      reason: "",
    }

    setIdentityForm(seeded)

    setIdentityInitialForm(seeded)

    setIdentityEditorId(account.user_id)

    const needsProfileFallback =
      !account.study_program_id ||
      account.admission_year == null ||
      !account.student_number ||
      account.current_semester == null

    if (!needsProfileFallback) return

    void authService

      .getAcademicIdentity(account.user_id)

      .then((profile) => {
        if (identityLoadRef.current !== loadId) return

        const resolved = {
          study_program_id:
            seeded.study_program_id || profile.study_program_id || "",

          admission_year:
            seeded.admission_year || profile.admission_year?.toString() || "",

          student_number: seeded.student_number || profile.student_number || "",

          current_semester:
            seeded.current_semester ||
            profile.current_semester?.toString() ||
            "",

          reason: "",
        }

        setIdentityInitialForm(resolved)

        setIdentityForm((previous) => ({
          study_program_id:
            previous.study_program_id || resolved.study_program_id,

          admission_year: previous.admission_year || resolved.admission_year,

          student_number: previous.student_number || resolved.student_number,

          current_semester:
            previous.current_semester || resolved.current_semester,

          reason: previous.reason,
        }))
      })

      .catch(() => {
        // Nilai dari daftar akun tetap dipakai bila prefill gagal dimuat.
      })
  }

  const openIdentityEditor = (account: AdminAccount) => {
    if (identityEditorId === account.user_id) {
      requestCloseIdentity()

      return
    }

    if (identityDirty) {
      requestDisposeIdentity(() => beginIdentityEdit(account))

      return
    }

    beginIdentityEdit(account)
  }

  const saveIdentity = async (event: FormEvent, account: AdminAccount) => {
    event.preventDefault()

    if (identityBusy || identitySubmittingRef.current) return

    identitySubmittingRef.current = true

    setIdentityBusy(true)

    setIdentityError(null)

    const payload: AdminAcademicIdentityUpdate = {
      study_program_id: identityForm.study_program_id.trim(),

      admission_year: Number(identityForm.admission_year),

      student_number: identityForm.student_number.trim(),

      current_semester: Number(identityForm.current_semester),

      reason: identityForm.reason.trim(),
    }

    try {
      const updated = await authService.updateAcademicIdentity(
        account.user_id,
        payload,
      )

      setIdentityEditorId(null)

      setSuccess(
        updated.needs_revalidation
          ? "Data identitas akademik terkunci berhasil dikoreksi. Mahasiswa perlu validasi ulang."
          : "Data identitas akademik berhasil dikoreksi.",
      )

      reload()
    } catch (err: unknown) {
      setIdentityError(err)
    } finally {
      identitySubmittingRef.current = false

      setIdentityBusy(false)
    }
  }

  const copyTemporaryPassword = async () => {
    if (!temporaryPassword) return

    const copied = await copyToClipboard(temporaryPassword)

    setCopyMessage(
      copied
        ? "Kata sandi sementara berhasil disalin."
        : "Kata sandi tidak dapat disalin otomatis. Silakan salin secara manual.",
    )
  }

  const downloadTemporaryPassword = () => {
    if (!temporaryPassword) return

    downloadTextFile(
      "kata-sandi-sementara-ftmm-compass.txt",

      `Kata Sandi Sementara FTMM Compass\n\nKata sandi: ${temporaryPassword}\n\nGunakan kata sandi ini sekali dan segera ganti setelah masuk.\n`,
    )
  }

  const generalError = error
    ? authErrorMessage(error, "Daftar akun tidak dapat dimuat.")
    : null

  const dialogConfirmationTarget =
    action?.kind === "anonymize"
      ? action.account.role === "student"
        ? action.account.student_number || action.account.email || ""
        : action.account.email
      : ""

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <header className="space-y-1">
        <h1 className="font-heading text-2xl font-bold brand-gradient bg-clip-text text-transparent md:text-3xl">
          Manajemen Akun
        </h1>
        <p className="max-w-3xl text-sm text-muted">
          Kelola akun, status, dan kata sandi pengguna FTMM Compass.
        </p>
      </header>

      <section className="rounded-xl border border-border bg-surface p-4">
        <form onSubmit={applyFilters} className="space-y-3">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
              aria-hidden="true"
            />
            <label className="sr-only" htmlFor="account-search">
              Cari akun
            </label>
            <input
              id="account-search"
              type="search"
              placeholder="Cari nama, email, atau NIM/NIP"
              className={cn(ADMIN_INPUT_CLASS, "pl-9")}
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="sr-only" htmlFor="account-role">
              Peran
            </label>
            <select
              id="account-role"
              className={ADMIN_FILTER_SELECT_CLASS}
              value={role}
              onChange={(e) => applySelection(e.target.value, status)}
            >
              <option value="all">Semua peran</option>
              <option value="student">Mahasiswa</option>
              <option value="lecturer">Dosen</option>
              <option value="admin">Administrator</option>
            </select>
            <label className="sr-only" htmlFor="account-status">
              Status
            </label>
            <select
              id="account-status"
              className={ADMIN_FILTER_SELECT_CLASS}
              value={status}
              onChange={(e) => applySelection(role, e.target.value)}
            >
              <option value="all">Semua status</option>
              <option value="active">Aktif</option>
              <option value="inactive">Nonaktif</option>
            </select>
            <button
              type="submit"
              className={cn(
                ADMIN_ACTION_CLASS,
                "brand-gradient text-white hover:brightness-105",
              )}
            >
              Terapkan
            </button>
            <button
              type="button"
              onClick={() => {
                setSearchInput("")
                setSearch("")
                applySelection("all", "all")
              }}
              className="inline-flex h-9 cursor-pointer items-center rounded-lg border border-border bg-background px-4 text-xs font-medium text-muted transition-colors hover:border-cyan-500 hover:text-navy"
            >
              Atur ulang
            </button>
            <span className="ml-auto text-xs tabular-nums text-muted">
              {total} akun
            </span>
          </div>
        </form>

        {generalError && (
          <div
            className="mt-4 flex items-start gap-2 rounded-xl border border-orange/30 bg-orange/10 p-3 text-sm text-navy"
            role="alert"
          >
            <AlertCircle
              className="mt-0.5 h-4 w-4 flex-shrink-0 text-orange"
              aria-hidden="true"
            />
            <span>{generalError}</span>
          </div>
        )}
        {success && (
          <div
            className="mt-4 rounded-xl border border-teal/40 bg-teal/15 p-3 text-sm text-navy"
            role="status"
          >
            {success}
          </div>
        )}
      </section>

      <section className="rounded-xl border border-border bg-surface overflow-hidden">
        <p className="border-b border-border px-4 py-2 text-[11px] text-muted md:hidden">
          Geser tabel ke samping untuk melihat seluruh aksi.
        </p>
        <div
          role="region"
          aria-label="Tabel daftar akun"
          tabIndex={0}
          className="overflow-x-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <table className="w-full min-w-[520px] text-sm md:min-w-[760px]">
            <thead className="bg-secondary text-left text-xs uppercase tracking-wide text-navy/80">
              <tr>
                <th className="px-4 py-3 font-semibold">Nama</th>
                <th className="hidden px-4 py-3 font-semibold md:table-cell">
                  Email
                </th>
                <th className="px-4 py-3 font-semibold">Peran</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="hidden px-4 py-3 font-semibold md:table-cell">
                  NIM / NIP
                </th>
                <th className="px-4 py-3 font-semibold">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-muted">
                    Memuat daftar akun
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-muted">
                    Tidak ada akun yang cocok dengan filter.
                  </td>
                </tr>
              ) : (
                items.map((account) => {
                  const isAnonymized =
                    Boolean(account.anonymized_at) ||
                    anonymizedIds.has(account.user_id)

                  const isStudent = account.role === "student"

                  const isLecturerAccount = account.role === "lecturer"

                  const identityNumber = isStudent
                    ? account.student_number
                    : isLecturerAccount
                      ? account.employee_number
                      : null

                  const hasAcademicProfile = isStudent || isLecturerAccount

                  const isActionBusy =
                    actionBusy && action?.account.user_id === account.user_id

                  return (
                    <Fragment key={account.user_id}>
                      <tr className="hover:bg-secondary/60">
                        <td className="px-4 py-3 font-medium text-foreground">
                          <span className="block">
                            {account.full_name || "Tidak tersedia"}
                          </span>
                          <span className="mt-1 block break-all text-xs font-normal text-muted md:hidden">
                            {account.email}
                          </span>
                          {hasAcademicProfile && (
                            <span className="mt-1 block font-mono text-xs font-normal text-muted md:hidden">
                              {identityNumber ??
                                (isStudent
                                  ? "NIM belum diatur"
                                  : "NIP belum diatur")}
                            </span>
                          )}
                        </td>
                        <td className="hidden px-4 py-3 text-muted md:table-cell">
                          {account.email}
                        </td>
                        <td className="px-4 py-3 text-muted">
                          {ADMIN_ROLE_LABELS[account.role] ?? account.role}
                        </td>
                        <td className="px-4 py-3">
                          <StatusLabel
                            variant={
                              account.is_active && !isAnonymized
                                ? "success"
                                : "warning"
                            }
                          >
                            {accountStatusLabel(account, isAnonymized)}
                          </StatusLabel>
                          {isStudent && account.needs_revalidation && (
                            <span className="mt-1 block text-xs font-medium text-navy">
                              perlu validasi ulang
                            </span>
                          )}
                        </td>
                        <td className="hidden px-4 py-3 text-muted font-mono md:table-cell">
                          {identityNumber ?? "Tidak tersedia"}
                          {hasAcademicProfile && account.study_program && (
                            <span className="mt-1 block font-sans text-xs text-muted">
                              {account.study_program}
                              {isStudent && account.admission_year
                                ? `, ${account.admission_year}`
                                : ""}
                              {isLecturerAccount &&
                              account.is_program_coordinator
                                ? ", Koordinator"
                                : ""}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              disabled={isAnonymized || isActionBusy}
                              onClick={() =>
                                openAction({
                                  kind: "status",

                                  account,

                                  nextActive: !account.is_active,
                                })
                              }
                              className={cn(
                                ADMIN_ACTION_CLASS,
                                "border border-border bg-surface px-3 text-navy hover:bg-accent",
                              )}
                            >
                              {account.is_active ? "Nonaktifkan" : "Aktifkan"}
                            </button>
                            <button
                              type="button"
                              disabled={isAnonymized || isActionBusy}
                              onClick={() =>
                                openAction({ kind: "reset", account })
                              }
                              className={cn(
                                ADMIN_ACTION_CLASS,
                                "border border-orange/40 bg-surface px-3 text-orange hover:bg-orange/10",
                              )}
                            >
                              Reset sandi
                            </button>
                            {isStudent && (
                              <button
                                type="button"
                                disabled={isAnonymized || identityBusy}
                                aria-expanded={
                                  identityEditorId === account.user_id
                                }
                                onClick={() => openIdentityEditor(account)}
                                className={cn(
                                  ADMIN_ACTION_CLASS,
                                  "border border-border bg-surface px-3 text-navy hover:bg-accent",
                                )}
                              >
                                Koreksi identitas
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={isAnonymized || isActionBusy}
                              onClick={() =>
                                openAction({ kind: "anonymize", account })
                              }
                              className={cn(
                                ADMIN_ACTION_CLASS,
                                "border border-orange/40 bg-surface px-3 text-orange hover:bg-orange/10",
                              )}
                            >
                              Anonimisasi
                            </button>
                          </div>
                        </td>
                      </tr>

                      {isStudent && identityEditorId === account.user_id && (
                        <tr className="bg-secondary/50">
                          <td colSpan={6} className="px-4 py-4">
                            <form
                              onSubmit={(event) =>
                                void saveIdentity(event, account)
                              }
                              className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-4"
                            >
                              <div className="md:col-span-2 lg:col-span-4">
                                <h3 className="font-heading font-semibold brand-gradient bg-clip-text text-transparent">
                                  Data identitas akademik terkunci
                                </h3>
                                <p className="mt-1 text-xs text-muted">
                                  Hanya admin FTMM Compass yang dapat mengubah
                                  program studi, angkatan, NIM, dan semester
                                  aktif.
                                </p>
                              </div>
                              <div className="space-y-1.5">
                                <label
                                  htmlFor={`identity-program-${account.user_id}`}
                                  className="block text-xs font-semibold text-foreground"
                                >
                                  ID program studi *
                                </label>
                                <input
                                  id={`identity-program-${account.user_id}`}
                                  type="text"
                                  required
                                  value={identityForm.study_program_id}
                                  onChange={(event) =>
                                    setIdentityForm((previous) => ({
                                      ...previous,

                                      study_program_id: event.target.value,
                                    }))
                                  }
                                  placeholder="ID program studi"
                                  aria-invalid={Boolean(
                                    fieldError(
                                      identityError,

                                      "study_program_id",
                                    ),
                                  )}
                                  className={ADMIN_INPUT_CLASS}
                                />
                                <AdminFieldMessage
                                  message={fieldError(
                                    identityError,

                                    "study_program_id",
                                  )}
                                />
                              </div>
                              <div className="space-y-1.5">
                                <label
                                  htmlFor={`identity-year-${account.user_id}`}
                                  className="block text-xs font-semibold text-foreground"
                                >
                                  Angkatan *
                                </label>
                                <input
                                  id={`identity-year-${account.user_id}`}
                                  type="number"
                                  min={1900}
                                  max={2100}
                                  required
                                  value={identityForm.admission_year}
                                  onChange={(event) =>
                                    setIdentityForm((previous) => ({
                                      ...previous,

                                      admission_year: event.target.value,
                                    }))
                                  }
                                  aria-invalid={Boolean(
                                    fieldError(identityError, "admission_year"),
                                  )}
                                  className={ADMIN_INPUT_CLASS}
                                />
                                <AdminFieldMessage
                                  message={fieldError(
                                    identityError,

                                    "admission_year",
                                  )}
                                />
                              </div>
                              <div className="space-y-1.5">
                                <label
                                  htmlFor={`identity-nim-${account.user_id}`}
                                  className="block text-xs font-semibold text-foreground"
                                >
                                  NIM *
                                </label>
                                <input
                                  id={`identity-nim-${account.user_id}`}
                                  type="text"
                                  required
                                  value={identityForm.student_number}
                                  onChange={(event) =>
                                    setIdentityForm((previous) => ({
                                      ...previous,

                                      student_number: event.target.value,
                                    }))
                                  }
                                  placeholder="NIM mahasiswa"
                                  aria-invalid={Boolean(
                                    fieldError(identityError, "student_number"),
                                  )}
                                  className={ADMIN_INPUT_CLASS}
                                />
                                <AdminFieldMessage
                                  message={fieldError(
                                    identityError,

                                    "student_number",
                                  )}
                                />
                              </div>
                              <div className="space-y-1.5">
                                <label
                                  htmlFor={`identity-semester-${account.user_id}`}
                                  className="block text-xs font-semibold text-foreground"
                                >
                                  Semester aktif (otomatis)
                                </label>
                                <input
                                  id={`identity-semester-${account.user_id}`}
                                  type="text"
                                  inputMode="numeric"
                                  readOnly
                                  value={identityForm.current_semester}
                                  aria-readonly="true"
                                  aria-invalid={Boolean(
                                    fieldError(
                                      identityError,

                                      "current_semester",
                                    ),
                                  )}
                                  className={cn(
                                    ADMIN_INPUT_CLASS,
                                    "cursor-not-allowed bg-background",
                                  )}
                                />
                                <AdminFieldMessage
                                  message={fieldError(
                                    identityError,

                                    "current_semester",
                                  )}
                                />
                              </div>
                              <div className="space-y-1.5 md:col-span-2 lg:col-span-4">
                                <label
                                  htmlFor={`identity-reason-${account.user_id}`}
                                  className="block text-xs font-semibold text-foreground"
                                >
                                  Alasan koreksi *
                                </label>
                                <textarea
                                  id={`identity-reason-${account.user_id}`}
                                  rows={2}
                                  required
                                  value={identityForm.reason}
                                  onChange={(event) =>
                                    setIdentityForm((previous) => ({
                                      ...previous,

                                      reason: event.target.value,
                                    }))
                                  }
                                  placeholder="Alasan perubahan data identitas akademik"
                                  aria-invalid={Boolean(
                                    fieldError(identityError, "reason"),
                                  )}
                                  className={cn(ADMIN_INPUT_CLASS, "py-2")}
                                />
                                <AdminFieldMessage
                                  message={fieldError(identityError, "reason")}
                                />
                              </div>
                              {Boolean(identityError) && (
                                <div
                                  role="alert"
                                  className="flex items-start gap-2 rounded-xl border border-orange/30 bg-surface p-3 text-sm text-navy md:col-span-2 lg:col-span-4"
                                >
                                  <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0 text-orange" />
                                  <span>
                                    {authErrorMessage(
                                      identityError,

                                      "Koreksi identitas akademik gagal. Periksa kembali nilai yang dimasukkan.",
                                    )}
                                  </span>
                                </div>
                              )}
                              <div className="flex flex-wrap gap-2 md:col-span-2 lg:col-span-4">
                                <button
                                  type="button"
                                  onClick={requestCloseIdentity}
                                  disabled={identityBusy}
                                  className={cn(
                                    ADMIN_ACTION_CLASS,

                                    "border border-border bg-background text-foreground transition-colors hover:border-danger/40 hover:bg-danger-bg hover:text-danger",
                                  )}
                                >
                                  Batal
                                </button>
                                <button
                                  type="submit"
                                  disabled={identityBusy}
                                  className={cn(
                                    ADMIN_ACTION_CLASS,
                                    "brand-gradient text-white hover:brightness-105",
                                  )}
                                >
                                  {identityBusy
                                    ? "Menyimpan..."
                                    : "Simpan koreksi"}
                                </button>
                              </div>
                            </form>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
        <TablePager
          idPrefix="admin-accounts"
          page={page}
          pageCount={Math.max(1, pages)}
          pageSize={pageSize}
          total={total}
          from={total === 0 ? 0 : (page - 1) * pageSize + 1}
          to={
            total === 0
              ? 0
              : Math.min(total, (page - 1) * pageSize + items.length)
          }
          onPage={setPage}
        />
      </section>

      <section className="rounded-xl border border-border bg-surface overflow-hidden">
        <div className="flex flex-wrap items-start justify-between gap-3 px-5 pt-5 md:px-6">
          <div>
            <h2 className="font-heading font-bold text-lg brand-gradient bg-clip-text text-transparent">
              Jejak wewenang admin
            </h2>
            <p className="mt-1 text-xs text-muted">
              Catatan permanen atas tindakan admin pada akun. Entri terbaru
              ditampilkan lebih dulu.
            </p>
          </div>
          <span className="text-xs text-muted">{traceTotal} entri</span>
        </div>
        {Boolean(traceError) && (
          <div
            role="alert"
            className="mx-5 mt-4 flex items-start gap-2 rounded-xl border border-orange/30 bg-surface p-3 text-sm text-navy md:mx-6"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0 text-orange" />
            <span>
              {authErrorMessage(
                traceError,

                "Jejak wewenang admin tidak dapat dimuat.",
              )}
            </span>
          </div>
        )}
        <div className="mt-4 space-y-3 px-4 md:hidden">
          {traceLoading ? (
            <p className="py-8 text-center text-sm text-muted">
              Memuat jejak wewenang admin
            </p>
          ) : traces.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted">
              Belum ada jejak wewenang admin. Aksi pengelolaan akun akan
              tercatat di sini.
            </p>
          ) : (
            traces.map((trace) => (
              <article
                key={trace.trace_id}
                className="space-y-2 rounded-xl border border-border bg-background p-3 text-xs"
              >
                <div className="flex items-start justify-between gap-3">
                  <span className="text-muted">
                    {traceTimeLabel(trace.created_at)}
                  </span>
                  <span className="text-right font-semibold text-navy">
                    {TRACE_ACTION_LABELS[trace.action] ?? trace.action}
                  </span>
                </div>
                <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
                  <dt className="text-muted">Aktor</dt>
                  <dd className="break-words text-foreground">
                    {traceSnapshotLabel(trace.actor_snapshot)}
                  </dd>
                  <dt className="text-muted">Target</dt>
                  <dd className="break-words text-foreground">
                    {traceSnapshotLabel(trace.target_snapshot)}
                  </dd>
                  <dt className="text-muted">Kolom</dt>
                  <dd className="break-words font-mono text-muted">
                    {trace.field_name ?? "Tidak ada"}
                  </dd>
                  <dt className="text-muted">Nilai lama</dt>
                  <dd className="break-words font-mono text-muted">
                    {trace.old_value ?? "Tidak ada"}
                  </dd>
                  <dt className="text-muted">Nilai baru</dt>
                  <dd className="break-words font-mono text-muted">
                    {trace.new_value ?? "Tidak ada"}
                  </dd>
                  <dt className="text-muted">Alasan</dt>
                  <dd className="break-words text-muted">
                    {trace.reason ?? "Tidak ada"}
                  </dd>
                </dl>
              </article>
            ))
          )}
        </div>
        <div
          role="region"
          aria-label="Tabel jejak wewenang admin"
          tabIndex={0}
          className="mt-4 hidden overflow-x-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:block"
        >
          <table className="w-full min-w-[900px] text-sm">
            <thead className="bg-secondary text-left text-xs uppercase tracking-wide text-navy/80">
              <tr>
                <th className="px-4 py-3 font-semibold">Waktu</th>
                <th className="px-4 py-3 font-semibold">Aktor</th>
                <th className="px-4 py-3 font-semibold">Target</th>
                <th className="px-4 py-3 font-semibold">Aksi</th>
                <th className="px-4 py-3 font-semibold">Kolom</th>
                <th className="px-4 py-3 font-semibold">Nilai lama</th>
                <th className="px-4 py-3 font-semibold">Nilai baru</th>
                <th className="px-4 py-3 font-semibold">Alasan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {traceLoading ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-muted">
                    Memuat jejak wewenang admin
                  </td>
                </tr>
              ) : traces.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-muted">
                    Belum ada jejak wewenang admin. Aksi pengelolaan akun akan
                    tercatat di sini.
                  </td>
                </tr>
              ) : (
                traces.map((trace) => (
                  <tr key={trace.trace_id} className="align-top">
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-muted">
                      {traceTimeLabel(trace.created_at)}
                    </td>
                    <td className="px-4 py-3 text-foreground">
                      {traceSnapshotLabel(trace.actor_snapshot)}
                    </td>
                    <td className="px-4 py-3 text-foreground">
                      {traceSnapshotLabel(trace.target_snapshot)}
                    </td>
                    <td className="px-4 py-3 text-navy">
                      {TRACE_ACTION_LABELS[trace.action] ?? trace.action}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-muted">
                      {trace.field_name ?? "Tidak ada"}
                    </td>
                    <td className="break-words px-4 py-3 font-mono text-xs text-muted">
                      {trace.old_value ?? "Tidak ada"}
                    </td>
                    <td className="break-words px-4 py-3 font-mono text-xs text-muted">
                      {trace.new_value ?? "Tidak ada"}
                    </td>
                    <td className="break-words px-4 py-3 text-xs text-muted">
                      {trace.reason ?? "Tidak ada"}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <TablePager
          idPrefix="admin-trace"
          page={tracePage}
          pageCount={Math.max(1, tracePages)}
          pageSize={TRACE_PAGE_SIZE}
          total={traceTotal}
          from={traceTotal === 0 ? 0 : (tracePage - 1) * TRACE_PAGE_SIZE + 1}
          to={
            traceTotal === 0
              ? 0
              : Math.min(
                  traceTotal,
                  (tracePage - 1) * TRACE_PAGE_SIZE + traces.length,
                )
          }
          onPage={setTracePage}
        />
      </section>

      {temporaryPassword && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="temporary-password-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200"
          onClick={() => setTemporaryPassword(null)}
        >
          <div
            className="w-full max-w-md rounded-xl border border-border bg-surface p-6 space-y-4 animate-in zoom-in-95 duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="text-center space-y-1">
              <h3
                id="temporary-password-title"
                className="font-heading font-bold text-lg brand-gradient bg-clip-text text-transparent"
              >
                Kata Sandi Sementara
              </h3>
              <p className="text-xs text-muted leading-relaxed">
                Kata sandi ini hanya ditampilkan sekali. Sesi akun terkait telah
                dicabut dan kata sandi harus segera diganti.
              </p>
            </div>
            <div className="rounded-xl border border-teal-500/40 bg-background p-4">
              <code className="block font-mono text-lg text-navy break-all select-all">
                {temporaryPassword}
              </code>
            </div>
            {copyMessage && (
              <p className="text-xs text-navy text-center" role="status">
                {copyMessage}
              </p>
            )}
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => void copyTemporaryPassword()}
                className={cn(
                  ADMIN_ACTION_CLASS,
                  "border border-border bg-surface text-navy hover:bg-accent",
                )}
              >
                Salin
              </button>
              <button
                type="button"
                onClick={downloadTemporaryPassword}
                className={cn(
                  ADMIN_ACTION_CLASS,
                  "border border-border bg-surface text-navy hover:bg-accent",
                )}
              >
                Unduh
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                setTemporaryPassword(null)
                setCopyMessage(null)
              }}
              className={cn(
                ADMIN_ACTION_CLASS,
                "w-full brand-gradient text-white hover:brightness-105",
              )}
            >
              Selesai
            </button>
          </div>
        </div>
      )}

      {action && (
        <ConfirmDialog
          key={`${action.kind}-${action.account.user_id}`}
          labelledBy="admin-confirm-dialog-title"
          title={
            action.kind === "status"
              ? action.nextActive
                ? "Aktifkan Akun"
                : "Nonaktifkan Akun"
              : action.kind === "reset"
                ? "Reset Kata Sandi"
                : "Anonimisasi Akun"
          }
          body={
            <div className="space-y-3">
              <div className="rounded-xl border border-border bg-background p-3">
                <p className="font-semibold text-navy">
                  {action.account.full_name || "Tidak tersedia"}
                </p>
                <dl className="mt-2 grid gap-1 text-xs text-muted sm:grid-cols-2">
                  <div>
                    <dt className="inline font-medium">
                      {action.account.role === "student" ? "NIM: " : "NIP: "}
                    </dt>
                    <dd className="inline font-mono">
                      {(action.account.role === "student"
                        ? action.account.student_number
                        : action.account.employee_number) ?? "Tidak tersedia"}
                    </dd>
                  </div>
                  <div>
                    <dt className="inline font-medium">Program studi: </dt>
                    <dd className="inline">
                      {action.account.study_program ?? "Tidak tersedia"}
                    </dd>
                  </div>
                  {action.account.role === "student" && (
                    <>
                      <div>
                        <dt className="inline font-medium">Angkatan: </dt>
                        <dd className="inline">
                          {action.account.admission_year ?? "Tidak tersedia"}
                        </dd>
                      </div>
                      <div>
                        <dt className="inline font-medium">Semester aktif: </dt>
                        <dd className="inline">
                          {action.account.current_semester ?? "Tidak tersedia"}
                        </dd>
                      </div>
                    </>
                  )}
                  {action.account.role === "lecturer" && (
                    <div>
                      <dt className="inline font-medium">Koordinator: </dt>
                      <dd className="inline">
                        {action.account.is_program_coordinator ? "Ya" : "Tidak"}
                      </dd>
                    </div>
                  )}
                </dl>
              </div>
              {action.kind === "status" ? (
                action.nextActive ? (
                  <p className="text-sm text-muted">
                    Akun dapat masuk kembali setelah aktivasi. Token lama tidak
                    akan hidup kembali.
                  </p>
                ) : (
                  <p className="text-sm text-orange">
                    Akun menjadi akun nonaktif: login terblokir dan sesi aktif
                    terputus. Riwayat akademik tetap tersimpan.
                  </p>
                )
              ) : action.kind === "reset" ? (
                <p className="text-sm text-muted">
                  Kata sandi sementara baru akan dibuat dan sesi akun terkait
                  dicabut. Kredensial hanya berubah setelah konfirmasi.
                </p>
              ) : (
                <p className="text-sm text-orange">
                  Akun dianonimisasi: data pribadi dibersihkan permanen, tetapi
                  baris akun dan riwayat akademik tetap tersimpan.
                </p>
              )}
            </div>
          }
          confirmLabel={
            action.kind === "status"
              ? action.nextActive
                ? "Aktifkan akun"
                : "Nonaktifkan akun"
              : action.kind === "reset"
                ? "Reset kata sandi"
                : "Anonimisasi akun"
          }
          reasonField={
            action.kind === "anonymize" ||
            (action.kind === "status" && !action.nextActive)
              ? {
                  required: true,

                  label:
                    action.kind === "anonymize"
                      ? "Alasan anonimisasi"
                      : "Alasan penonaktifan",

                  placeholder: "Tuliskan alasan tindakan ini",
                }
              : {
                  required: false,

                  label: "Alasan",

                  placeholder: "Tuliskan alasan jika perlu",
                }
          }
          manualField={
            action.kind === "anonymize"
              ? {
                  expected: dialogConfirmationTarget,

                  label:
                    action.account.role === "student"
                      ? `Ketik NIM ${dialogConfirmationTarget} untuk mengonfirmasi.`
                      : `Ketik email ${dialogConfirmationTarget} untuk mengonfirmasi.`,

                  placeholder: "Ketik identitas akun dengan tepat",
                }
              : undefined
          }
          tone={
            action.kind === "status" && action.nextActive ? "navy" : "orange"
          }
          busy={actionBusy}
          errorMessage={actionError}
          onConfirm={(values) => void confirmAction(values)}
          onCancel={() => setAction(null)}
        />
      )}
      {identityDiscardDialog}
    </div>
  )
}
