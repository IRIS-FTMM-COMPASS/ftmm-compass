import { useState, useEffect } from "react"
import {
  AlertTriangle,
  Share2,
  Check,
  Download,
  Printer,
  Sparkles,
} from "lucide-react"
import { cn } from "@/shared/utils"
import SectionLabel from "@/shared/ui/SectionLabel"
import type { ScheduleItem } from "@/shared/domain/models"
import {
  copyTimetableShareUrl,
  getSharedTimetableFromLocation,
} from "@/shared/timetable/timetableShare"
import {
  exportTimetableToIcs,
  type IcsExportFailure,
} from "@/shared/timetable/icsExport"
import { useAcademicPeriod } from "@/shared/academic-period/academic"

const JAM_KE = [
  { ke: 1, label: "07.00", pukul: "07.00-07.50", startMin: 420 },
  { ke: 2, label: "07.50", pukul: "07.50-08.40", startMin: 470 },
  { ke: 3, label: "08.50", pukul: "08.50-09.40", startMin: 530 },
  { ke: 4, label: "09.40", pukul: "09.40-10.30", startMin: 580 },
  { ke: 5, label: "10.40", pukul: "10.40-11.30", startMin: 640 },
  { ke: 6, label: "11.30", pukul: "11.30-12.20", startMin: 690 },
  { ke: 7, label: "13.00", pukul: "13.00-13.50", startMin: 780 },
  { ke: 8, label: "13.50", pukul: "13.50-14.40", startMin: 830 },
  { ke: 9, label: "14.50", pukul: "14.50-15.40", startMin: 890 },
  { ke: 10, label: "15.40", pukul: "15.40-16.30", startMin: 940 },
  { ke: 11, label: "16.40", pukul: "16.40-17.30", startMin: 1000 },
  { ke: 12, label: "17.30", pukul: "17.30-18.20", startMin: 1050 },
] as const

const EXPORT_ERROR_MESSAGES: Record<IcsExportFailure, string> = {
  "no-schedule":
    "Belum ada jadwal untuk diekspor. Pilih kelas pada panel pemilihan kelas, lalu coba ekspor lagi.",

  "no-period":
    "Periode akademik belum tersedia. Muat ulang halaman; jika tetap kosong, hubungi admin akademik.",

  "browser-unavailable":
    "Ekspor tidak tersedia pada lingkungan ini. Buka halaman di browser lalu coba lagi.",

  failed: "Berkas .ics gagal dibuat. Coba ekspor sekali lagi.",
}

interface TimetableGridProps {
  schedule: ScheduleItem[]
  days: readonly string[]
  compact?: boolean
  semester?: number
  onNavigate?: (
    page: string,
    options?: {
      course?: unknown
    },
  ) => void

  onItemClick?: (item: ScheduleItem) => void
  onLoadSharedSchedule?: (items: ScheduleItem[], semester?: number) => void
  showActions?: boolean
  internalScroll?: boolean
  showSlotNumber?: boolean
}

