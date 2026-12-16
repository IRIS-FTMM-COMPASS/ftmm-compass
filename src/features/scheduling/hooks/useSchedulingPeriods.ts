import { useCallback, useEffect, useRef, useState } from "react"
import { apiErrorMessage } from "@/shared/api/client"

interface PeriodOption {
  academic_period_id: string
  is_active?: boolean
}

interface PeriodListResponse<T> {
  data: T[]
  meta?: { current_academic_period_id?: string | null; [key: string]: unknown }
}

interface UseSchedulingPeriodsArgs<T extends PeriodOption> {
  enabled?: boolean
  load: () => Promise<PeriodListResponse<T>>
  initialPeriodId?: string | null
  preferActive?: boolean
}

export function useSchedulingPeriods<T extends PeriodOption>({
  enabled = true,
  load,
  initialPeriodId,
  preferActive = false,
}: UseSchedulingPeriodsArgs<T>) {
  const loadRef = useRef(load)
  loadRef.current = load
  const [periods, setPeriods] = useState<T[]>([])
  const [periodId, setPeriodId] = useState("")
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)
  const reload = useCallback(() => setReloadKey((key) => key + 1), [])

  useEffect(() => {
    if (!enabled) return
    let active = true
    setIsLoading(true)
    setError(null)
    loadRef
      .current()
      .then((response) => {
        if (!active) return
        setPeriods(response.data)
        setPeriodId((current) => {
          const requestedPeriod = response.data.some(
            (period) => period.academic_period_id === initialPeriodId,
          )
            ? initialPeriodId
            : null
          const preferredPeriod = preferActive
            ? response.data.find((period) => period.is_active)
                ?.academic_period_id
            : (response.meta?.current_academic_period_id as string | null)
          return (
            requestedPeriod ||
            current ||
            preferredPeriod ||
            response.data[0]?.academic_period_id ||
            ""
          )
        })
      })
      .catch((cause) => {
        if (active) {
          setError(
            apiErrorMessage(
              cause,
              "Daftar periode akademik tidak dapat dimuat.",
            ),
          )
        }
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })
    return () => {
      active = false
    }
  }, [enabled, initialPeriodId, preferActive, reloadKey])

  return {
    periods,
    periodId,
    setPeriodId,
    isLoading,
    error,
    reload,
  }
}
