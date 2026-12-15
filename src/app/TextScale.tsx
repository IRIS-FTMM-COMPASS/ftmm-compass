import { useEffect } from "react"
import { useSession } from "@/features/auth/session"

export default function TextScale() {
  const { user } = useSession()

  useEffect(() => {
    const root = document.documentElement
    if (user) {
      root.setAttribute("data-text-scale", "on")
    } else {
      root.removeAttribute("data-text-scale")
    }
    return () => root.removeAttribute("data-text-scale")
  }, [user])

  return null
}
