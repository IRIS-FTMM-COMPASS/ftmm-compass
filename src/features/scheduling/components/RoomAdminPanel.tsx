import { useEffect, useMemo, useRef, useState, type FormEvent } from "react"
import { AlertCircle, RefreshCw } from "lucide-react"
import { useSession } from "@/features/auth/session"
import {
  canManageSchedule,
  isAdmin as userIsAdmin,
  isPjProdi as userIsPjProdi,
} from "@/features/auth/access"
import {
  schedulingService,
  type RoomCreateRequest,
  type RoomResponse,
} from "@/features/scheduling/schedulingService"
import { apiErrorMessage } from "@/shared/api/client"
import { useTableControls } from "@/shared/hooks/useTableControls"
import { useDiscardGuard } from "@/shared/hooks/useDiscardGuard"
import {
  SortableTh,
  TablePager,
  TableSearchInput,
} from "@/shared/ui/TableControls"
import StatusLabel from "@/shared/ui/StatusLabel"
import { cn } from "@/shared/utils"

interface RoomFormValues {
  room_code: string
  building: string
  floor: string
  capacity: string
  owner_study_program_id: string
  is_active: boolean
}

interface ProgramOption {
  id: string
  label: string
}

type FieldErrors = Partial<
  Record<"room_code" | "building" | "capacity", string>
>

const EMPTY_FORM: RoomFormValues = {
  room_code: "",
  building: "",
  floor: "",
  capacity: "",
  owner_study_program_id: "",
  is_active: true,
}

const inputClass =
  "min-h-11 w-full rounded-xl border border-border bg-surface px-3 text-sm text-foreground placeholder:text-muted focus:border-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 transition-colors"
const buttonClass =
  "inline-flex min-h-9 items-center justify-center gap-1.5 rounded-full px-4 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"

function validate(values: RoomFormValues): FieldErrors {
  const errors: FieldErrors = {}
  const code = values.room_code.trim()
  if (!code) {
    errors.room_code = "Kode ruangan wajib diisi."
  } else if (code.length > 50) {
    errors.room_code = "Kode ruangan maksimal 50 karakter."
  }
  if (!values.building.trim()) {
    errors.building = "Gedung wajib diisi."
  }
  if (!values.capacity.trim()) {
    errors.capacity = "Kapasitas wajib diisi."
  } else {
    const capacity = Number(values.capacity)
    if (!Number.isInteger(capacity) || capacity < 1 || capacity > 32767) {
      errors.capacity = "Kapasitas harus bilangan bulat antara 1 dan 32767."
    }
  }
  return errors
}

function roomLocation(room: RoomResponse): string {
  const parts: string[] = []
  if (room.building?.trim()) parts.push(room.building.trim())
  if (room.floor?.trim()) parts.push(`Lantai ${room.floor.trim()}`)
  parts.push(room.room_code)
  return parts.join(", ")
}

const ROOM_SEARCH_FIELDS = (room: RoomResponse) => [
  room.room_code,
  room.building ?? "",
]

const ROOM_SORTERS = {
  room_code: (room: RoomResponse) => room.room_code,
  building: (room: RoomResponse) => room.building ?? "",
  capacity: (room: RoomResponse) => room.capacity,
}

function RoleNotice() {
  return (
    <section
      aria-labelledby="room-admin-title"
      className="rounded-xl border border-border bg-surface p-6 text-center"
    >
      <h2
        id="room-admin-title"
        className="font-heading text-lg font-bold brand-gradient bg-clip-text text-transparent"
      >
        Kelola Ruangan
      </h2>
      <p className="mx-auto mt-2 max-w-lg text-sm text-muted">
        Pengelolaan ruangan hanya tersedia untuk admin FTMM Compass.
      </p>
    </section>
  )
}

