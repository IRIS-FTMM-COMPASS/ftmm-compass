import { useState, useRef, useEffect } from "react"
import { Bell } from "lucide-react"
import { cn } from "@/shared/utils"
import { apiFetch, apiErrorMessage } from "@/shared/api/client"
import { type AuthUser } from "@/features/auth/authService"

export interface AcademicNotification {
  id: string
  title: string
  message: string
  type: "warning" | "deadline" | "info"
  timestamp: string
  isRead: boolean
}

interface NotificationDropdownProps {
  currentUser?: AuthUser | null
}

export default function NotificationDropdown({
  currentUser,
}: NotificationDropdownProps) {
  const [isOpen, setIsOpen] = useState(false)

  const [notifications, setNotifications] = useState<AcademicNotification[]>([])

  const [error, setError] = useState<string | null>(null)

  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let mounted = true

    setError(null)

    apiFetch<{
      items: {
        id: string

        title: string

        message: string

        type: AcademicNotification["type"]

        timestamp: string

        is_read: boolean
      }[]
    }>("/api/v1/notifications/me", { auth: true })
      .then((data) => {
        if (!mounted) return

        setNotifications(
          (data.items ?? []).map((item) => ({
            id: item.id,

            title: item.title,

            message: item.message,

            type: item.type,

            timestamp: item.timestamp,

            isRead: item.is_read,
          })),
        )
      })

      .catch((cause: unknown) => {
        if (mounted) {
          setNotifications([])

          setError(
            apiErrorMessage(cause, "Notifikasi tidak dapat dimuat. Coba lagi."),
          )
        }
      })

    return () => {
      mounted = false
    }
  }, [currentUser?.role, attempt])

  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === "visible") {
        setAttempt((value) => value + 1)
      }
    }
    const interval = window.setInterval(refresh, 30000)
    window.addEventListener("focus", refresh)
    document.addEventListener("visibilitychange", refresh)
    return () => {
      window.clearInterval(interval)
      window.removeEventListener("focus", refresh)
      document.removeEventListener("visibilitychange", refresh)
    }
  }, [])

  const dropdownRef = useRef<HTMLDivElement>(null)

  const unreadCount = notifications.filter((n) => !n.isRead).length

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false)
      }
    }

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside)
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside)
    }
  }, [isOpen])

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsOpen(false)
      }
    }

    if (isOpen) {
      window.addEventListener("keydown", handleKeyDown)
    }

    return () => {
      window.removeEventListener("keydown", handleKeyDown)
    }
  }, [isOpen])

  const markAllAsRead = async () => {
    setNotifications((prev) => prev.map((item) => ({ ...item, isRead: true })))

    await apiFetch("/api/v1/notifications/mark-all-read", {
      method: "POST",

      auth: true,
    }).catch(() => undefined)
  }

  const markAsRead = async (id: string) => {
    setNotifications((prev) =>
      prev.map((item) => (item.id === id ? { ...item, isRead: true } : item)),
    )

    await apiFetch(`/api/v1/notifications/${id}/read`, {
      method: "PATCH",

      auth: true,
    }).catch(() => undefined)
  }

  return (
    <div className="relative z-50" ref={dropdownRef}>
      <button
        type="button"
        onClick={() => {
          setIsOpen(!isOpen)
          if (!isOpen) setAttempt((value) => value + 1)
        }}
        aria-expanded={isOpen}
        aria-haspopup="true"
        aria-label={`Notifikasi akademik (${unreadCount} belum dibaca)`}
        className={cn(
          "min-h-9 min-w-11 flex items-center justify-center p-2 text-muted hover:text-blue-700 hover:bg-background rounded-full transition-colors relative focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700",

          isOpen && "bg-background text-blue-700",
        )}
      >
        <Bell className="w-5 h-5" />
        {unreadCount > 0 && (
          <span className="absolute top-1.5 right-1.5 flex h-2.5 w-2.5">
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-danger border-2 border-surface" />
          </span>
        )}
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-surface border border-border rounded-xl shadow-2xl z-50 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
          {unreadCount > 0 && (
            <div className="flex items-center justify-between gap-2 border-b border-border bg-surface px-4 py-2.5">
              <span className="inline-flex min-h-6 items-center justify-center rounded-full bg-info-bg px-2.5 py-1 font-sans text-[10px] font-bold uppercase leading-none tracking-wide text-navy">
                {unreadCount} baru
              </span>
              <button
                type="button"
                onClick={markAllAsRead}
                className="min-h-9 cursor-pointer rounded-full px-3 text-xs font-semibold text-blue-700 transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
              >
                Tandai terbaca
              </button>
            </div>
          )}

          <div className="max-h-80 overflow-y-auto divide-y divide-border/60">
            {error ? (
              <div
                role="alert"
                className="p-5 text-center text-sm text-foreground"
              >
                <p className="mb-3">{error}</p>
                <button
                  type="button"
                  onClick={() => setAttempt((value) => value + 1)}
                  className="min-h-9 cursor-pointer rounded-full brand-gradient px-4 font-medium text-white hover:brightness-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
                >
                  Coba lagi
                </button>
              </div>
            ) : notifications.length === 0 ? (
              <div className="p-6 text-center text-muted text-sm">
                Tidak ada notifikasi saat ini.
              </div>
            ) : (
              notifications.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => void markAsRead(item.id)}
                  className={cn(
                    "block w-full cursor-pointer px-4 py-3 text-left transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-700",
                    !item.isRead && "bg-info-bg/50",
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p
                      className={cn(
                        "text-sm leading-snug line-clamp-2 text-foreground",
                        !item.isRead ? "font-semibold" : "font-medium",
                      )}
                    >
                      {!item.isRead && (
                        <span className="sr-only">Belum dibaca. </span>
                      )}
                      {item.title}
                    </p>
                    <span className="shrink-0 whitespace-nowrap font-mono text-[11px] text-gray-600">
                      {item.timestamp}
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-gray-600 line-clamp-2">
                    {item.message}
                  </p>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  )
}
