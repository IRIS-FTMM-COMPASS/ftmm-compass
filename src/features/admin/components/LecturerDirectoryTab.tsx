import { useEffect, useMemo, useState } from "react"
import { AlertCircle } from "lucide-react"
import {
  authService,
  authErrorMessage,
  type AdminAccount,
} from "@/features/auth/authService"
import { useTableControls } from "@/shared/hooks/useTableControls"
import StatusLabel from "@/shared/ui/StatusLabel"
import {
  SortableTh,
  TablePager,
  TableSearchInput,
} from "@/shared/ui/TableControls"
const TABLE_SEARCH_FIELDS = (account: AdminAccount) => [
  account.full_name,
  account.email,
  account.employee_number ?? "",
  account.study_program ?? "",
]

const TABLE_SORTERS = {
  full_name: (account: AdminAccount) => account.full_name,
  email: (account: AdminAccount) => account.email,
  employee_number: (account: AdminAccount) => account.employee_number ?? "",
  study_program: (account: AdminAccount) => account.study_program ?? "",
}

const selectClass =
  "h-9 cursor-pointer rounded-lg border border-border bg-background px-3 text-xs font-medium text-foreground transition-colors hover:border-cyan-500 focus:border-blue-700 focus:outline-none focus:ring-1 focus:ring-blue-700"

