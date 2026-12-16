import type { ReactNode } from "react"
import {
  BookOpen,
  CalendarDays,
  Clock3,
  GraduationCap,
  MapPin,
  Vote,
} from "lucide-react"
import type {
  ActivePlanWidgetData,
  ChatWidgetPayload,
  PollingVotesWidgetData,
  SksSummaryWidgetData,
  WeeklyScheduleWidgetData,
} from "@/features/chatbot/chatService"

interface ChatWidgetProps {
  widget: ChatWidgetPayload
  onNavigate?: (page: string) => void
}

interface WidgetShellProps {
  icon: ReactNode
  title: string
  subtitle: string
  badge?: string
  children: ReactNode
}

function WidgetShell({
  icon,
  title,
  subtitle,
  badge,
  children,
}: WidgetShellProps) {
  return (
    <section className="bg-surface border-2 border-teal-500/40 rounded-2xl p-5 shadow-md flex flex-col gap-4 animate-in zoom-in-95 duration-300">
      <div className="flex items-start justify-between gap-3 border-b border-border/70 pb-3">
        <div className="flex items-center gap-2 min-w-0">
          <div className="p-2 bg-teal-100 text-navy rounded-lg flex-shrink-0">
            {icon}
          </div>
          <div className="min-w-0">
            <h4 className="font-heading font-bold text-sm brand-gradient bg-clip-text text-transparent break-words">
              {title}
            </h4>
            <p className="text-xs text-muted break-words">{subtitle}</p>
          </div>
        </div>
        {badge && (
          <span className="text-xs px-2.5 py-1 bg-teal/20 text-navy font-semibold rounded-full border border-teal/30 flex-shrink-0">
            {badge}
          </span>
        )}
      </div>
      {children}
    </section>
  )
}

function SksSummaryCard({ data }: { data: SksSummaryWidgetData }) {
  const pct = Math.min(100, Math.max(0, data.completion_percentage))
  return (
    <WidgetShell
      icon={<BookOpen className="w-5 h-5 text-navy" aria-hidden="true" />}
      title="Capaian SKS"
      subtitle={`Semester saat ini: ${data.current_semester}`}
      badge={`${data.completion_percentage}% selesai`}
    >
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-navy">
            {data.sks_completed} / {data.sks_target} SKS
          </span>
          <span className="text-muted">Target kelulusan</span>
        </div>
        <div
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(pct)}
          aria-label="Progres SKS ditempuh"
          className="h-2 w-full rounded-full bg-border overflow-hidden"
        >
          <div
            className="h-full rounded-full bg-teal-500 transition-all"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <div className="rounded-xl border border-border/60 bg-background/60 p-3">
          <span className="block text-[10px] text-muted">SKS ditempuh</span>
          <span className="font-heading text-sm font-bold text-navy">
            {data.sks_completed}
          </span>
        </div>
        <div className="rounded-xl border border-border/60 bg-background/60 p-3">
          <span className="block text-[10px] text-muted">SKS direncanakan</span>
          <span className="font-heading text-sm font-bold text-navy">
            {data.sks_planned}
          </span>
        </div>
        <div className="rounded-xl border border-border/60 bg-background/60 p-3">
          <span className="block text-[10px] text-muted">MK direncanakan</span>
          <span className="font-heading text-sm font-bold text-navy">
            {data.courses_planned}
          </span>
        </div>
        <div className="rounded-xl border border-border/60 bg-background/60 p-3">
          <span className="block text-[10px] text-muted">IPK</span>
          <span className="font-heading text-sm font-bold text-navy">
            {data.gpa > 0 ? data.gpa.toFixed(2) : "-"}
          </span>
        </div>
      </div>
      {data.predicate && (
        <p className="text-xs text-muted">Predikat: {data.predicate}</p>
      )}
    </WidgetShell>
  )
}

const DAY_ORDER = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat"]

