import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react"
import {
  pollingService,
  type DemandAnalyticsResponse,
  type PollingPeriod,
  type StudentVote,
} from "@/features/polling/pollingService"
import { apiErrorMessage } from "@/shared/api/client"
import { useSession } from "@/features/auth/session"

interface PollingContextValue {
  period: PollingPeriod | null
  myVotes: StudentVote[]
  demand: Record<string, DemandAnalyticsResponse>
  isLoading: boolean
  error: string | null
  loadDemand: (studyProgram: string) => Promise<void>
  submitVote: (courseId: string) => Promise<void>
  removeVote: (courseId: string) => Promise<void>
}

const PollingContext = createContext<PollingContextValue | null>(null)

export function PollingProvider({ children }: { children: ReactNode }) {
  const { user } = useSession()
  const [period, setPeriod] = useState<PollingPeriod | null>(null)
  const [myVotes, setMyVotes] = useState<StudentVote[]>([])
  const [demand, setDemand] = useState<Record<string, DemandAnalyticsResponse>>(
    {},
  )
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    setIsLoading(true)
    const votesRequest =
      user?.role === "student"
        ? pollingService.getMyVotes()
        : Promise.resolve<StudentVote[]>([])
    Promise.all([pollingService.getActivePeriod(), votesRequest])
      .then(([nextPeriod, votes]) => {
        if (!active) return
        setPeriod(nextPeriod)
        setMyVotes(votes)
      })
      .catch((cause) => {
        if (active)
          setError(
            apiErrorMessage(
              cause,
              "Survei mata kuliah pilihan tidak tersedia.",
            ),
          )
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })
    return () => {
      active = false
    }
  }, [user?.role])

  const loadDemand = useCallback(
    async (studyProgram: string) => {
      const key = studyProgram || "all"
      try {
        const result = await pollingService.getDemandAnalytics(
          studyProgram,
          user?.role,
        )
        setDemand((prev) => ({ ...prev, [key]: result }))
        setPeriod(result.period)
      } catch (cause) {
        setError(apiErrorMessage(cause, "Rekap peminatan tidak tersedia."))
      }
    },
    [user?.role],
  )

  const submitVote = useCallback(async (courseId: string) => {
    const vote = await pollingService.submitVote({
      course_id: courseId,
    })
    setMyVotes((prev) => [
      ...prev.filter(
        (item) =>
          item.course_id !== vote.course_id &&
          (!vote.course_code || item.course_code !== vote.course_code),
      ),
      vote,
    ])
  }, [])

  const removeVote = useCallback(async (courseId: string) => {
    await pollingService.removeVote(courseId)
    setMyVotes((prev) =>
      prev.filter(
        (item) => item.course_id !== courseId && item.course_code !== courseId,
      ),
    )
  }, [])

  const value = useMemo(
    () => ({
      period,
      myVotes,
      demand,
      isLoading,
      error,
      loadDemand,
      submitVote,
      removeVote,
    }),
    [
      period,
      myVotes,
      demand,
      isLoading,
      error,
      loadDemand,
      submitVote,
      removeVote,
    ],
  )

  return (
    <PollingContext.Provider value={value}>{children}</PollingContext.Provider>
  )
}

export function usePolling(): PollingContextValue {
  const context = useContext(PollingContext)
  if (!context) {
    throw new Error("usePolling harus dipakai di dalam PollingProvider")
  }
  return context
}
