import { useCallback, useEffect, useRef, useState } from "react"

export interface ToastMessage {
  id: number
  message: string
}

export function useToast() {
  const [toast, setToast] = useState<ToastMessage | null>(null)
  const idRef = useRef(0)

  const showToast = useCallback((message: string) => {
    idRef.current += 1
    setToast({ id: idRef.current, message })
  }, [])

  const dismissToast = useCallback(() => setToast(null), [])

  return { toast, showToast, dismissToast }
}

interface ToastProps {
  toast: ToastMessage | null
  onDismiss: () => void
  duration?: number
}

export default function Toast({
  toast,
  onDismiss,
  duration = 3200,
}: ToastProps) {
  const onDismissRef = useRef(onDismiss)
  onDismissRef.current = onDismiss

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => onDismissRef.current(), duration)
    return () => window.clearTimeout(timer)
  }, [toast, duration])

  if (!toast) return null

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-6 z-[60] flex justify-center px-4 print:hidden">
      <div
        role="status"
        aria-live="polite"
        className="animate-in fade-in slide-in-from-bottom-2 rounded-full border border-border bg-surface px-5 py-3 text-sm font-medium text-foreground shadow-lg duration-200"
      >
        {toast.message}
      </div>
    </div>
  )
}
