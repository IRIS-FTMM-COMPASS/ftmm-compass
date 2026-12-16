import { useEffect, useMemo, useRef, useState } from "react"
import { ArrowLeft, RefreshCw } from "lucide-react"
import type { Page } from "@/app/routes"
import { usePolling } from "@/features/polling/polling"
import { pollingService } from "@/features/polling/pollingService"
import { fetchCatalog } from "@/features/catalog/courseData"
import { normalizeProgramName } from "@/shared/domain/course"
import type { Course } from "@/shared/domain/models"
import { useSession } from "@/features/auth/session"
import { useDiscardGuard } from "@/shared/hooks/useDiscardGuard"
import { apiErrorMessage } from "@/shared/api/client"
import { cn } from "@/shared/utils"

const buttonClass =
  "inline-flex min-h-9 cursor-pointer items-center justify-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"

interface SurveyDraft {
  selectedCodes: string[]
  otherEnabled: boolean
  otherText: string
  retakeText: string
}

const emptyDraft: SurveyDraft = {
  selectedCodes: [],
  otherEnabled: false,
  otherText: "",
  retakeText: "",
}

function courseKey(course: Course): string {
  return course.code ?? course.id
}

function isEligibleElective(
  course: Course,
  parityTarget: "odd" | "even" | null,
  ownProgramCode: string | null,
  ownProgramName: string | null,
): boolean {
  if (course.type !== "Pilihan") return false
  if (course.is_active === false) return false
  if (parityTarget && course.parity !== parityTarget) return false

  if (
    course.course_scope === "fakultas" ||
    course.course_scope === "universitas"
  ) {
    return true
  }

  if (
    ownProgramCode &&
    course.prodiAbbr &&
    course.prodiAbbr.toUpperCase() === ownProgramCode.toUpperCase()
  ) {
    return true
  }

  if (
    ownProgramName &&
    normalizeProgramName(course.program) ===
      normalizeProgramName(ownProgramName)
  ) {
    return true
  }

  return false
}

