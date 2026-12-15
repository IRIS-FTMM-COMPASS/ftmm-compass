import { useCallback, useEffect, useRef, useState, type ReactNode } from "react"
import ConfirmDialog from "@/shared/ui/ConfirmDialog"

export interface DiscardGuardOptions {
  dirty: boolean
  onClose: () => void
}

export interface DiscardGuard {
  requestClose: () => void
  requestDispose: (dispose: () => void) => void
  discardDialog: ReactNode
}

/**
 * Menjaga penutupan panel yang masih menyimpan perubahan belum tersimpan.
 * Saat tidak ada perubahan, onClose langsung dipanggil tanpa dialog.
 */
export function useDiscardGuard({
  dirty,
  onClose,
}: DiscardGuardOptions): DiscardGuard {
  const [confirmOpen, setConfirmOpen] = useState(false)

  const pendingDisposeRef = useRef<(() => void) | null>(null)

  useEffect(() => {
    if (!dirty) setConfirmOpen(false)
  }, [dirty])

  const requestDispose = useCallback(
    (dispose: () => void) => {
      if (!dirty) {
        dispose()
        return
      }
      pendingDisposeRef.current = dispose
      setConfirmOpen(true)
    },
    [dirty],
  )

  const requestClose = useCallback(() => {
    requestDispose(onClose)
  }, [requestDispose, onClose])

  const discardDialog =
    dirty && confirmOpen ? (
      <ConfirmDialog
        title="Buang perubahan?"
        body={
          <p className="text-sm text-muted">
            Perubahan yang belum disimpan akan hilang.
          </p>
        }
        confirmLabel="Buang"
        cancelLabel="Lanjut mengedit"
        tone="danger"
        onConfirm={() => {
          const dispose = pendingDisposeRef.current
          pendingDisposeRef.current = null
          setConfirmOpen(false)
          ;(dispose ?? onClose)()
        }}
        onCancel={() => {
          pendingDisposeRef.current = null
          setConfirmOpen(false)
        }}
      />
    ) : null

  return { requestClose, requestDispose, discardDialog }
}
