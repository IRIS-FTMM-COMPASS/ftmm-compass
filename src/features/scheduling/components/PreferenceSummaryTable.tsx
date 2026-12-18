import StatusLabel from "@/shared/ui/StatusLabel"
import type { PreferenceSummaryItem } from "../schedulingService"

function formatDeadline(value: string | null): string {
  if (!value) return "Belum ditetapkan"
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return "Belum ditetapkan"
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "long",
    timeStyle: "short",
  }).format(date)
}

interface PreferenceSummaryTableProps {
  items: PreferenceSummaryItem[]
}

export default function PreferenceSummaryTable({
  items,
}: PreferenceSummaryTableProps) {
  return (
    <>
      <div
        role="region"
        aria-label="Tabel kelengkapan preferensi dosen"
        tabIndex={0}
        className="hidden overflow-x-auto md:block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <table className="w-full min-w-[800px] table-fixed border-collapse text-left text-sm">
          <caption className="sr-only">Kelengkapan preferensi dosen</caption>
          <colgroup>
            <col className="w-[24%]" />
            <col className="w-[12%]" />
            <col className="w-[16%]" />
            <col className="w-[13%]" />
            <col className="w-[15%]" />
            <col className="w-[20%]" />
          </colgroup>
          <thead className="bg-secondary text-xs uppercase tracking-wide text-navy/80">
            <tr>
              <th scope="col" className="px-3 py-3 font-semibold">
                Nama dosen
              </th>
              <th scope="col" className="px-3 py-3 font-semibold">
                Prodi
              </th>
              <th scope="col" className="px-3 py-3 font-semibold">
                Status
              </th>
              <th scope="col" className="px-3 py-3 text-right font-semibold">
                Jam preferensi
              </th>
              <th scope="col" className="px-3 py-3 text-right font-semibold">
                Blok tidak tersedia
              </th>
              <th scope="col" className="px-3 py-3 font-semibold">
                Deadline
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {items.map((item) => {
              const deadline = formatDeadline(item.deadline)
              return (
                <tr key={item.user_id}>
                  <th scope="row" className="px-3 py-3 font-medium text-navy">
                    <div className="truncate" title={item.full_name}>
                      {item.full_name}
                    </div>
                  </th>
                  <td className="px-3 py-3 text-muted">
                    <div className="truncate" title={item.study_program_code}>
                      {item.study_program_code}
                    </div>
                  </td>
                  <td className="px-3 py-3">
                    <StatusLabel
                      variant={item.status === "filled" ? "success" : "danger"}
                    >
                      {item.status === "filled"
                        ? "Sudah mengisi"
                        : "Belum mengisi"}
                    </StatusLabel>
                  </td>
                  <td className="px-3 py-3 text-right tabular-nums">
                    {item.preferred_count}
                  </td>
                  <td className="px-3 py-3 text-right tabular-nums">
                    {item.unavailable_count}
                  </td>
                  <td className="px-3 py-3 text-muted">
                    <div className="truncate" title={deadline}>
                      {deadline}
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <ul className="divide-y divide-border md:hidden">
        {items.map((item) => (
          <li key={item.user_id} className="space-y-2 p-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <p className="font-semibold text-navy">{item.full_name}</p>
              <StatusLabel
                variant={item.status === "filled" ? "success" : "danger"}
              >
                {item.status === "filled" ? "Sudah mengisi" : "Belum mengisi"}
              </StatusLabel>
            </div>
            <dl className="grid grid-cols-2 gap-2 text-xs">
              <div>
                <dt className="text-muted">Prodi</dt>
                <dd className="mt-0.5 text-foreground">
                  {item.study_program_code}
                </dd>
              </div>
              <div>
                <dt className="text-muted">Deadline</dt>
                <dd className="mt-0.5 text-foreground">
                  {formatDeadline(item.deadline)}
                </dd>
              </div>
              <div>
                <dt className="text-muted">Jam preferensi</dt>
                <dd className="mt-0.5 tabular-nums text-foreground">
                  {item.preferred_count}
                </dd>
              </div>
              <div>
                <dt className="text-muted">Blok tidak tersedia</dt>
                <dd className="mt-0.5 tabular-nums text-foreground">
                  {item.unavailable_count}
                </dd>
              </div>
            </dl>
          </li>
        ))}
      </ul>
    </>
  )
}