export default function SurveiMataKuliahPilihanPage({
  onNavigate,
}: {
  onNavigate: (page: Page) => void
}) {
  const { period, isLoading, error, myVotes, submitVote, removeVote } =
    usePolling()
  const { user } = useSession()

  const [courses, setCourses] = useState<Course[]>([])
  const [catalogLoading, setCatalogLoading] = useState(true)
  const [catalogError, setCatalogError] = useState<string | null>(null)
  const [catalogReloadKey, setCatalogReloadKey] = useState(0)

  const [draft, setDraft] = useState<SurveyDraft>(emptyDraft)
  const [snapshot, setSnapshot] = useState<SurveyDraft | null>(null)
  const [textsLoaded, setTextsLoaded] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [saveSuccess, setSaveSuccess] = useState(false)

  const initializedRef = useRef(false)

  useEffect(() => {
    let active = true
    setCatalogLoading(true)
    setCatalogError(null)
    fetchCatalog()
      .then((result) => {
        if (active) setCourses(result.courses)
      })
      .catch((cause) => {
        if (active) {
          setCatalogError(
            apiErrorMessage(cause, "Katalog mata kuliah tidak tersedia."),
          )
        }
      })
      .finally(() => {
        if (active) setCatalogLoading(false)
      })
    return () => {
      active = false
    }
  }, [catalogReloadKey])

  useEffect(() => {
    let active = true
    pollingService
      .getMySurveyTexts()
      .then((texts) => {
        if (!active) return
        setDraft((prev) => ({
          ...prev,
          otherEnabled: Boolean(texts.other_course_text?.trim()),
          otherText: texts.other_course_text ?? "",
          retakeText: texts.retake_text ?? "",
        }))
        setTextsLoaded(true)
      })
      .catch(() => {
        if (active) setTextsLoaded(true)
      })
    return () => {
      active = false
    }
  }, [])

  const periodLabel = period
    ? `${period.academic_year} ${period.term === "ganjil" ? "Ganjil" : "Genap"}`
    : null

  const deadline = period?.end_date
    ? new Date(period.end_date).toLocaleDateString("id-ID", {
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    : null

  const eligibleCourses = useMemo(() => {
    const targetTerm = period?.target_semester_type ?? period?.term
    const parityTarget =
      targetTerm === "ganjil" ? "odd" : targetTerm === "genap" ? "even" : null
    const ownProgramCode = user?.student_profile?.program_code ?? null
    const ownProgramName = user?.student_profile?.study_program ?? null

    const eligible = courses.filter((course) =>
      isEligibleElective(course, parityTarget, ownProgramCode, ownProgramName),
    )

    const byKey = new Map<string, Course>()
    for (const course of eligible) {
      const key = courseKey(course)
      const existing = byKey.get(key)
      const isOwn =
        ownProgramCode &&
        course.prodiAbbr &&
        course.prodiAbbr.toUpperCase() === ownProgramCode.toUpperCase()
      const existingIsOwn =
        existing &&
        ownProgramCode &&
        existing.prodiAbbr &&
        existing.prodiAbbr.toUpperCase() === ownProgramCode.toUpperCase()
      if (!existing || (isOwn && !existingIsOwn)) {
        byKey.set(key, course)
      }
    }

    return Array.from(byKey.values()).sort(
      (a, b) => a.semester - b.semester || a.name.localeCompare(b.name),
    )
  }, [courses, period, user])

  useEffect(() => {
    if (initializedRef.current) return
    if (catalogLoading || isLoading || !textsLoaded) return
    if (!period) return

    const eligibleKeys = new Set(eligibleCourses.map(courseKey))
    const votedCodes = [...myVotes]
      .sort((a, b) => a.priority - b.priority)
      .map((vote) => vote.course_code ?? vote.course_id)
      .filter((code) => eligibleKeys.has(code))

    initializedRef.current = true
    const initialDraft: SurveyDraft = {
      selectedCodes: votedCodes,
      otherEnabled: draft.otherEnabled,
      otherText: draft.otherText,
      retakeText: draft.retakeText,
    }
    setDraft(initialDraft)
    setSnapshot(initialDraft)
    // Draft pada render ini sudah memuat teks tersimpan dari
    // getMySurveyTexts karena textsLoaded hanya menjadi true bersamanya.
  }, [catalogLoading, isLoading, textsLoaded, period, eligibleCourses, myVotes])

  const dirty =
    snapshot !== null &&
    (draft.selectedCodes.join(",") !== snapshot.selectedCodes.join(",") ||
      draft.otherEnabled !== snapshot.otherEnabled ||
      draft.otherText !== snapshot.otherText ||
      draft.retakeText !== snapshot.retakeText)

  const { requestDispose, discardDialog } = useDiscardGuard({
    dirty,
    onClose: () => onNavigate("dashboard"),
  })

  const maxSelectable = period ? Math.min(period.max_votes_per_student, 3) : 3

  const toggleCourse = (course: Course, checked: boolean) => {
    const key = courseKey(course)
    setSaveSuccess(false)
    setDraft((prev) => {
      if (checked) {
        if (prev.selectedCodes.includes(key)) return prev
        if (prev.selectedCodes.length >= maxSelectable) return prev
        return { ...prev, selectedCodes: [...prev.selectedCodes, key] }
      }
      return {
        ...prev,
        selectedCodes: prev.selectedCodes.filter((code) => code !== key),
      }
    })
  }

  const handleSave = async () => {
    setSaveError(null)
    setSaveSuccess(false)

    const otherText = draft.otherText.trim()
    if (draft.otherEnabled && !otherText) {
      setSaveError("Isi teks Other atau kosongkan centang Other.")
      return
    }
    if (draft.selectedCodes.length === 0 && !otherText) {
      setSaveError("Pilih minimal satu mata kuliah pilihan atau isi Other.")
      return
    }

    setSaving(true)
    try {
      const current = await pollingService.getMyVotes()
      for (const vote of current) {
        await removeVote(vote.course_id)
      }
      for (let index = 0; index < draft.selectedCodes.length; index += 1) {
        await submitVote(draft.selectedCodes[index], (index + 1) as 1 | 2 | 3)
      }
      await pollingService.saveMySurveyTexts({
        other_course_text: draft.otherEnabled ? otherText : null,
        retake_text: draft.retakeText.trim() || null,
      })

      setSnapshot({
        selectedCodes: [...draft.selectedCodes],
        otherEnabled: draft.otherEnabled,
        otherText: draft.otherEnabled ? otherText : "",
        retakeText: draft.retakeText.trim(),
      })
      setDraft((prev) => ({
        ...prev,
        otherText: prev.otherEnabled ? otherText : prev.otherText,
        retakeText: prev.retakeText.trim(),
      }))
      setSaveSuccess(true)
    } catch (cause) {
      setSaveError(
        apiErrorMessage(cause, "Jawaban survei gagal disimpan. Coba lagi."),
      )
    } finally {
      setSaving(false)
    }
  }

  const termWord = period?.term === "ganjil" ? "GASAL" : "GENAP"

  return (
    <div className="animate-in fade-in duration-500">
      <section className="flex w-full flex-col gap-6">
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="font-heading text-2xl font-bold brand-gradient bg-clip-text text-transparent">
              Survei Mata Kuliah Pilihan
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-muted">
              Pilih mata kuliah pilihan yang menjadi prioritas Anda untuk
              periode mendatang.
            </p>
          </div>
          <button
            type="button"
            onClick={() => requestDispose(() => onNavigate("dashboard"))}
            className={`${buttonClass} border border-border bg-surface text-navy hover:bg-accent`}
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Kembali ke
            Dashboard
          </button>
        </header>

        <section
          aria-label="Periode dan deadline pengisian"
          className="rounded-xl border border-border bg-surface p-4"
        >
          {isLoading ? (
            <p role="status" className="text-sm text-muted">
              Memuat periode polling...
            </p>
          ) : error ? (
            <p role="alert" className="text-sm text-orange">
              {error}
            </p>
          ) : !period || !periodLabel ? (
            <p className="text-sm text-muted">
              Belum ada periode polling aktif. Hubungi admin untuk menyiapkan
              periode.
            </p>
          ) : (
            <p className="text-sm text-navy">
              Silahkan mengisi survei mata kuliah pilihan untuk periode akademik{" "}
              <strong>{periodLabel}</strong> dengan deadline pengisian paling
              lambat <strong>{deadline ?? "belum ditetapkan"}</strong>.
            </p>
          )}
        </section>

        {period && (
          <>
            <section
              aria-labelledby="survei-pilihan-title"
              className="rounded-xl border border-border bg-surface p-5"
            >
              <h2
                id="survei-pilihan-title"
                className="text-sm leading-relaxed text-foreground"
              >
                Berikut adalah daftar <strong>Mata Kuliah (MK) Pilihan</strong>{" "}
                yang berpeluang untuk dibuka di{" "}
                <strong>
                  SEMESTER {termWord} {period.academic_year}
                </strong>
                <span className="text-danger" aria-hidden="true">
                  {" "}
                  *
                </span>
                <span className="mt-1 block font-normal text-muted">
                  Pilih hingga {maxSelectable} Mata Kuliah (MK) Pilihan yang
                  paling Anda inginkan untuk diambil.
                </span>
              </h2>

              {catalogLoading ? (
                <p role="status" className="mt-4 text-sm text-muted">
                  Memuat daftar mata kuliah pilihan...
                </p>
              ) : catalogError ? (
                <div
                  role="alert"
                  className="mt-4 flex flex-wrap items-center gap-3"
                >
                  <span className="text-sm text-orange">{catalogError}</span>
                  <button
                    type="button"
                    onClick={() => setCatalogReloadKey((key) => key + 1)}
                    className={`${buttonClass} border border-border bg-surface text-navy hover:bg-accent`}
                  >
                    <RefreshCw className="h-4 w-4" aria-hidden="true" /> Coba
                    lagi
                  </button>
                </div>
              ) : eligibleCourses.length === 0 ? (
                <p className="mt-4 text-sm text-muted">
                  Belum ada mata kuliah pilihan yang tersedia untuk periode ini.
                </p>
              ) : (
                <>
                  <p className="mt-4 text-xs text-muted" role="status">
                    {draft.selectedCodes.length} dari {maxSelectable} dipilih
                  </p>
                  <div className="mt-2 flex flex-col">
                    {eligibleCourses.map((course) => {
                      const key = courseKey(course)
                      const checked = draft.selectedCodes.includes(key)
                      const disabled =
                        !checked && draft.selectedCodes.length >= maxSelectable
                      return (
                        <label
                          key={`${key}-${course.id}`}
                          className={cn(
                            "flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-foreground transition-colors hover:bg-accent",
                            disabled &&
                              "cursor-not-allowed opacity-50 hover:bg-transparent",
                          )}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            disabled={disabled}
                            onChange={(event) =>
                              toggleCourse(course, event.target.checked)
                            }
                            className="h-4 w-4 shrink-0 cursor-pointer accent-blue-700 disabled:cursor-not-allowed"
                          />
                          <span>
                            {course.name} ({course.credits} sks)
                          </span>
                        </label>
                      )
                    })}
                    <div className="flex flex-wrap items-center gap-3 px-3 py-2.5">
                      <label className="flex cursor-pointer items-center gap-3 text-sm text-foreground">
                        <input
                          type="checkbox"
                          checked={draft.otherEnabled}
                          onChange={(event) => {
                            setSaveSuccess(false)
                            setDraft((prev) => ({
                              ...prev,
                              otherEnabled: event.target.checked,
                            }))
                          }}
                          className="h-4 w-4 shrink-0 cursor-pointer accent-blue-700"
                        />
                        Other:
                      </label>
                      <input
                        type="text"
                        value={draft.otherText}
                        disabled={!draft.otherEnabled}
                        onChange={(event) => {
                          setSaveSuccess(false)
                          setDraft((prev) => ({
                            ...prev,
                            otherText: event.target.value,
                          }))
                        }}
                        placeholder="Tuliskan mata kuliah lain"
                        maxLength={500}
                        className="min-h-11 min-w-52 flex-1 rounded-xl border border-input bg-surface px-4 text-sm text-foreground placeholder:text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-60"
                      />
                    </div>
                  </div>
                </>
              )}
            </section>

            <section
              aria-labelledby="survei-ulang-title"
              className="rounded-xl border border-border bg-surface p-5"
            >
              <h2
                id="survei-ulang-title"
                className="text-sm leading-relaxed text-foreground"
              >
                Adakah <strong>Mata Kuliah (MK) Wajib / Pilihan</strong> yang
                ingin Anda <strong>ulang</strong> pada{" "}
                <strong>
                  SEMESTER {termWord} {period.academic_year}
                </strong>
                ? Jika ya, tuliskan nama MK dan alasannya.
              </h2>
              <p className="mt-3 text-sm text-muted">
                Contoh: MK Metode Statistika karena dapat nilai E sehingga wajib
                mengulang.
              </p>
              <label className="mt-4 block">
                <span className="text-sm font-medium text-foreground">
                  Nama MK yang ingin diulang beserta alasannya
                </span>
                <textarea
                  value={draft.retakeText}
                  onChange={(event) => {
                    setSaveSuccess(false)
                    setDraft((prev) => ({
                      ...prev,
                      retakeText: event.target.value,
                    }))
                  }}
                  placeholder="Tuliskan jawaban Anda di sini"
                  maxLength={2000}
                  rows={3}
                  className="mt-2 min-h-11 w-full rounded-xl border border-input bg-surface px-4 py-3 text-sm text-foreground placeholder:text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
              </label>
            </section>

            <div className="flex flex-wrap items-center justify-end gap-3">
              {saveError && (
                <p role="alert" className="text-sm text-danger">
                  {saveError}
                </p>
              )}
              {saveSuccess && !dirty && (
                <p role="status" className="text-sm text-success">
                  Jawaban survei berhasil disimpan.
                </p>
              )}
              <button
                type="button"
                onClick={handleSave}
                disabled={saving || catalogLoading}
                className={`${buttonClass} brand-gradient px-6 text-white hover:brightness-105`}
              >
                {saving ? "Menyimpan..." : "Simpan"}
              </button>
            </div>
          </>
        )}
      </section>

      {discardDialog}
    </div>
  )
}