export default function LecturerDirectoryTab() {
  const [accounts, setAccounts] = useState<AdminAccount[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [statusFilter, setStatusFilter] = useState("all")
  const [programFilter, setProgramFilter] = useState("all")

  useEffect(() => {
    let active = true
    setIsLoading(true)
    setLoadError(null)
    authService
      .listAccounts({ role: "lecturer", page: 1, page_size: 100 })
      .then(async (first) => {
        const items = [...first.items]
        for (let page = 2; page <= first.pages; page += 1) {
          const next = await authService.listAccounts({
            role: "lecturer",
            page,
            page_size: 100,
          })
          if (!active) return
          items.push(...next.items)
        }
        if (active) setAccounts(items)
      })
      .catch((cause) => {
        if (active) {
          setLoadError(
            authErrorMessage(cause, "Daftar dosen tidak dapat dimuat."),
          )
        }
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })
    return () => {
      active = false
    }
  }, [reloadKey])

  const programOptions = useMemo(() => {
    const programs = new Map<string, string>()
    for (const account of accounts) {
      if (account.study_program) {
        programs.set(account.study_program, account.study_program)
      }
    }
    return Array.from(programs.values()).sort((a, b) => a.localeCompare(b))
  }, [accounts])

  const filteredAccounts = useMemo(
    () =>
      accounts.filter((account) => {
        if (statusFilter !== "all" && account.status !== statusFilter) {
          return false
        }
        if (
          programFilter !== "all" &&
          account.study_program !== programFilter
        ) {
          return false
        }
        return true
      }),
    [accounts, programFilter, statusFilter],
  )

  const table = useTableControls(filteredAccounts, {
    searchFields: TABLE_SEARCH_FIELDS,
    sorters: TABLE_SORTERS,
    initialSort: { key: "full_name", order: "asc" },
  })

  if (isLoading) {
    return (
      <p
        role="status"
        className="rounded-xl border border-border bg-surface px-4 py-10 text-center text-sm text-muted"
      >
        Memuat data dosen...
      </p>
    )
  }

  if (loadError) {
    return (
      <div
        role="alert"
        className="flex flex-col gap-3 rounded-xl border border-orange/30 bg-orange/10 px-4 py-3 text-sm text-navy sm:flex-row sm:items-center sm:justify-between"
      >
        <span className="flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0 text-orange" aria-hidden />
          {loadError}
        </span>
        <button
          type="button"
          onClick={() => setReloadKey((key) => key + 1)}
          className="min-h-9 rounded-full border border-orange/40 bg-surface px-4 text-xs font-semibold text-orange transition-colors hover:bg-orange/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
        >
          Coba lagi
        </button>
      </div>
    )
  }

  if (accounts.length === 0) {
    return (
      <p className="rounded-xl border border-border bg-surface px-4 py-10 text-center text-sm text-muted">
        Belum ada akun dosen terdaftar.
      </p>
    )
  }

  return (
    <section aria-labelledby="lecturer-directory-title" className="space-y-4">
      <div>
        <h2
          id="lecturer-directory-title"
          className="font-heading text-lg font-bold brand-gradient bg-clip-text text-transparent"
        >
          Data Dosen
        </h2>
        <p className="mt-1 text-sm text-muted">
          Daftar dosen aktif dan nonaktif beserta program studi dan status
          koordinator. Pengelolaan akun dilakukan di halaman Manajemen Akun.
        </p>
      </div>

      <div className="rounded-xl border border-border bg-surface">
        <div className="flex flex-wrap items-end gap-3 border-b border-border p-3">
          <TableSearchInput
            id="lecturer-directory-search"
            label="Cari dosen"
            placeholder="Nama, email, NIP, atau prodi"
            value={table.search}
            onChange={table.setSearch}
          />
          <div className="flex flex-col gap-1">
            <label
              htmlFor="lecturer-directory-status"
              className="text-xs font-semibold text-foreground"
            >
              Status
            </label>
            <select
              id="lecturer-directory-status"
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
              className={selectClass}
            >
              <option value="all">Semua status</option>
              <option value="active">Aktif</option>
              <option value="inactive">Nonaktif</option>
            </select>
          </div>
          <div className="flex flex-col gap-1">
            <label
              htmlFor="lecturer-directory-program"
              className="text-xs font-semibold text-foreground"
            >
              Program studi
            </label>
            <select
              id="lecturer-directory-program"
              value={programFilter}
              onChange={(event) => setProgramFilter(event.target.value)}
              className={selectClass}
            >
              <option value="all">Semua prodi</option>
              {programOptions.map((program) => (
                <option key={program} value={program}>
                  {program}
                </option>
              ))}
            </select>
          </div>
          <span className="ml-auto text-xs text-muted">
            {table.total} dosen
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[56rem] table-fixed text-left text-sm">
            <caption className="sr-only">Daftar dosen FTMM Compass</caption>
            <colgroup>
              <col className="w-[20%]" />
              <col className="w-[25%]" />
              <col className="w-[14%]" />
              <col className="w-[20%]" />
              <col className="w-[10%]" />
              <col className="w-[11%]" />
            </colgroup>
            <thead className="bg-secondary text-xs uppercase tracking-wide text-muted">
              <tr>
                <SortableTh
                  label="Nama"
                  sortKey="full_name"
                  sort={table.sort}
                  onSort={table.toggleSort}
                  className="px-4 py-3"
                />
                <SortableTh
                  label="Email"
                  sortKey="email"
                  sort={table.sort}
                  onSort={table.toggleSort}
                  className="px-4 py-3"
                />
                <SortableTh
                  label="NIP"
                  sortKey="employee_number"
                  sort={table.sort}
                  onSort={table.toggleSort}
                  className="px-4 py-3"
                />
                <SortableTh
                  label="Program studi"
                  sortKey="study_program"
                  sort={table.sort}
                  onSort={table.toggleSort}
                  className="px-4 py-3"
                />
                <th scope="col" className="px-4 py-3 font-semibold">
                  Koordinator
                </th>
                <th scope="col" className="px-4 py-3 font-semibold">
                  Status
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {table.pageItems.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-10 text-center text-sm text-muted"
                  >
                    Tidak ada dosen yang cocok dengan pencarian atau filter.
                  </td>
                </tr>
              ) : (
                table.pageItems.map((account) => (
                  <tr key={account.user_id} className="hover:bg-secondary/60">
                    <th
                      scope="row"
                      className="truncate px-4 py-3 font-medium text-navy"
                      title={account.full_name}
                    >
                      {account.full_name}
                    </th>
                    <td
                      className="truncate px-4 py-3 text-muted"
                      title={account.email}
                    >
                      {account.email}
                    </td>
                    <td className="truncate px-4 py-3 font-mono text-xs text-muted">
                      {account.employee_number ?? "-"}
                    </td>
                    <td
                      className="truncate px-4 py-3 text-muted"
                      title={account.study_program ?? undefined}
                    >
                      {account.study_program ?? "-"}
                    </td>
                    <td className="px-4 py-3">
                      <StatusLabel
                        variant={
                          account.is_program_coordinator ? "teal" : "neutral"
                        }
                      >
                        {account.is_program_coordinator ? "Ya" : "Tidak"}
                      </StatusLabel>
                    </td>
                    <td className="px-4 py-3">
                      <StatusLabel
                        variant={account.is_active ? "success" : "neutral"}
                      >
                        {account.is_active ? "Aktif" : "Nonaktif"}
                      </StatusLabel>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <TablePager
          page={table.page}
          pageCount={table.pageCount}
          pageSize={table.pageSize}
          total={table.total}
          from={table.from}
          to={table.to}
          onPage={table.setPage}
          onPageSize={table.setPageSize}
          idPrefix="lecturer-directory"
        />
      </div>
    </section>
  )
}