export default function RoomAdminPanel() {
  const { user } = useSession()
  const isAdmin = userIsAdmin(user)
  const isPjProdi = userIsPjProdi(user)
  const canView = canManageSchedule(user)

  const [rooms, setRooms] = useState<RoomResponse[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [ownProgramId, setOwnProgramId] = useState<string | null>(null)
  const [ownProgramResolved, setOwnProgramResolved] = useState(!isPjProdi)
  const [roomStatus, setRoomStatus] = useState<"active" | "inactive" | "all">(
    "active",
  )
  const [buildingFilter, setBuildingFilter] = useState("all")
  const [floorFilter, setFloorFilter] = useState("all")
  const [programFilter, setProgramFilter] = useState("all")
  const canManage = isAdmin || (isPjProdi && ownProgramId !== null)

  const [accountPrograms, setAccountPrograms] = useState<ProgramOption[]>([])
  const [accountFailed, setAccountFailed] = useState(false)

  const [formOpen, setFormOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState<RoomFormValues>(EMPTY_FORM)
  const [initialFormSnapshot, setInitialFormSnapshot] = useState("")
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const codeRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!canView) return
    let active = true
    setIsLoading(true)
    setLoadError(null)
    schedulingService
      .listRooms()
      .then((items) => {
        if (active) {
          setRooms(
            [...items].sort((a, b) => a.room_code.localeCompare(b.room_code)),
          )
        }
      })
      .catch((cause) => {
        if (active) {
          setLoadError(
            apiErrorMessage(cause, "Daftar ruangan tidak dapat dimuat."),
          )
        }
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })
    return () => {
      active = false
    }
  }, [canView, reloadKey])

  useEffect(() => {
    if (!isPjProdi) {
      setOwnProgramId(null)
      setOwnProgramResolved(true)
      return
    }
    let active = true
    setOwnProgramId(null)
    setOwnProgramResolved(false)
    schedulingService
      .getBoard()
      .then((board) => {
        if (!active) return
        const value = board.meta?.actor_study_program_id
        setOwnProgramId(
          typeof value === "string" && value.trim() !== "" ? value : null,
        )
        setOwnProgramResolved(true)
      })
      .catch(() => {
        if (!active) return
        setOwnProgramId(null)
        setOwnProgramResolved(true)
      })
    return () => {
      active = false
    }
  }, [isPjProdi, user?.user_id])

  useEffect(() => {
    if (!isAdmin) return
    let active = true
    schedulingService
      .getBoard()
      .then((board) => {
        if (!active) return
        setAccountPrograms(
          board.data.programs
            .map((program) => ({
              id: program.study_program_id,
              label:
                [program.study_program_code, program.study_program_name]
                  .filter(Boolean)
                  .join(" ") || program.study_program_id,
            }))
            .sort((a, b) => a.label.localeCompare(b.label)),
        )
        setAccountFailed(false)
      })
      .catch(() => {
        if (active) setAccountFailed(true)
      })
    return () => {
      active = false
    }
  }, [isAdmin])

  useEffect(() => {
    if (formOpen) codeRef.current?.focus()
  }, [formOpen])

  const programOptions = useMemo(() => {
    const byId = new Map<string, string>()
    for (const option of accountPrograms) byId.set(option.id, option.label)
    for (const room of rooms) {
      if (
        room.owner_study_program_id &&
        !byId.has(room.owner_study_program_id)
      ) {
        byId.set(room.owner_study_program_id, room.owner_study_program_id)
      }
    }
    if (isPjProdi && ownProgramId && !byId.has(ownProgramId)) {
      byId.set(ownProgramId, user?.unit_name?.trim() || ownProgramId)
    }
    return Array.from(byId, ([id, label]) => ({ id, label })).sort((a, b) =>
      a.label.localeCompare(b.label),
    )
  }, [accountPrograms, rooms, isPjProdi, ownProgramId, user?.unit_name])

  const buildingOptions = useMemo(
    () =>
      Array.from(
        new Set(
          rooms
            .map((room) => room.building?.trim() ?? "")
            .filter((building) => building.length > 0),
        ),
      ).sort((a, b) => a.localeCompare(b)),
    [rooms],
  )

  const floorOptions = useMemo(
    () =>
      Array.from(
        new Set(
          rooms
            .map((room) => room.floor?.trim() ?? "")
            .filter((floor) => floor.length > 0),
        ),
      ).sort((a, b) => a.localeCompare(b, "id", { numeric: true })),
    [rooms],
  )

  const visibleRooms = useMemo(
    () =>
      rooms.filter((room) => {
        if (roomStatus === "active" && !room.is_active) return false
        if (roomStatus === "inactive" && room.is_active) return false
        if (
          buildingFilter !== "all" &&
          (room.building ?? "").trim() !== buildingFilter
        ) {
          return false
        }
        if (
          floorFilter !== "all" &&
          (room.floor ?? "").trim() !== floorFilter
        ) {
          return false
        }
        if (
          programFilter !== "all" &&
          (room.owner_study_program_id ?? "shared") !== programFilter
        ) {
          return false
        }
        return true
      }),
    [rooms, roomStatus, buildingFilter, floorFilter, programFilter],
  )

  const roomTable = useTableControls(visibleRooms, {
    searchFields: ROOM_SEARCH_FIELDS,
    sorters: ROOM_SORTERS,
    initialSort: { key: "room_code", order: "asc" },
  })

  const useProgramSelect = !accountFailed && programOptions.length > 0

  const openCreate = () => {
    const seeded = {
      ...EMPTY_FORM,
      owner_study_program_id: isPjProdi ? (ownProgramId ?? "") : "",
    }
    setForm(seeded)
    setInitialFormSnapshot(JSON.stringify(seeded))
    setEditingId(null)
    setFieldErrors({})
    setFormError(null)
    setSuccess(null)
    setFormOpen(true)
  }

  const openEdit = (room: RoomResponse) => {
    if (
      !isAdmin &&
      !(
        isPjProdi &&
        ownProgramId !== null &&
        room.owner_study_program_id === ownProgramId
      )
    ) {
      return
    }
    const seeded = {
      room_code: room.room_code,
      building: room.building ?? "",
      floor: room.floor ?? "",
      capacity: String(room.capacity),
      owner_study_program_id: room.owner_study_program_id ?? "",
      is_active: room.is_active,
    }
    setForm(seeded)
    setInitialFormSnapshot(JSON.stringify(seeded))
    setEditingId(room.room_id)
    setFieldErrors({})
    setFormError(null)
    setSuccess(null)
    setFormOpen(true)
  }

  const closeForm = () => {
    setFormOpen(false)
    setEditingId(null)
    setFormError(null)
  }

  const {
    requestClose: requestCloseForm,
    requestDispose: requestDisposeForm,
    discardDialog,
  } = useDiscardGuard({
    dirty:
      formOpen &&
      initialFormSnapshot !== "" &&
      JSON.stringify(form) !== initialFormSnapshot &&
      !isSaving,
    onClose: closeForm,
  })

  const requestOpenCreate = () => requestDisposeForm(openCreate)

  const requestOpenEdit = (room: RoomResponse) =>
    requestDisposeForm(() => openEdit(room))

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const errors = validate(form)
    setFieldErrors(errors)
    if (Object.keys(errors).length > 0) return

    const payload: RoomCreateRequest = {
      room_code: form.room_code.trim(),
      building: form.building.trim(),
      floor: form.floor.trim() || null,
      capacity: Number(form.capacity),
      owner_study_program_id: isPjProdi
        ? ownProgramId
        : form.owner_study_program_id.trim() || null,
      is_active: form.is_active,
    }
    setIsSaving(true)
    setFormError(null)
    setSuccess(null)
    try {
      const saved = editingId
        ? await schedulingService.updateRoom(editingId, payload)
        : await schedulingService.createRoom(payload)
      setRooms((previous) => {
        const next = editingId
          ? previous.map((room) =>
              room.room_id === saved.room_id ? saved : room,
            )
          : [...previous, saved]
        return next.sort((a, b) => a.room_code.localeCompare(b.room_code))
      })
      setFormOpen(false)
      setEditingId(null)
      setForm(EMPTY_FORM)
      setSuccess(`Ruangan ${saved.room_code} berhasil disimpan.`)
    } catch (cause) {
      setFormError(apiErrorMessage(cause, "Data ruangan gagal disimpan."))
    } finally {
      setIsSaving(false)
    }
  }

  if (!canView) return <RoleNotice />

  return (
    <section aria-labelledby="room-admin-title" className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2
            id="room-admin-title"
            className="font-heading text-lg font-bold brand-gradient bg-clip-text text-transparent"
          >
            Kelola Ruangan
          </h2>
          <p className="text-xs text-muted">
            {isAdmin
              ? "Tambah ruangan dan atur gedung, lantai, kapasitas, prodi pemilik, serta status penggunaannya pada penjadwalan."
              : "Tambah ruangan untuk program studi Anda dan ubah ruangan milik prodi Anda. Ruangan bersama dan ruangan prodi lain hanya dapat dilihat."}
          </p>
          {isPjProdi && ownProgramResolved && !ownProgramId && (
            <p className="mt-1 text-xs text-muted">
              Program studi Anda belum dapat dikenali, sehingga pengelolaan
              ruangan dinonaktifkan sementara.
            </p>
          )}
        </div>
        {canManage && !formOpen && (
          <button
            type="button"
            onClick={requestOpenCreate}
            className={cn(
              buttonClass,
              "brand-gradient text-white hover:brightness-105",
            )}
          >
            Tambah ruangan
          </button>
        )}
      </div>

      {canManage && success && (
        <p
          role="status"
          className="rounded-xl border border-teal/40 bg-teal/15 px-4 py-3 text-sm text-navy"
        >
          {success}
        </p>
      )}

      {canManage && formOpen && (
        <form
          noValidate
          onSubmit={handleSubmit}
          aria-labelledby="room-form-title"
          className="space-y-4 rounded-xl border border-border bg-surface p-4"
        >
          <h3
            id="room-form-title"
            className="font-heading text-base font-bold brand-gradient bg-clip-text text-transparent"
          >
            {editingId ? "Ubah ruangan" : "Tambah ruangan"}
          </h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="room-code"
                className="block text-xs font-semibold text-foreground"
              >
                Kode ruangan
              </label>
              <input
                ref={codeRef}
                id="room-code"
                type="text"
                maxLength={50}
                value={form.room_code}
                onChange={(event) =>
                  setForm((previous) => ({
                    ...previous,
                    room_code: event.target.value,
                  }))
                }
                aria-invalid={Boolean(fieldErrors.room_code)}
                aria-describedby={
                  fieldErrors.room_code ? "room-code-error" : undefined
                }
                placeholder="Contoh: A-101"
                className={inputClass}
              />
              {fieldErrors.room_code && (
                <p
                  id="room-code-error"
                  role="alert"
                  className="text-xs text-orange"
                >
                  {fieldErrors.room_code}
                </p>
              )}
            </div>
            <div className="space-y-1.5">
              <label
                htmlFor="room-building"
                className="block text-xs font-semibold text-foreground"
              >
                Gedung
              </label>
              <input
                id="room-building"
                type="text"
                maxLength={100}
                value={form.building}
                onChange={(event) =>
                  setForm((previous) => ({
                    ...previous,
                    building: event.target.value,
                  }))
                }
                aria-invalid={Boolean(fieldErrors.building)}
                aria-describedby={
                  fieldErrors.building ? "room-building-error" : undefined
                }
                placeholder="Contoh: NANO"
                className={inputClass}
              />
              {fieldErrors.building && (
                <p
                  id="room-building-error"
                  role="alert"
                  className="text-xs text-orange"
                >
                  {fieldErrors.building}
                </p>
              )}
            </div>
            <div className="space-y-1.5">
              <label
                htmlFor="room-floor"
                className="block text-xs font-semibold text-foreground"
              >
                Lantai
              </label>
              <input
                id="room-floor"
                type="text"
                maxLength={20}
                value={form.floor}
                onChange={(event) =>
                  setForm((previous) => ({
                    ...previous,
                    floor: event.target.value,
                  }))
                }
                placeholder="Contoh: 6"
                className={inputClass}
              />
              <p className="text-xs text-muted">
                Kosongkan bila ruangan tidak memiliki lantai.
              </p>
            </div>
            <div className="space-y-1.5">
              <label
                htmlFor="room-capacity"
                className="block text-xs font-semibold text-foreground"
              >
                Kapasitas
              </label>
              <input
                id="room-capacity"
                type="number"
                min={1}
                step={1}
                inputMode="numeric"
                value={form.capacity}
                onChange={(event) =>
                  setForm((previous) => ({
                    ...previous,
                    capacity: event.target.value,
                  }))
                }
                aria-invalid={Boolean(fieldErrors.capacity)}
                aria-describedby={
                  fieldErrors.capacity ? "room-capacity-error" : undefined
                }
                placeholder="Minimum 1"
                className={inputClass}
              />
              {fieldErrors.capacity && (
                <p
                  id="room-capacity-error"
                  role="alert"
                  className="text-xs text-orange"
                >
                  {fieldErrors.capacity}
                </p>
              )}
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <label
                htmlFor="room-owner"
                className="block text-xs font-semibold text-foreground"
              >
                Program studi pemilik
              </label>
              {isPjProdi ? (
                <>
                  {useProgramSelect ? (
                    <select
                      id="room-owner"
                      value={ownProgramId ?? ""}
                      disabled
                      aria-describedby="room-owner-help"
                      className={cn(
                        inputClass,
                        "cursor-not-allowed bg-secondary text-muted",
                      )}
                    >
                      {programOptions.map((option) => (
                        <option key={option.id} value={option.id}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      id="room-owner"
                      type="text"
                      value={ownProgramId ?? ""}
                      readOnly
                      disabled
                      aria-describedby="room-owner-help"
                      className={cn(
                        inputClass,
                        "cursor-not-allowed bg-secondary text-muted",
                      )}
                    />
                  )}
                  <p id="room-owner-help" className="text-xs text-muted">
                    Ruangan otomatis dimiliki program studi Anda dan tidak dapat
                    diubah.
                  </p>
                </>
              ) : useProgramSelect ? (
                <select
                  id="room-owner"
                  value={form.owner_study_program_id}
                  onChange={(event) =>
                    setForm((previous) => ({
                      ...previous,
                      owner_study_program_id: event.target.value,
                    }))
                  }
                  className={inputClass}
                >
                  <option value="">Tanpa prodi pemilik</option>
                  {programOptions.map((option) => (
                    <option key={option.id} value={option.id}>
                      {option.label}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  id="room-owner"
                  type="text"
                  value={form.owner_study_program_id}
                  onChange={(event) =>
                    setForm((previous) => ({
                      ...previous,
                      owner_study_program_id: event.target.value,
                    }))
                  }
                  placeholder="ID program studi (opsional)"
                  className={inputClass}
                />
              )}
              {!isPjProdi && (
                <p className="text-xs text-muted">
                  {useProgramSelect
                    ? "Pemilik dapat dikosongkan agar ruangan dapat dipakai semua prodi."
                    : "Daftar prodi tidak tersedia; masukkan ID program studi bila diperlukan."}
                </p>
              )}
            </div>
            <div className="sm:col-span-2">
              <label
                htmlFor="room-active"
                className="flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-border bg-background px-4 text-sm text-foreground"
              >
                <input
                  id="room-active"
                  type="checkbox"
                  checked={form.is_active}
                  onChange={(event) =>
                    setForm((previous) => ({
                      ...previous,
                      is_active: event.target.checked,
                    }))
                  }
                  className="h-4 w-4 accent-navy"
                />
                Ruangan aktif digunakan
              </label>
            </div>
          </div>

          {formError && (
            <p
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-orange/30 bg-orange/10 px-3 py-2 text-xs text-navy"
            >
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0 text-orange"
                aria-hidden="true"
              />
              {formError}
            </p>
          )}

          <div className="flex flex-col gap-2 sm:flex-row">
            <button
              type="submit"
              disabled={isSaving}
              className={cn(
                buttonClass,
                "brand-gradient text-white hover:brightness-105",
              )}
            >
              {isSaving ? "Menyimpan..." : "Simpan ruangan"}
            </button>
            <button
              type="button"
              onClick={requestCloseForm}
              disabled={isSaving}
              className={cn(
                buttonClass,
                "border border-border bg-surface text-navy hover:bg-accent",
              )}
            >
              Batal
            </button>
          </div>
        </form>
      )}

      {isLoading && (
        <div
          role="status"
          className="rounded-xl border border-border bg-surface px-4 py-10 text-center text-sm text-muted"
        >
          Memuat daftar ruangan...
        </div>
      )}

      {!isLoading && loadError && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-xl border border-orange/30 bg-orange/10 px-4 py-3 text-sm text-navy sm:flex-row sm:items-center sm:justify-between"
        >
          <span className="flex items-center gap-2">
            <AlertCircle
              className="h-4 w-4 shrink-0 text-orange"
              aria-hidden="true"
            />
            {loadError}
          </span>
          <button
            type="button"
            onClick={() => setReloadKey((key) => key + 1)}
            className={cn(
              buttonClass,
              "border border-orange/40 bg-surface text-orange hover:bg-orange/10",
            )}
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Coba lagi
          </button>
        </div>
      )}

      {!isLoading && !loadError && rooms.length === 0 && (
        <div className="rounded-xl border border-border bg-surface px-4 py-10 text-center text-sm text-muted">
          {canManage
            ? "Belum ada ruangan terdaftar. Gunakan tombol Tambah ruangan untuk membuat ruangan pertama."
            : "Belum ada ruangan yang tersedia untuk program studi Anda."}
        </div>
      )}

      {!isLoading && !loadError && rooms.length > 0 && (
        <div className="rounded-xl border border-border bg-surface">
          <div className="flex flex-wrap items-end gap-3 border-b border-border p-3">
            <TableSearchInput
              id="room-admin-search"
              label="Cari ruangan"
              placeholder="Kode ruangan atau gedung"
              value={roomTable.search}
              onChange={roomTable.setSearch}
            />
            <div className="flex w-full min-w-0 flex-col gap-1 sm:w-auto">
              <label
                htmlFor="room-filter-building"
                className="text-xs font-semibold text-foreground"
              >
                Gedung
              </label>
              <select
                id="room-filter-building"
                value={buildingFilter}
                onChange={(event) => setBuildingFilter(event.target.value)}
                className="h-11 w-full min-w-0 cursor-pointer rounded-lg border border-border bg-surface px-3 text-xs font-medium text-foreground transition-colors hover:border-cyan-500 focus:border-blue-700 focus:outline-none focus:ring-1 focus:ring-blue-700 sm:w-auto"
              >
                <option value="all">Semua gedung</option>
                {buildingOptions.map((building) => (
                  <option key={building} value={building}>
                    {building}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex w-full min-w-0 flex-col gap-1 sm:w-auto">
              <label
                htmlFor="room-filter-floor"
                className="text-xs font-semibold text-foreground"
              >
                Lantai
              </label>
              <select
                id="room-filter-floor"
                value={floorFilter}
                onChange={(event) => setFloorFilter(event.target.value)}
                className="h-11 w-full min-w-0 cursor-pointer rounded-lg border border-border bg-surface px-3 text-xs font-medium text-foreground transition-colors hover:border-cyan-500 focus:border-blue-700 focus:outline-none focus:ring-1 focus:ring-blue-700 sm:w-auto"
              >
                <option value="all">Semua lantai</option>
                {floorOptions.map((floor) => (
                  <option key={floor} value={floor}>
                    Lantai {floor}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex w-full min-w-0 flex-col gap-1 sm:w-auto">
              <label
                htmlFor="room-filter-program"
                className="text-xs font-semibold text-foreground"
              >
                Prodi pemilik
              </label>
              <select
                id="room-filter-program"
                value={programFilter}
                onChange={(event) => setProgramFilter(event.target.value)}
                className="h-11 w-full min-w-0 cursor-pointer rounded-lg border border-border bg-surface px-3 text-xs font-medium text-foreground transition-colors hover:border-cyan-500 focus:border-blue-700 focus:outline-none focus:ring-1 focus:ring-blue-700 sm:w-auto"
              >
                <option value="all">Semua prodi</option>
                <option value="shared">Bersama</option>
                {programOptions.map((program) => (
                  <option key={program.id} value={program.id}>
                    {program.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex w-full flex-col gap-1 sm:w-auto">
              <span className="text-xs font-semibold text-foreground">
                Status
              </span>
              <div
                role="group"
                aria-label="Filter status ruangan"
                className="inline-flex h-11 items-stretch rounded-lg border border-border bg-surface p-0.5"
              >
                {(
                  [
                    ["active", "Aktif"],
                    ["inactive", "Nonaktif"],
                    ["all", "Semua"],
                  ] as const
                ).map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={roomStatus === value}
                    onClick={() => setRoomStatus(value)}
                    className={cn(
                      "cursor-pointer rounded-md px-3 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700",
                      roomStatus === value
                        ? "brand-gradient text-white"
                        : "text-muted hover:text-navy",
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <p className="border-b border-border px-4 py-2 text-[11px] text-muted md:hidden">
            Geser tabel ke samping untuk melihat seluruh kolom dan aksi.
          </p>
          <div
            role="region"
            aria-label="Tabel daftar ruangan"
            tabIndex={0}
            className="overflow-x-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <table className="w-full min-w-[52rem] table-fixed text-left text-sm">
              <caption className="sr-only">
                Daftar ruangan beserta gedung, lantai, kapasitas, dan statusnya
              </caption>
              <colgroup>
                <col className="w-[18rem]" />
                <col className="w-[9rem]" />
                <col className="w-[11rem]" />
                <col className="w-[7rem]" />
                {canManage && <col className="w-[7rem]" />}
              </colgroup>
              <thead className="bg-secondary text-xs uppercase tracking-wide text-muted">
                <tr>
                  <SortableTh
                    label="Ruangan"
                    sortKey="room_code"
                    sort={roomTable.sort}
                    onSort={roomTable.toggleSort}
                    className="px-4 py-3"
                  />
                  <SortableTh
                    label="Kapasitas"
                    sortKey="capacity"
                    sort={roomTable.sort}
                    onSort={roomTable.toggleSort}
                    className="px-4 py-3"
                  />
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Prodi pemilik
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Status
                  </th>
                  {canManage && (
                    <th scope="col" className="px-4 py-3 font-semibold">
                      Aksi
                    </th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {roomTable.pageItems.length === 0 ? (
                  <tr>
                    <td
                      colSpan={canManage ? 5 : 4}
                      className="px-4 py-10 text-center text-sm text-muted"
                    >
                      Tidak ada ruangan yang cocok dengan pencarian atau filter.
                    </td>
                  </tr>
                ) : (
                  roomTable.pageItems.map((room) => {
                    const owner = room.owner_study_program_id
                      ? (programOptions.find(
                          (option) => option.id === room.owner_study_program_id,
                        )?.label ?? room.owner_study_program_id)
                      : "—"
                    const location = roomLocation(room)
                    const editable =
                      isAdmin ||
                      (isPjProdi &&
                        ownProgramId !== null &&
                        room.owner_study_program_id === ownProgramId)
                    return (
                      <tr key={room.room_id} className="text-foreground">
                        <th
                          scope="row"
                          className="truncate px-4 py-3 font-semibold"
                          title={location}
                        >
                          {location}
                        </th>
                        <td className="px-4 py-3">{room.capacity}</td>
                        <td className="truncate px-4 py-3" title={owner}>
                          {owner}
                        </td>
                        <td className="px-4 py-3">
                          <StatusLabel
                            variant={room.is_active ? "success" : "neutral"}
                          >
                            {room.is_active ? "Aktif" : "Nonaktif"}
                          </StatusLabel>
                        </td>
                        {canManage && (
                          <td className="px-4 py-3">
                            {editable ? (
                              <button
                                type="button"
                                onClick={() => requestOpenEdit(room)}
                                aria-label={`Ubah ruangan ${room.room_code}`}
                                className={cn(
                                  buttonClass,
                                  "min-w-11 border border-border bg-surface px-3 text-navy hover:bg-accent",
                                )}
                              >
                                Ubah
                              </button>
                            ) : (
                              <span
                                className="text-xs text-muted"
                                title="Ruangan bersama atau milik prodi lain hanya dapat dilihat."
                              >
                                Hanya lihat
                              </span>
                            )}
                          </td>
                        )}
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>
          {roomTable.total > 10 && (
            <TablePager
              page={roomTable.page}
              pageCount={roomTable.pageCount}
              pageSize={roomTable.pageSize}
              total={roomTable.total}
              from={roomTable.from}
              to={roomTable.to}
              onPage={roomTable.setPage}
              onPageSize={roomTable.setPageSize}
              idPrefix="room-admin"
            />
          )}
        </div>
      )}
      {discardDialog}
    </section>
  )
}
