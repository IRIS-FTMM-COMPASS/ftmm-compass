import { useCallback, useEffect, useMemo, useState } from "react"
import { apiErrorMessage } from "@/shared/api/client"
import type { AuthUser } from "@/features/auth/authService"
import {
  SCHEDULING_STATUS_CHANGED_EVENT,
  TIMETABLE_UPDATED_EVENT,
} from "@/features/scheduling/events"
import {
  dashboardService,
  type DashboardMeResponse,
  type DashboardScheduleItem,
} from "@/features/dashboard/dashboardService"
import type { ScheduleItem } from "@/shared/domain/models"
import { BUILDER_COLOR_PALETTE } from "@/features/schedule-builder/builder"

const SCHEDULE_COLOR_CLASSES: Record<string, string> = {
  teal: BUILDER_COLOR_PALETTE[0],

  navy: BUILDER_COLOR_PALETTE[2],

  gold: BUILDER_COLOR_PALETTE[1],

  orange: "bg-orange/15 text-navy border-orange/40",
}

function toScheduleItem(item: DashboardScheduleItem): ScheduleItem | null {
  const [startHour, startMinute] = item.start_time.split(":").map(Number)

  const [endHour, endMinute] = item.end_time.split(":").map(Number)

  if (![startHour, startMinute, endHour, endMinute].every(Number.isFinite)) {
    return null
  }

  const start = startHour + startMinute / 60

  const end = endHour + endMinute / 60

  if (end <= start) return null

  return {
    id: item.id,

    course: item.course_name,

    code: item.course_code,

    day: item.day,

    start,

    duration: end - start,

    color: SCHEDULE_COLOR_CLASSES[item.color ?? ""] ?? BUILDER_COLOR_PALETTE[0],

    room: item.room || "Ruang belum ditentukan",

    sectionCode: item.class_name ?? undefined,

    lecturer: item.lecturer ?? undefined,
  }
}

export function useDashboardData(user: AuthUser | null) {
  const [dashboardData, setDashboardData] =
    useState<DashboardMeResponse | null>(null)

  const [isLoading, setIsLoading] = useState(true)

  const [error, setError] = useState<string | null>(null)

  const [attempt, setAttempt] = useState(0)

  const retry = useCallback(() => setAttempt((value) => value + 1), [])

  useEffect(() => {
    let mounted = true

    setIsLoading(true)

    setError(null)

    dashboardService

      .getDashboardMe()

      .then((data) => {
        if (mounted) setDashboardData(data)
      })

      .catch((cause: unknown) => {
        if (mounted) {
          setDashboardData(null)

          setError(
            apiErrorMessage(cause, "Gagal memuat data dashboard. Coba lagi."),
          )
        }
      })

      .finally(() => {
        if (mounted) setIsLoading(false)
      })

    return () => {
      mounted = false
    }
  }, [user, attempt])

  useEffect(() => {
    window.addEventListener(TIMETABLE_UPDATED_EVENT, retry)

    window.addEventListener(SCHEDULING_STATUS_CHANGED_EVENT, retry)

    return () => {
      window.removeEventListener(TIMETABLE_UPDATED_EVENT, retry)

      window.removeEventListener(SCHEDULING_STATUS_CHANGED_EVENT, retry)
    }
  }, [retry])

  const displayedSchedule = useMemo<ScheduleItem[]>(
    () =>
      user?.role === "admin"
        ? []
        : (dashboardData?.schedule ?? [])

            .map(toScheduleItem)

            .filter((item): item is ScheduleItem => item !== null),

    [user?.role, dashboardData],
  )

  const hasConflict = displayedSchedule.some((item) => item.conflict)

  return {
    dashboardData,

    scheduleStatus: dashboardData?.schedule_status,

    isLoading,

    displayedSchedule,

    hasConflict,

    error,

    retry,
  }
}
