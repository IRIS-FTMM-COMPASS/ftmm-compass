import { useEffect, useRef, useState, type FormEvent } from "react"
import ConfirmDialog from "@/shared/ui/ConfirmDialog"
import ModalShell from "@/shared/ui/course/ModalShell"
import { DRAFT_NAME_MAX_LENGTH } from "@/shared/domain/plan"

interface DraftNameDialogProps {
  mode: "create" | "rename"
  initialName: string
  onConfirm: (name: string) => void | Promise<void>
  onClose: () => void
}

export default function DraftNameDialog({
  mode,
  initialName,
  onConfirm,
  onClose,
}: DraftNameDialogProps) {
  const [name, setName] = useState(initialName)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [confirmDiscard, setConfirmDiscard] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const submittingRef = useRef(false)

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      inputRef.current?.focus()
      inputRef.current?.select()
    })
    return () => window.cancelAnimationFrame(frame)
  }, [])

  const trimmed = name.trim()
  const isRename = mode === "rename"
  const unchanged = isRename && trimmed === initialName.trim()
  const canConfirm = trimmed.length > 0 && !unchanged && !isSubmitting
  const title = isRename ? "Ganti Nama Skenario" : "Tambah Skenario Baru"
  const confirmLabel = isRename ? "Simpan Nama" : "Tambah Skenario"

  const requestClose = () => {
    if (submittingRef.current) return
    if (isRename && name !== initialName) {
      setConfirmDiscard(true)
      return
    }
    onClose()
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!canConfirm || submittingRef.current) return
    submittingRef.current = true
    setIsSubmitting(true)
    try {
      await onConfirm(trimmed)
      onClose()
    } finally {
      submittingRef.current = false
      setIsSubmitting(false)
    }
  }

  if (confirmDiscard) {
    return (
      <ConfirmDialog
        labelledBy="discard-draft-name-title"
        title="Buang perubahan?"
        body={
          <p className="text-sm leading-relaxed text-muted">
            Perubahan nama skenario yang belum disimpan akan hilang.
          </p>
        }
        confirmLabel="Buang perubahan"
        cancelLabel="Lanjut mengedit"
        tone="danger"
        onConfirm={() => {
          setConfirmDiscard(false)
          onClose()
        }}
        onCancel={() => setConfirmDiscard(false)}
      />
    )
  }

  return (
    <ModalShell
      onClose={requestClose}
      labelledBy="draft-name-dialog-title"
      overlayClassName="bg-black/60 backdrop-blur-xs animate-in fade-in duration-200"
      panelClassName="w-full max-w-md rounded-xl border border-border bg-surface p-6 space-y-4 shadow-2xl animate-in zoom-in-95 duration-200"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1 text-center">
          <h2
            id="draft-name-dialog-title"
            className="font-heading text-lg font-bold brand-gradient bg-clip-text text-transparent"
          >
            {title}
          </h2>
          <p className="text-sm text-muted">
            {isRename
              ? "Perbarui nama skenario agar mudah dikenali."
              : "Masukkan nama untuk skenario baru Anda."}
          </p>
        </div>
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="draft-name-input"
              className="text-xs font-semibold text-foreground"
            >
              Nama skenario
            </label>
            <span
              className="font-mono text-[11px] tabular-nums text-muted"
              aria-live="polite"
            >
              {name.length}/{DRAFT_NAME_MAX_LENGTH}
            </span>
          </div>
          <input
            ref={inputRef}
            id="draft-name-input"
            type="text"
            autoComplete="off"
            value={name}
            maxLength={DRAFT_NAME_MAX_LENGTH}
            disabled={isSubmitting}
            onChange={(event) =>
              setName(event.target.value.slice(0, DRAFT_NAME_MAX_LENGTH))
            }
            aria-describedby="draft-name-hint"
            className="min-h-11 w-full rounded-xl border border-border bg-background px-3 text-sm text-foreground placeholder:text-muted focus:border-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 disabled:opacity-70"
          />
          <p id="draft-name-hint" className="text-xs text-muted">
            Maksimal {DRAFT_NAME_MAX_LENGTH} karakter.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-3 pt-2">
          <button
            type="button"
            onClick={requestClose}
            disabled={isSubmitting}
            className="min-h-9 w-full cursor-pointer rounded-full border border-secondary bg-secondary px-4 text-sm font-medium text-secondary-foreground transition hover:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy focus-visible:ring-offset-2 disabled:opacity-60"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={!canConfirm}
            aria-busy={isSubmitting}
            className="min-h-9 w-full cursor-pointer rounded-full brand-gradient px-4 text-sm font-medium text-white transition hover:brightness-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isSubmitting ? "Menyimpan..." : confirmLabel}
          </button>
        </div>
      </form>
    </ModalShell>
  )
}
