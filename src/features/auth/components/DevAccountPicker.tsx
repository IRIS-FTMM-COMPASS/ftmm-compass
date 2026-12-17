import { useState } from "react"
import SearchableCombobox, {
  type ComboboxOption,
} from "@/shared/ui/SearchableCombobox"
import {
  LECTURER_ACCOUNTS,
  LECTURER_PASSWORD,
  type LecturerAccount,
} from "./lecturerAccounts"

interface DevAccountPickerProps {
  onSelect: (identifier: string, password: string) => void
  disabled?: boolean
}

interface DemoAccount {
  label: string
  localPart?: string
  email?: string
}

const DOMAIN = "@ftmm.unair.ac.id"
const MAHASISWA_PASSWORD = "Mahasiswa2026!"
const PJ_PASSWORD = "PjProdi2026!"
const ADMIN_PASSWORD = "AdminFTMM2026!"

const MAHASISWA_ACCOUNTS: DemoAccount[] = [
  { label: "TSD", localPart: "mahasiswa.tsd" },
  { label: "TRKB", localPart: "mahasiswa.trkb" },
  { label: "RN", localPart: "mahasiswa.rn" },
  { label: "TI", localPart: "mahasiswa.ti" },
  { label: "TE", localPart: "mahasiswa.te" },
  { label: "Budi", localPart: "mahasiswa.testing" },
]

const ADMIN_ACCOUNTS: DemoAccount[] = [{ label: "Admin", localPart: "admin" }]

const lecturerOption = (lecturer: LecturerAccount): ComboboxOption => ({
  value: lecturer.email,
  label: lecturer.name,
  hint: `${lecturer.prodi}, ${
    lecturer.isCoordinator ? "Koordinator" : lecturer.nip
  }`,
})

const LECTURER_OPTIONS: ComboboxOption[] = LECTURER_ACCOUNTS.map(lecturerOption)

const BUTTON_BASE_CLASS =
  "inline-flex min-h-10 cursor-pointer items-center justify-center rounded-lg border border-blue-100 bg-surface px-3 text-xs font-semibold text-navy transition-colors hover:border-blue-500/50 hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"

interface AccountGroupProps {
  label: string
  hint?: string
  accounts: DemoAccount[]
  password: string
  onSelect: (identifier: string, password: string) => void
  disabled?: boolean
}

function AccountGroup({
  label,
  hint,
  accounts,
  password,
  onSelect,
  disabled = false,
}: AccountGroupProps) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-semibold text-navy">{label}</p>
        {hint && <span className="text-[11px] text-muted">{hint}</span>}
      </div>
      <div className="grid grid-cols-3 gap-2">
        {accounts.map((account) => (
          <button
            key={account.email ?? account.localPart}
            type="button"
            disabled={disabled}
            aria-label={`Masuk sebagai ${label.toLowerCase()} ${account.label}`}
            onClick={() =>
              onSelect(
                account.email ?? `${account.localPart}${DOMAIN}`,
                password,
              )
            }
            className={`${BUTTON_BASE_CLASS} w-full`}
          >
            {account.label}
          </button>
        ))}
      </div>
    </div>
  )
}

export default function DevAccountPicker({
  onSelect,
  disabled = false,
}: DevAccountPickerProps) {
  const [lecturerEmail, setLecturerEmail] = useState("")

  if (
    !import.meta.env.DEV ||
    import.meta.env.VITE_DEV_ACCOUNT_PICKER === "false"
  )
    return null

  const handleLecturerSelect = (email: string) => {
    const lecturer = LECTURER_ACCOUNTS.find((item) => item.email === email)
    if (!lecturer) return
    setLecturerEmail(email)
    onSelect(
      lecturer.email,
      lecturer.isCoordinator ? PJ_PASSWORD : LECTURER_PASSWORD,
    )
  }

  return (
    <div
      role="group"
      aria-label="Akun demo pengembangan"
      className="mt-5 space-y-3 rounded-2xl border border-blue-100 bg-blue-50/60 p-4"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-navy">Akun demo</p>
          <p className="mt-0.5 text-xs leading-relaxed text-muted">
            Pilih peran untuk masuk cepat ke dashboard.
          </p>
        </div>
        <span className="shrink-0 rounded-full border border-blue-100 bg-surface px-2.5 py-1 text-[11px] font-medium text-muted">
          Mode dev
        </span>
      </div>

      <SearchableCombobox
        id="dev-lecturer-account"
        label="Dosen"
        options={LECTURER_OPTIONS}
        value={lecturerEmail}
        onChange={handleLecturerSelect}
        placeholder="Pilih dosen"
        searchPlaceholder="Cari nama, prodi, atau NIP"
        emptyLabel="Dosen tidak ditemukan."
        disabled={disabled}
      />

      <AccountGroup
        label="Mahasiswa"
        hint={`${MAHASISWA_ACCOUNTS.length} akun`}
        accounts={MAHASISWA_ACCOUNTS}
        password={MAHASISWA_PASSWORD}
        onSelect={onSelect}
        disabled={disabled}
      />

      <div className="flex items-center justify-between gap-3 rounded-xl border border-blue-100 bg-surface px-3 py-2.5">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold text-navy">Admin</p>
          <p className="mt-0.5 text-[11px] text-muted">
            Akses penuh manajemen akademik
          </p>
        </div>
        {ADMIN_ACCOUNTS.map((account) => (
          <button
            key={account.email ?? account.localPart}
            type="button"
            disabled={disabled}
            aria-label="Masuk sebagai admin"
            onClick={() =>
              onSelect(
                account.email ?? `${account.localPart}${DOMAIN}`,
                ADMIN_PASSWORD,
              )
            }
            className={`${BUTTON_BASE_CLASS} shrink-0 px-4`}
          >
            {account.label}
          </button>
        ))}
      </div>
    </div>
  )
}