function WeeklyScheduleCard({ data }: { data: WeeklyScheduleWidgetData }) {
  const dayNames = [
    ...new Set([...DAY_ORDER, ...data.items.map((item) => item.day)]),
  ].filter((day) => day && data.items.some((item) => item.day === day))
  return (
    <WidgetShell
      icon={<CalendarDays className="w-5 h-5 text-navy" aria-hidden="true" />}
      title="Jadwal Kuliah"
      subtitle={data.schedule_status || "Status jadwal belum tersedia"}
      badge={`${data.items.length} kelas`}
    >
      {data.items.length === 0 ? (
        <p className="text-sm text-muted">
          Belum ada jadwal kuliah pada periode akademik aktif.
        </p>
      ) : (
        <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
          {dayNames.map((day) => {
            const items = data.items
              .filter((item) => item.day === day)
              .sort((a, b) => a.start_time.localeCompare(b.start_time))
            return (
              <div key={day} className="space-y-2">
                <h5 className="font-heading text-xs font-bold text-navy">
                  {day}
                </h5>
                <ul className="space-y-2">
                  {items.map((item, index) => (
                    <li
                      key={`${item.course_code}-${item.start_time}-${index}`}
                      className="rounded-xl border border-border/70 bg-background/60 p-3 min-w-0"
                    >
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-mono font-bold text-navy">
                          {item.course_code}
                        </span>
                        {item.class_name && (
                          <span className="font-mono text-[10px] font-semibold px-1.5 py-0.5 rounded bg-navy/10 text-navy">
                            {item.class_name}
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1 text-muted">
                          <Clock3 className="w-3 h-3" aria-hidden="true" />
                          {item.start_time}
                          {item.end_time ? ` - ${item.end_time}` : ""}
                        </span>
                      </div>
                      <p className="mt-1 text-sm font-medium text-foreground break-words">
                        {item.course_name}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                        <span className="inline-flex items-center gap-1 break-words">
                          <MapPin
                            className="w-3 h-3 flex-shrink-0"
                            aria-hidden="true"
                          />
                          {item.room || "Ruangan belum ditentukan"}
                        </span>
                        {item.lecturer && (
                          <span className="break-words">{item.lecturer}</span>
                        )}
                        <span className="font-mono">{item.credits} SKS</span>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )
          })}
        </div>
      )}
    </WidgetShell>
  )
}

function PollingVotesCard({
  data,
  onNavigate,
}: {
  data: PollingVotesWidgetData
  onNavigate?: (page: string) => void
}) {
  const period = data.period
  return (
    <WidgetShell
      icon={<Vote className="w-5 h-5 text-navy" aria-hidden="true" />}
      title="Voting MK Pilihan"
      subtitle={
        period
          ? `${period.title || "Polling aktif"} ${period.academic_year} ${period.term}`
          : "Tidak ada periode aktif"
      }
      badge={
        period
          ? `${data.votes.length}/${period.max_votes_per_student} vote`
          : undefined
      }
    >
      {!period ? (
        <p className="text-sm text-muted">
          Tidak ada periode polling mata kuliah pilihan yang sedang aktif saat
          ini.
        </p>
      ) : data.votes.length === 0 ? (
        <p className="text-sm text-muted">
          Anda belum memilih mata kuliah pilihan pada periode ini.
        </p>
      ) : (
        <ol className="space-y-2">
          {data.votes.map((vote) => (
            <li
              key={`${vote.priority}-${vote.course_code}`}
              className="flex items-start gap-3 rounded-xl border border-border/70 bg-background/60 p-3 min-w-0"
            >
              <span className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full bg-navy/10 font-mono text-xs font-bold text-navy">
                {vote.priority}
              </span>
              <div className="min-w-0">
                <p className="font-mono text-xs font-bold text-navy break-words">
                  {vote.course_code}
                </p>
                <p className="text-sm font-medium text-foreground break-words">
                  {vote.course_name}
                </p>
                {vote.credits > 0 && (
                  <p className="text-xs text-muted">{vote.credits} SKS</p>
                )}
              </div>
            </li>
          ))}
        </ol>
      )}
      {period && onNavigate && (
        <button
          type="button"
          onClick={() => onNavigate("dashboard")}
          className="w-full min-h-11 py-3 px-4 rounded-xl font-medium text-sm bg-navy-light text-white hover:bg-navy transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 focus-visible:ring-offset-2"
        >
          Buka Dashboard Polling
        </button>
      )}
    </WidgetShell>
  )
}

function ActivePlanCard({
  data,
  onNavigate,
}: {
  data: ActivePlanWidgetData
  onNavigate?: (page: string) => void
}) {
  const plan = data.plan
  return (
    <WidgetShell
      icon={<GraduationCap className="w-5 h-5 text-navy" aria-hidden="true" />}
      title="Rencana Studi Aktif"
      subtitle={plan ? plan.name : "Belum ada rencana aktif"}
      badge={plan ? `${plan.total_credits} SKS` : undefined}
    >
      {!plan ? (
        <p className="text-sm text-muted">
          Anda belum memiliki rencana studi aktif yang tersimpan di Degree
          Planner.
        </p>
      ) : (
        <>
          <div className="grid grid-cols-3 gap-2 rounded-xl border border-border/50 bg-background/60 p-3 text-xs">
            <div>
              <span className="block text-[10px] text-muted">
                Program Studi
              </span>
              <span className="font-bold text-navy break-words">
                {plan.program_studi}
              </span>
            </div>
            <div>
              <span className="block text-[10px] text-muted">Target Lulus</span>
              <span className="font-bold text-navy">
                Sem {plan.target_semester}
              </span>
            </div>
            <div>
              <span className="block text-[10px] text-muted">Jumlah MK</span>
              <span className="font-bold text-navy">{plan.items.length}</span>
            </div>
          </div>
          {plan.items.length === 0 ? (
            <p className="text-sm text-muted">
              Rencana studi aktif ini belum berisi mata kuliah.
            </p>
          ) : (
            <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
              {Object.entries(
                plan.items.reduce<Record<number, typeof plan.items>>(
                  (groups, item) => {
                    const semester = item.semester || 0
                    groups[semester] = [...(groups[semester] || []), item]
                    return groups
                  },
                  {},
                ),
              )
                .sort(([a], [b]) => Number(a) - Number(b))
                .map(([semester, items]) => (
                  <div key={semester} className="space-y-1.5">
                    <h5 className="font-heading text-xs font-bold text-navy">
                      Semester {semester}
                    </h5>
                    <ul className="space-y-1.5">
                      {items.map((item) => (
                        <li
                          key={`${item.code}-${item.semester}`}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/70 bg-background/60 p-3 text-sm min-w-0"
                        >
                          <span className="min-w-0 break-words">
                            <span className="font-mono text-xs font-bold text-navy">
                              {item.code}
                            </span>{" "}
                            {item.name}
                          </span>
                          <span className="text-xs text-muted whitespace-nowrap">
                            {item.credits} SKS
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
            </div>
          )}
        </>
      )}
      {onNavigate && (
        <button
          type="button"
          onClick={() => onNavigate("degree-planner")}
          className="w-full min-h-11 py-3 px-4 rounded-xl font-medium text-sm bg-navy-light text-white hover:bg-navy transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 focus-visible:ring-offset-2"
        >
          Buka Degree Planner
        </button>
      )}
    </WidgetShell>
  )
}

export default function ChatWidgetCard({
  widget,
  onNavigate,
}: ChatWidgetProps) {
  if (widget.type === "sks_summary") {
    return <SksSummaryCard data={widget.data} />
  }
  if (widget.type === "weekly_schedule") {
    return <WeeklyScheduleCard data={widget.data} />
  }
  if (widget.type === "polling_votes") {
    return <PollingVotesCard data={widget.data} onNavigate={onNavigate} />
  }
  if (widget.type === "active_plan") {
    return <ActivePlanCard data={widget.data} onNavigate={onNavigate} />
  }
  return null
}
