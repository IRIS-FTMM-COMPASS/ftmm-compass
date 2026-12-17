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
  academicService,
  type AcademicPeriod,
} from "@/shared/academic-period/academicService"
import { apiErrorMessage } from "@/shared/api/client"
import { useSession } from "@/features/auth/session"

interface AcademicPeriodContextValue {
  period: AcademicPeriod | null
  isLoading: boolean
  error: string | null
  refresh: () => void
}

const AcademicPeriodContext = createContext<AcademicPeriodContextValue | null>(
  null,
)

export function AcademicPeriodProvider({ children }: { children: ReactNode }) {
  const { isLoggedIn } = useSession()
  const [period, setPeriod] = useState<AcademicPeriod | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)
  const refresh = useCallback(() => setReloadKey((key) => key + 1), [])

  useEffect(() => {
    if (!isLoggedIn) {
      setPeriod(null)
      setError(null)
      setIsLoading(false)
      return
    }

    let active = true
    setIsLoading(true)
    academicService
      .getCurrent()
      .then((value) => {
        if (!active) return
        setPeriod(value)
        setError(null)
      })
      .catch((cause) => {
        if (active) {
          setError(apiErrorMessage(cause, "Periode akademik tidak tersedia."))
        }
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })

    return () => {
      active = false
    }
  }, [isLoggedIn, reloadKey])

  useEffect(() => {
    if (!isLoggedIn) return
    const handleFocus = () => setReloadKey((key) => key + 1)
    window.addEventListener("focus", handleFocus)
    return () => window.removeEventListener("focus", handleFocus)
  }, [isLoggedIn])

  const value = useMemo(
    () => ({ period, isLoading, error, refresh }),
    [period, isLoading, error, refresh],
  )

  return (
    <AcademicPeriodContext.Provider value={value}>
      {children}
    </AcademicPeriodContext.Provider>
  )
}

export function useAcademicPeriod(): AcademicPeriodContextValue {
  const context = useContext(AcademicPeriodContext)
  if (!context) {
    throw new Error(
      "useAcademicPeriod harus dipakai di dalam AcademicPeriodProvider",
    )
  }
  return context
}