export default function TimetableGrid({
  schedule,

  days,

  compact,

  semester,

  onNavigate,

  onItemClick,

  onLoadSharedSchedule,

  showActions = true,
  internalScroll = true,
  showSlotNumber = true,
}: TimetableGridProps) {
  const { period } = useAcademicPeriod()

  const [copied, setCopied] = useState(false)

  const [exported, setExported] = useState(false)

  const [exportError, setExportError] = useState<string | null>(null)

  const [sharedData, setSharedData] = useState<{
    schedule: ScheduleItem[]

    semester?: number
  } | null>(null)

  useEffect(() => {
    const shared = getSharedTimetableFromLocation()

    if (shared && shared.schedule.length > 0) {
      setSharedData(shared)

      onLoadSharedSchedule?.(shared.schedule, shared.semester)
    }
  }, [onLoadSharedSchedule])

  const displayedSchedule = sharedData ? sharedData.schedule : schedule

  const conflictingItems = displayedSchedule.filter((s) => s.conflict)

  const hasConflict = conflictingItems.length > 0

  const rowHeight = compact ? 40 : showSlotNumber ? 44 : 56

  const totalHeight = JAM_KE.length * rowHeight

  const minuteToY = (min: number): number => {
    for (let i = 0; i < JAM_KE.length; i++) {
      const slot = JAM_KE[i]

      if (min < slot.startMin) {
        return i * rowHeight
      }
      if (min < slot.startMin + 50) {
        return i * rowHeight + ((min - slot.startMin) / 50) * rowHeight
      }
    }

    return totalHeight
  }

  const mobileDays = days

    .map((day) => ({
      day,

      items: displayedSchedule

        .filter((item) => item.day === day)

        .sort((a, b) => a.start - b.start),
    }))

    .filter((entry) => entry.items.length > 0)

  const handleCopyLink = async () => {
    const res = await copyTimetableShareUrl(displayedSchedule, semester)

    if (res.success) {
      setCopied(true)

      setTimeout(() => setCopied(false), 2000)
    }
  }

  const handleExportIcs = () => {
    if (!period) {
      setExportError(EXPORT_ERROR_MESSAGES["no-period"])

      return
    }

    if (displayedSchedule.length === 0) {
      setExportError(EXPORT_ERROR_MESSAGES["no-schedule"])

      return
    }

    const result = exportTimetableToIcs(
      displayedSchedule,

      `jadwal-kuliah-ftmm${semester ? `-sem${semester}` : ""}.ics`,

      {
        firstWeekMonday: period.first_week_monday,

        semesterWeeks: period.semester_weeks,
      },
    )

    if (!result.ok) {
      setExportError(EXPORT_ERROR_MESSAGES[result.reason])

      return
    }

    setExportError(null)

    setExported(true)

    setTimeout(() => setExported(false), 2000)
  }

  const handlePrint = () => {
    if (typeof window !== "undefined") {
      window.print()
    }
  }

  const handleDismissShared = () => {
    setSharedData(null)

    if (
      typeof window !== "undefined" &&
      window.location.hash.includes("timetable")
    ) {
      history.replaceState(
        null,

        "",

        window.location.pathname + window.location.search,
      )
    }
  }

  return (
    <>
      {/* Printable Header — Visible ONLY when printing */}
      <div className="hidden print:block mb-4 border-b-2 border-navy pb-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold font-heading text-navy">
              UNIVERSITAS AIRLANGGA
            </h2>
            <h3 className="text-sm font-semibold text-navy/90">
              FAKULTAS TEKNOLOGI MAJU DAN MULTIDISIPLIN
            </h3>
            <p className="text-xs text-muted mt-0.5">
              Jadwal Perkuliahan Mahasiswa
              {semester ? `, Semester ${semester}` : ", Semester Aktif"}
            </p>
          </div>
          <div className="text-right text-xs text-muted">
            <p className="font-semibold text-navy">FTMM Compass Timetable</p>
            <p>
              {new Date().toLocaleDateString("id-ID", { dateStyle: "long" })}
            </p>
          </div>
        </div>
      </div>

      {sharedData && (
        <div className="bg-teal/15 border border-teal/40 rounded-xl p-3 mb-3 flex items-center justify-between gap-3 text-xs text-navy flex-shrink-0 print:hidden animate-in fade-in duration-200">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-teal-dark flex-shrink-0" />
            <span>
              <strong>Jadwal Dimuat dari Tautan Berbagi:</strong> Menampilkan{" "}
              {sharedData.schedule.length} kelas terjadwal.
            </span>
          </div>
          <button
            onClick={handleDismissShared}
            className="min-h-9 min-w-11 px-2.5 rounded-full bg-surface border border-border text-navy font-semibold hover:bg-navy/5 cursor-pointer transition-colors"
          >
            Kembali ke Jadwal Default
          </button>
        </div>
      )}

      {!compact && showActions && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2.5 flex-shrink-0 print:hidden">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-navy bg-navy/5 border border-navy/15 px-2.5 py-1 rounded-lg">
              {displayedSchedule.length} Kelas Terdaftar
            </span>
            {hasConflict && (
              <span className="text-xs font-semibold text-danger bg-danger/10 border border-danger/30 px-2.5 py-1 rounded-lg flex items-center gap-1">
                <AlertTriangle className="w-3.5 h-3.5" />
                {conflictingItems.length} Bentrok
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopyLink}
              title="Salin tautan jadwal ke clipboard ala NUSMods"
              className={cn(
                "min-h-9 px-4 rounded-full text-xs font-semibold border flex items-center gap-1.5 transition-all cursor-pointer shadow-2xs",

                copied
                  ? "bg-teal/20 text-navy border-teal/50"
                  : "bg-surface hover:bg-navy/5 text-navy border-border hover:border-navy/30",
              )}
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-navy" />
                  <span>Tautan Tersalin!</span>
                </>
              ) : (
                <>
                  <Share2 className="w-3.5 h-3.5" />
                  <span>Salin Tautan Jadwal</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleExportIcs}
              title="Ekspor ke iCalendar (.ics) untuk Google Calendar / Apple Calendar"
              className={cn(
                "min-h-9 px-4 rounded-full text-xs font-semibold border flex items-center gap-1.5 transition-all cursor-pointer shadow-2xs",

                exported
                  ? "bg-sky-100 text-navy border-sky-400/40"
                  : "bg-surface hover:bg-navy/5 text-navy border-border hover:border-navy/30",
              )}
            >
              <Download className="w-3.5 h-3.5" />
              <span>{exported ? "Terekspor!" : "Ekspor (.ics)"}</span>
            </button>

            <button
              type="button"
              onClick={handlePrint}
              title="Cetak jadwal atau simpan sebagai dokumen PDF"
              className="min-h-9 px-4 rounded-full text-xs font-semibold border border-transparent brand-gradient text-white hover:brightness-105 flex items-center gap-1.5 transition-all cursor-pointer shadow-2xs"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Cetak Jadwal / Simpan PDF</span>
            </button>
          </div>
        </div>
      )}

      {!compact && showActions && exportError && (
        <div
          role="alert"
          className="mb-3 bg-danger/10 border border-danger/30 rounded-xl p-3 flex items-start gap-2.5 text-xs text-danger print:hidden"
        >
          <AlertTriangle className="w-4 h-4 text-danger flex-shrink-0 mt-0.5" />
          <span>{exportError}</span>
        </div>
      )}

      {!compact && hasConflict && (
        <div className="bg-danger/10 border border-danger/30 rounded-xl p-4 flex items-start gap-3 mb-4 flex-shrink-0 print:hidden">
          <AlertTriangle className="w-5 h-5 text-danger flex-shrink-0 mt-0.5" />
          <div className="flex-1">
            <h4 className="font-medium text-danger text-sm">
              Terdeteksi Bentrok Jadwal Kuliah ({conflictingItems.length}{" "}
              Matkul)
            </h4>
            <p className="text-xs text-danger/80 mt-1">
              {conflictingItems

                .map((c) => `${c.code} (${c.sectionCode || "Kelas"})`)

                .join(" dan ")}{" "}
              memiliki irisan waktu kuliah pada hari yang sama. Silakan pilih
              kelas alternatif di panel pemilihan kelas.
            </p>
          </div>
        </div>
      )}

      <div className="space-y-3 p-3 md:hidden print:hidden">
        {mobileDays.length === 0 ? (
          <p className="px-2 py-6 text-center text-xs text-muted">
            Belum ada jadwal pada periode ini.
          </p>
        ) : (
          mobileDays.map(({ day, items }) => (
            <section key={day} aria-label={`Jadwal hari ${day}`}>
              <h3 className="mb-2 font-heading text-sm font-bold text-navy">
                {day}
              </h3>
              <div className="space-y-2">
                {items.map((item) => {
                  const content = (
                    <div className="flex items-start gap-3">
                      <div className="flex w-16 flex-shrink-0 flex-col font-mono text-[11px] text-muted">
                        <span>{String(item.start).padStart(2, "0")}:00</span>
                        <span>
                          {String(item.start + item.duration).padStart(2, "0")}
                          :00
                        </span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono text-[11px] font-bold opacity-80">
                            {item.code}
                          </span>
                          {item.sectionCode && (
                            <SectionLabel>{item.sectionCode}</SectionLabel>
                          )}
                          {item.conflict && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-danger">
                              <AlertTriangle className="h-3 w-3" />
                              Bentrok
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 line-clamp-2 text-sm font-medium text-navy">
                          {item.course}
                        </p>
                        <p className="mt-1 break-words text-xs text-muted">
                          {item.room}
                        </p>
                      </div>
                    </div>
                  )

                  const className = cn(
                    "w-full rounded-xl border p-3 text-left transition-colors",

                    item.color,

                    item.conflict && "border-danger border-dashed bg-danger/15",

                    onItemClick && "cursor-pointer hover:border-cyan-500",
                  )

                  return onItemClick ? (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onItemClick(item)}
                      className={className}
                    >
                      {content}
                    </button>
                  ) : (
                    <div key={item.id} className={className}>
                      {content}
                    </div>
                  )
                })}
              </div>
            </section>
          ))
        )}
      </div>

      <div
        className={cn(
          "hidden md:block print-timetable-surface print:block",

          internalScroll ? "overflow-auto" : "overflow-visible",

          !compact
            ? "flex-1 bg-surface border border-border rounded-xl relative"
            : "bg-surface relative",
        )}
      >
        <div
          className={cn(
            "flex flex-col w-full min-w-0",

            !compact && internalScroll && "h-full",
          )}
        >
          <div
            className={cn(
              "flex border-b border-border bg-background/50",
              internalScroll && "sticky top-0 z-20",
            )}
          >
            <div
              className={cn(
                "flex flex-shrink-0 border-r border-border",

                showSlotNumber
                  ? compact
                    ? "w-[180px]"
                    : "w-[216px]"
                  : compact
                    ? "w-14"
                    : "w-16",
              )}
            >
              {showSlotNumber && (
                <span
                  className={cn(
                    "flex items-center justify-center whitespace-nowrap border-r border-border/70 text-center font-heading font-semibold text-foreground",

                    compact
                      ? "w-12 p-2.5 text-xs"
                      : "w-16 p-2.5 text-xs lg:p-3 lg:text-sm",
                  )}
                >
                  Jam ke
                </span>
              )}
              <span
                className={cn(
                  "flex flex-1 items-center justify-center text-center font-heading font-semibold text-foreground",

                  compact ? "p-2.5 text-xs" : "p-2.5 text-xs lg:p-3 lg:text-sm",
                )}
              >
                Pukul
              </span>
            </div>
            {days.map((day) => (
              <div
                key={day}
                className={cn(
                  "flex-1 text-center border-r border-border font-heading text-xs font-semibold text-foreground last:border-r-0",

                  compact ? "p-2.5 text-xs" : "p-2.5 text-xs lg:p-3 lg:text-sm",
                )}
              >
                {day}
              </div>
            ))}
          </div>

          <div className={cn("flex relative", !compact && "flex-1")}>
            <div
              className={cn(
                "flex flex-shrink-0 border-r border-border bg-background/50 sticky left-0 z-10",

                showSlotNumber
                  ? compact
                    ? "w-[180px]"
                    : "w-[216px]"
                  : compact
                    ? "w-14"
                    : "w-16",
              )}
              style={{ height: `${totalHeight}px` }}
            >
              {showSlotNumber && (
                <div
                  className={cn(
                    "flex flex-col border-r border-border/70",

                    compact ? "w-12" : "w-16",
                  )}
                >
                  {JAM_KE.map((slot) => (
                    <div
                      key={slot.ke}
                      style={{ height: `${rowHeight}px` }}
                      className={cn(
                        "flex items-center justify-center border-b border-border/50 font-mono font-semibold text-muted",

                        compact ? "text-[10px]" : "text-xs",
                      )}
                    >
                      {slot.ke}
                    </div>
                  ))}
                </div>
              )}
              <div className="flex flex-1 flex-col">
                {JAM_KE.map((slot) => {
                  const [start, end] = slot.pukul.split("-")

                  return (
                    <div
                      key={slot.pukul}
                      style={{ height: `${rowHeight}px` }}
                      className={cn(
                        "flex items-center justify-center border-b border-border/50 font-mono text-muted",

                        compact ? "text-[10px]" : "text-xs",

                        showSlotNumber
                          ? "whitespace-nowrap"
                          : "flex-col gap-1 px-1 py-1.5 text-center leading-tight",
                      )}
                    >
                      {showSlotNumber ? (
                        slot.pukul
                      ) : (
                        <>
                          <span>{start}-</span>
                          <span>{end}</span>
                        </>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>

            <div className="flex-1 flex relative">
              {JAM_KE.map((slot, slotIndex) => (
                <div
                  key={slot.ke}
                  className="absolute left-0 right-0 border-t border-border/50 pointer-events-none"
                  style={{ top: `${slotIndex * rowHeight}px` }}
                />
              ))}
              <div
                className="absolute left-0 right-0 border-t border-border/50 pointer-events-none"
                style={{ top: `${totalHeight}px` }}
              />
              {days.map((day) => (
                <div
                  key={day}
                  className="flex-1 border-r border-border/50 last:border-r-0 relative"
                >
                  {displayedSchedule

                    .filter((s) => s.day === day)

                    .map((item) => {
                      const minHeight = compact ? 44 : 56

                      const startMin = Math.round(item.start * 60)

                      const endMin = Math.round(
                        (item.start + item.duration) * 60,
                      )

                      const height = Math.max(
                        minuteToY(endMin) - minuteToY(startMin),

                        minHeight,
                      )

                      const top = Math.min(
                        Math.max(minuteToY(startMin), 0),

                        totalHeight - minHeight,
                      )

                      return (
                        <div
                          key={item.id}
                          onClick={() => onItemClick?.(item)}
                          className={cn(
                            "absolute left-1 right-1 rounded-md p-2 border shadow-2xs flex flex-col overflow-hidden transition-all",

                            item.color,

                            item.conflict &&
                              "border-danger border-dashed bg-danger/15 z-10 ring-1 ring-danger/30",

                            onItemClick && "cursor-pointer hover:shadow-md",
                          )}
                          style={{ top: `${top}px`, height: `${height}px` }}
                        >
                          {item.conflict && (
                            <div className="absolute top-1 right-1 text-danger">
                              <AlertTriangle className="w-3.5 h-3.5" />
                            </div>
                          )}
                          <div className="flex items-center gap-1">
                            <span
                              className={cn(
                                "font-mono font-bold opacity-80",

                                compact
                                  ? "text-[9px]"
                                  : "text-[10px] lg:text-xs",
                              )}
                            >
                              {item.code}
                            </span>
                            {item.sectionCode && (
                              <SectionLabel
                                className={
                                  compact ? "px-1 text-[8px]" : "text-[9px]"
                                }
                              >
                                {item.sectionCode}
                              </SectionLabel>
                            )}
                          </div>
                          <span
                            className={cn(
                              "font-medium leading-tight mt-0.5 line-clamp-2",

                              compact ? "text-xs" : "text-xs lg:text-sm",
                            )}
                          >
                            {item.course}
                          </span>
                          <span
                            title={item.room}
                            className={cn(
                              "mt-auto opacity-70 break-words",

                              compact
                                ? "text-[10px]"
                                : "text-[10px] lg:text-xs",
                            )}
                          >
                            {item.room}
                          </span>
                        </div>
                      )
                    })}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {compact && hasConflict && (
        <div className="px-5 pb-5 print:hidden">
          <div className="bg-danger/10 border border-danger/30 rounded-xl p-4 flex items-start gap-3">
            <AlertTriangle className="w-4 h-4 text-danger flex-shrink-0 mt-0.5" />
            <div className="flex-1">
              <p className="text-sm text-danger font-medium">
                Bentrok jadwal terdeteksi ({conflictingItems.length} Matkul)
              </p>
              <p className="text-xs text-danger/70 mt-0.5">
                {conflictingItems

                  .map(
                    (c) =>
                      `${c.code} ${c.sectionCode ? `(${c.sectionCode})` : ""}`,
                  )

                  .join(" dan ")}{" "}
                memiliki jam kuliah bertabrakan.
              </p>
            </div>
            <button
              onClick={() => onNavigate?.("schedule-builder")}
              className="min-h-9 px-2 text-xs font-medium text-danger hover:underline flex-shrink-0 whitespace-nowrap cursor-pointer"
            >
              Perbaiki &rarr;
            </button>
          </div>
        </div>
      )}
    </>
  )
}
