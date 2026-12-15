import { useCallback, useEffect, useState } from "react"
import { schedulingService } from "@/features/scheduling/schedulingService"
import { SCHEDULING_STATUS_CHANGED_EVENT } from "@/features/scheduling/events"
import { isFinalFromPrograms } from "@/features/scheduling/boardModel"

const STATUS_POLL_INTERVAL_MS = 5_000

export function useSchedulingStatus() {
  const [isFinal, setIsFinal] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [attempt, setAttempt] = useState(0)

  const retry = useCallback(() => setAttempt((value) => value + 1), [])

  useEffect(() => {
    let mounted = true
    const controller = new AbortController()
    setIsLoading(true)
    schedulingService
      .getBoard(controller.signal)
      .then((response) => {
        if (mounted) setIsFinal(isFinalFromPrograms(response.data.programs))
      })
      .catch(() => {
        if (mounted) setIsFinal(false)
      })
      .finally(() => {
        if (mounted) setIsLoading(false)
      })
    return () => {
      mounted = false
      controller.abort()
    }
  }, [attempt])

  useEffect(() => {
    window.addEventListener(SCHEDULING_STATUS_CHANGED_EVENT, retry)
    const interval = window.setInterval(retry, STATUS_POLL_INTERVAL_MS)
    return () => {
      window.removeEventListener(SCHEDULING_STATUS_CHANGED_EVENT, retry)
      window.clearInterval(interval)
    }
  }, [retry])

  return { isFinal, isLoading, retry }
}
