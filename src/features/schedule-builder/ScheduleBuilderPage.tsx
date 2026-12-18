import { useCallback, useEffect, useMemo, useState } from "react"
import { AlertTriangle, Download } from "lucide-react"
import { useSession } from "@/features/auth/session"
import { cn } from "@/shared/utils"
import { fetchCurriculumCatalog } from "@/features/catalog/courseData"
import {
  classSectionService,
  mapClassSection,
} from "@/features/degree-planner/services/classSectionService"
import PlannerHeader from "@/features/degree-planner/components/PlannerHeader"
import { usePolling } from "@/features/polling/polling"
import { useAcademicPeriod } from "@/shared/academic-period/academic"
import { ApiError, apiErrorMessage } from "@/shared/api/client"
import type { ClassSection, Course } from "@/shared/domain/models"
import { formatTime, TIMETABLE_DAYS } from "@/shared/domain/models"
import {
  courseReligion,
  isCourseOpenThisSemester,
} from "@/shared/domain/course"
import ConfirmDialog from "@/shared/ui/ConfirmDialog"
import StatusLabel from "@/shared/ui/StatusLabel"
import Toast, { useToast } from "@/shared/ui/Toast"
import TimetableGrid from "@/shared/timetable/TimetableGrid"
import { DRAFT_NAME_MAX_LENGTH } from "@/shared/domain/plan"
import { exportSchedulePdf } from "@/features/schedule-builder/utils/exportSchedulePdf"
import { timetableService } from "@/features/degree-planner/services/timetableService"
import { TIMETABLE_UPDATED_EVENT } from "@/features/scheduling/events"
import {
  activeCartParity,
  buildActiveTimetableSelections,
  buildBuilderSchedule,
  cartItemFromCourse,
  conflictingCodes,
  createBuilderDraft,
  loadBuilderWorkspace,
  resolveSectionId,
  saveBuilderWorkspace,
  type BuilderCartItem,
  type BuilderWorkspace,
} from "./builder"
import { availabilityTermOf, parityOfSemester } from "@/shared/domain/academics"
import CartItemCard from "./components/CartItemCard"
import CataloguePanel from "./components/CataloguePanel"

const EMPTY_SECTIONS: Record<string, ClassSection[]> = {}

interface ScheduleBuilderPageProps {
  onOpenCourse?: (course: Course) => void
}

export default function ScheduleBuilderPage({
  onOpenCourse,
}: ScheduleBuilderPageProps) {
  const { user } = useSession()
  const userId = user?.user_id ?? "anon"
  const { period: pollingPeriod, demand, loadDemand } = usePolling()
  const { period: academicPeriod } = useAcademicPeriod()
  const effectiveTerm = availabilityTermOf(academicPeriod)

  const [workspace, setWorkspace] = useState<BuilderWorkspace>(() =>
    loadBuilderWorkspace(userId),
  )
  const [pendingDeleteDraftId, setPendingDeleteDraftId] = useState<
    string | null
  >(null)
  const [pendingResetDraft, setPendingResetDraft] = useState(false)

  const [isExportingSchedule, setIsExportingSchedule] = useState(false)
  const [isSettingActiveSchedule, setIsSettingActiveSchedule] = useState(false)

  const { toast, showToast, dismissToast } = useToast()

  const { drafts, activeDraftId, activatedDraftId } = workspace
  const activeDraft =
    drafts.find((draft) => draft.id === activeDraftId) ?? drafts[0]
  const cart = activeDraft?.items ?? []
  const isViewingActivated = Boolean(
    activeDraft && activatedDraftId === activeDraft.id,
  )
  const hasOtherActivated = Boolean(
    activatedDraftId && activeDraft && activatedDraftId !== activeDraft.id,
  )
  const lastSaved = activeDraft?.updatedAt
    ? new Date(activeDraft.updatedAt)
    : null

  const commitWorkspace = useCallback(
    (updater: (prev: BuilderWorkspace) => BuilderWorkspace) => {
      setWorkspace((prev) => {
        const next = updater(prev)
        saveBuilderWorkspace(userId, next)
        return next
      })
    },
    [userId],
  )

  const updateCart = useCallback(
    (
      updater:
        | BuilderCartItem[]
        | ((prev: BuilderCartItem[]) => BuilderCartItem[]),
    ) => {
      commitWorkspace((prev) => {
        let changed = false
        const drafts = prev.drafts.map((draft) => {
          if (draft.id !== prev.activeDraftId) return draft
          const nextItems =
            typeof updater === "function" ? updater(draft.items) : updater
          if (nextItems === draft.items) return draft
          changed = true
          return {
            ...draft,
            items: nextItems,
            updatedAt: new Date().toISOString(),
          }
        })
        return changed ? { ...prev, drafts } : prev
      })
    },
    [commitWorkspace],
  )

  const [sectionsByCode, setSectionsByCode] =
    useState<Record<string, ClassSection[]>>(EMPTY_SECTIONS)
  const [sectionsLoading, setSectionsLoading] = useState(false)
  const [sectionsError, setSectionsError] = useState<string | null>(null)
  const [courses, setCourses] = useState<Course[]>([])
  const [catalogLoading, setCatalogLoading] = useState(true)
  const [catalogError, setCatalogError] = useState<string | null>(null)
  const [catalogRetry, setCatalogRetry] = useState(0)

  useEffect(() => {
    if (!demand.all) void loadDemand("all")
  }, [demand.all, loadDemand])

  const demandStats = useMemo(() => {
    const stats: Record<string, number> = {}
    for (const item of demand.all?.items ?? []) {
      if (item.course_code) stats[item.course_code] = item.total_votes
    }
    return stats
  }, [demand])

  const courseByCode = useMemo(
    () =>
      new Map(
        courses.map((course) => [course.code || course.id, course] as const),
      ),
    [courses],
  )

  useEffect(() => {
    if (courseByCode.size === 0) return
    updateCart((prev) => {
      let changed = false
      const next = prev.map((item) => {
        const course = courseByCode.get(item.code)
        if (
          !course ||
          (course.type === item.type &&
            course.semester_fixed === item.semester_fixed)
        ) {
          return item
        }
        changed = true
        return {
          ...item,
          type: course.type,
          semester_fixed: course.semester_fixed,
        }
      })
      return changed ? next : prev
    })
  }, [courseByCode, updateCart])

  const openCodes = useMemo(
    () =>
      new Set(
        courses
          .filter((course) =>
            isCourseOpenThisSemester(
              course,
              effectiveTerm,
              demandStats[course.code || course.id] ?? 0,
              pollingPeriod?.min_quorum ?? 0,
            ),
          )
          .map((course) => course.code || course.id),
      ),
    [courses, effectiveTerm, pollingPeriod, demandStats],
  )

  useEffect(() => {
    const controller = new AbortController()
    setCatalogLoading(true)
    setCatalogError(null)
    fetchCurriculumCatalog()
      .then((result) => {
        if (controller.signal.aborted) return
        setCourses(result.courses)
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return
        setCatalogError(
          error instanceof Error
            ? error.message
            : "Katalog mata kuliah tidak dapat dimuat.",
        )
      })
      .finally(() => {
        if (!controller.signal.aborted) setCatalogLoading(false)
      })
    return () => controller.abort()
  }, [catalogRetry])

  const codesKey = useMemo(
    () => [...new Set(cart.map((item) => item.code))].sort().join("|"),
    [cart],
  )

  useEffect(() => {
    const codes = codesKey ? codesKey.split("|") : []
    if (codes.length === 0) {
      setSectionsByCode(EMPTY_SECTIONS)
      return
    }

    const controller = new AbortController()
    setSectionsLoading(true)
    setSectionsError(null)

    Promise.all(
      codes.map(async (code) => {
        try {
          const dtos = await classSectionService.list(code, controller.signal)
          return [code, dtos.map(mapClassSection)] as const
        } catch (error) {
          if (controller.signal.aborted) throw error
          if (error instanceof ApiError && error.status === 404) {
            return [code, [] as ClassSection[]] as const
          }
          setSectionsError("Sebagian jadwal kelas tidak dapat dimuat.")
          return [code, [] as ClassSection[]] as const
        }
      }),
    )
      .then((entries) => {
        if (!controller.signal.aborted) {
          setSectionsByCode(Object.fromEntries(entries))
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setSectionsLoading(false)
      })

    return () => controller.abort()
  }, [codesKey])

  useEffect(() => {
    updateCart((prev) =>
      prev.map((item) => {
        const sections = sectionsByCode[item.code]
        if (!sections) return item
        const resolved = resolveSectionId(item, sections)
        return resolved === item.sectionId
          ? item
          : { ...item, sectionId: resolved }
      }),
    )
  }, [sectionsByCode, updateCart])

  const totalSks = useMemo(
    () => cart.reduce((sum, item) => sum + item.credits, 0),
    [cart],
  )

  const { schedule, conflicts } = useMemo(
    () => buildBuilderSchedule(cart, sectionsByCode),
    [cart, sectionsByCode],
  )

  const conflictedCodes = useMemo(
    () => conflictingCodes(conflicts),
    [conflicts],
  )

  const { selections: activeSelections, unresolvedCodes } = useMemo(
    () => buildActiveTimetableSelections(cart, sectionsByCode),
    [cart, sectionsByCode],
  )

  const activeScheduleBlockedReason =
    sectionsLoading && unresolvedCodes.length > 0
      ? "Memuat jadwal kelas."
      : activeSelections.length === 0
        ? "Pilih minimal satu mata kuliah yang memiliki kelas."
        : unresolvedCodes.length > 0
          ? `Pilih kelas untuk ${unresolvedCodes.join(", ")}.`
          : conflicts.length > 0
            ? "Selesaikan bentrok jadwal terlebih dahulu."
            : null
  const activeButtonBlockedReason = isViewingActivated
    ? null
    : hasOtherActivated
      ? "Nonaktifkan skenario yang sedang aktif terlebih dahulu."
      : activeScheduleBlockedReason

  const inCartCodes = useMemo(
    () => new Set(cart.map((item) => item.code)),
    [cart],
  )

  const activeParity = useMemo(() => activeCartParity(cart), [cart])

  const activeReligion = useMemo(() => {
    for (const item of cart) {
      const religion = courseReligion(item)
      if (religion && religion !== "Umum") return religion
    }
    return null
  }, [cart])

  const handleAdd = (course: Course) => {
    const code = course.code || course.id
    updateCart((prev) => {
      if (prev.some((item) => item.code === code)) return prev
      const selectedReligion = prev
        .map((item) => courseReligion(item))
        .find((religion) => religion && religion !== "Umum")
      const religion = courseReligion(course)
      if (
        selectedReligion &&
        religion &&
        religion !== "Umum" &&
        religion !== selectedReligion
      ) {
        return prev
      }
      const next = cartItemFromCourse(course, prev.length % 6)
      const active = activeCartParity(prev)
      const canEnable =
        course.semester_fixed === false ||
        active === null ||
        active === parityOfSemester(course.semester)
      return [...prev, { ...next, enabled: canEnable }]
    })
  }

  const handleRemove = (courseId: string) => {
    updateCart((prev) => prev.filter((item) => item.courseId !== courseId))
  }

  const handleToggle = (courseId: string, enabled: boolean) => {
    updateCart((prev) => {
      const target = prev.find((item) => item.courseId === courseId)
      if (!target) return prev
      const targetParity =
        target.semester_fixed === false
          ? null
          : parityOfSemester(target.semester)
      if (
        enabled &&
        targetParity &&
        prev.some(
          (item) =>
            item.courseId !== courseId &&
            item.enabled &&
            item.semester_fixed !== false &&
            parityOfSemester(item.semester) !== targetParity,
        )
      ) {
        return prev
      }
      return prev.map((item) =>
        item.courseId === courseId ? { ...item, enabled } : item,
      )
    })
  }

  const handleSectionChange = (courseId: string, sectionId: string) => {
    updateCart((prev) =>
      prev.map((item) =>
        item.courseId === courseId ? { ...item, sectionId } : item,
      ),
    )
  }

  const handleSwitchDraft = (draftId: string) => {
    commitWorkspace((prev) => ({ ...prev, activeDraftId: draftId }))
  }

  const handleCreateDraft = (name: string) => {
    const draft = createBuilderDraft(
      name.trim().slice(0, DRAFT_NAME_MAX_LENGTH),
    )
    commitWorkspace((prev) => ({
      ...prev,
      activeDraftId: draft.id,
      drafts: [...prev.drafts, draft],
    }))
    showToast("Skenario baru berhasil ditambahkan.")
  }

  const handleRenameDraft = (name: string) => {
    const trimmed = name.trim().slice(0, DRAFT_NAME_MAX_LENGTH)
    if (!trimmed) return
    commitWorkspace((prev) => ({
      ...prev,
      drafts: prev.drafts.map((draft) =>
        draft.id === prev.activeDraftId
          ? { ...draft, name: trimmed, updatedAt: new Date().toISOString() }
          : draft,
      ),
    }))
    showToast("Nama skenario berhasil diubah.")
  }

  const handleDuplicateDraft = () => {
    commitWorkspace((prev) => {
      const source = prev.drafts.find(
        (draft) => draft.id === prev.activeDraftId,
      )
      if (!source) return prev
      const copy = createBuilderDraft(
        `${source.name} (Salinan)`.slice(0, DRAFT_NAME_MAX_LENGTH),
        source.items.map((item) => ({ ...item })),
      )
      return {
        ...prev,
        activeDraftId: copy.id,
        drafts: [...prev.drafts, copy],
      }
    })
    showToast("Skenario berhasil disalin.")
  }

  const handleConfirmDelete = () => {
    const draftId = pendingDeleteDraftId
    if (!draftId) return
    if (draftId === workspace.activatedDraftId) {
      setPendingDeleteDraftId(null)
      showToast(
        "Nonaktifkan jadwal aktif terlebih dahulu sebelum menghapus skenario ini.",
      )
      return
    }
    commitWorkspace((prev) => {
      if (prev.drafts.length <= 1) return prev
      const remaining = prev.drafts.filter((draft) => draft.id !== draftId)
      const newest = remaining[remaining.length - 1]
      return {
        ...prev,
        activeDraftId:
          prev.activeDraftId === draftId ? newest.id : prev.activeDraftId,
        activatedDraftId:
          prev.activatedDraftId === draftId ? null : prev.activatedDraftId,
        drafts: remaining,
      }
    })
    setPendingDeleteDraftId(null)
    showToast("Skenario berhasil dihapus.")
  }

  const handleConfirmReset = () => {
    if (activeDraft && activeDraft.id === workspace.activatedDraftId) {
      setPendingResetDraft(false)
      showToast(
        "Nonaktifkan jadwal aktif terlebih dahulu sebelum mereset skenario ini.",
      )
      return
    }
    updateCart([])
    setPendingResetDraft(false)
    showToast("Skenario berhasil direset.")
  }

  const handleToggleActiveSchedule = async () => {
    if (isSettingActiveSchedule || !activeDraft) return
    if (isViewingActivated) {
      setIsSettingActiveSchedule(true)
      try {
        await timetableService.replace([])
        commitWorkspace((prev) => ({ ...prev, activatedDraftId: null }))
        window.dispatchEvent(new Event(TIMETABLE_UPDATED_EVENT))
        showToast("Jadwal aktif berhasil dinonaktifkan.")
      } catch (error) {
        showToast(
          apiErrorMessage(
            error,
            "Gagal menonaktifkan jadwal aktif. Coba lagi.",
          ),
        )
      } finally {
        setIsSettingActiveSchedule(false)
      }
      return
    }
    if (activeButtonBlockedReason) return
    setIsSettingActiveSchedule(true)
    try {
      await timetableService.replace(activeSelections)
      commitWorkspace((prev) => ({
        ...prev,
        activatedDraftId: activeDraft.id,
      }))
      window.dispatchEvent(new Event(TIMETABLE_UPDATED_EVENT))
      showToast("Jadwal aktif berhasil diaktifkan.")
    } catch (error) {
      showToast(apiErrorMessage(error, "Gagal mengaktifkan jadwal. Coba lagi."))
    } finally {
      setIsSettingActiveSchedule(false)
    }
  }

  const handleDownloadSchedule = async () => {
    if (isExportingSchedule) return
    setIsExportingSchedule(true)
    try {
      await exportSchedulePdf({
        draftName: activeDraft?.name || "Jadwal Semester 1",
        schedule,
        cart: cart.map((item) => ({
          code: item.code,
          colorIndex: item.colorIndex,
          credits: item.credits,
        })),
      })
    } catch {
      showToast("Gagal mengunduh jadwal. Coba lagi.")
    } finally {
      setIsExportingSchedule(false)
    }
  }

  const handleOpenCourseByCode = (code: string) => {
    const course = courseByCode.get(code)
    if (course) onOpenCourse?.(course)
  }

  return (
    <div className="space-y-4">
      <PlannerHeader
        title="Skenario Rencana Jadwal Kuliah"
        storage="perangkat"
        draftNamePrefix="Jadwal Semester"
        dragging={null}
        drafts={drafts}
        activeDraftId={activeDraftId}
        onSwitchDraft={handleSwitchDraft}
        onCreateDraft={handleCreateDraft}
        onRenameDraft={handleRenameDraft}
        onDuplicateDraft={handleDuplicateDraft}
        onDeleteDraft={setPendingDeleteDraftId}
        onResetDraft={() => setPendingResetDraft(true)}
        isSaving={false}
        lastSaved={lastSaved}
        saveError={null}
      />

      <div className="mx-auto w-full max-w-[1600px] space-y-4">
        {sectionsError && (
          <p
            role="alert"
            className="rounded-xl border border-orange/30 bg-orange/10 px-4 py-3 text-sm text-foreground"
          >
            {sectionsError}
          </p>
        )}

        {conflicts.length > 0 && (
          <div
            role="alert"
            className="space-y-1.5 rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger"
          >
            <p className="flex items-center gap-2 font-semibold">
              <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
              Terdeteksi {conflicts.length} bentrok — ganti kelas pada item
              terkait untuk memperbaikinya:
            </p>
            <ul className="list-inside list-disc space-y-0.5 text-[13px]">
              {conflicts.map((conflict, index) => (
                <li key={`${conflict.codeA}-${conflict.codeB}-${index}`}>
                  {conflict.codeA} ({conflict.sectionA}) bentrok dengan{" "}
                  {conflict.codeB} ({conflict.sectionB}) • {conflict.day}{" "}
                  {formatTime(conflict.start)}–{formatTime(conflict.end)}
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="grid items-start gap-4 xl:grid-cols-[224px_minmax(0,1fr)_256px] lg:grid-cols-[224px_minmax(0,1fr)]">
          <section
            aria-labelledby="sb-cart-title"
            className="rounded-2xl border border-border bg-surface p-4 print:hidden"
          >
            <div className="mb-3 flex items-center justify-between gap-2">
              <h3
                id="sb-cart-title"
                className="flex items-center gap-2 font-heading text-base font-bold brand-gradient bg-clip-text text-transparent"
              >
                MK Dipilih
              </h3>
              <StatusLabel variant="neutral">{totalSks} SKS</StatusLabel>
            </div>

            {cart.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border px-4 py-8 text-center">
                <p className="text-sm font-medium text-foreground">
                  Belum ada mata kuliah yang dipilih
                </p>
                <p className="mt-1 text-xs leading-relaxed text-muted">
                  Tambahkan mata kuliah dari katalog, lalu pilih kelas yang
                  diinginkan pada setiap item.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {cart.map((item) => {
                  const itemParity =
                    item.semester_fixed === false
                      ? null
                      : parityOfSemester(item.semester)
                  const parityWarning =
                    itemParity && activeParity && activeParity !== itemParity
                      ? "Mata kuliah ini tidak dibuka bersamaan dengan mata kuliah yang sudah dipilih."
                      : null
                  return (
                    <CartItemCard
                      key={item.courseId}
                      item={item}
                      sections={sectionsByCode[item.code]}
                      loading={
                        sectionsLoading &&
                        sectionsByCode[item.code] === undefined
                      }
                      conflict={conflictedCodes.has(item.code)}
                      isOpen={openCodes.has(item.code)}
                      parityWarning={parityWarning}
                      onOpenCourse={
                        courseByCode.has(item.code)
                          ? () => handleOpenCourseByCode(item.code)
                          : undefined
                      }
                      onToggleEnabled={(enabled) =>
                        handleToggle(item.courseId, enabled)
                      }
                      onRemove={() => handleRemove(item.courseId)}
                      onSectionChange={(sectionId) =>
                        handleSectionChange(item.courseId, sectionId)
                      }
                    />
                  )
                })}
              </div>
            )}
          </section>

          <section
            aria-labelledby="sb-grid-title"
            className="min-w-0 rounded-2xl border border-border bg-surface p-4"
          >
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h3
                id="sb-grid-title"
                className="font-heading text-base font-bold brand-gradient bg-clip-text text-transparent"
              >
                Pratinjau Jadwal Mingguan
              </h3>
              <div className="flex flex-wrap items-center justify-end gap-2 print:hidden">
                <button
                  type="button"
                  onClick={() => void handleToggleActiveSchedule()}
                  disabled={
                    isSettingActiveSchedule ||
                    activeButtonBlockedReason !== null
                  }
                  title={activeButtonBlockedReason ?? undefined}
                  className={cn(
                    "inline-flex h-8 cursor-pointer items-center rounded-full border bg-white px-3 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50",
                    isViewingActivated
                      ? "border-danger/40 text-danger hover:border-danger/60 hover:bg-danger/10"
                      : "border-border text-navy hover:border-navy/30 hover:bg-secondary",
                  )}
                >
                  {isSettingActiveSchedule
                    ? "Menyimpan..."
                    : isViewingActivated
                      ? "Nonaktifkan Jadwal"
                      : "Aktifkan Jadwal"}
                </button>
                <button
                  type="button"
                  onClick={() => void handleDownloadSchedule()}
                  disabled={isExportingSchedule}
                  className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-border bg-surface px-3 text-xs font-semibold text-foreground transition-colors hover:bg-secondary hover:text-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 print:hidden"
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  {isExportingSchedule ? "Menyiapkan PDF..." : "Unduh Jadwal"}
                </button>
              </div>
            </div>
            {hasOtherActivated && (
              <p
                role="status"
                className="mb-3 flex items-start gap-2 rounded-xl border border-warning/40 bg-warning-bg px-3 py-2.5 text-xs leading-relaxed text-navy"
              >
                <AlertTriangle
                  className="mt-0.5 h-4 w-4 shrink-0 text-warning"
                  aria-hidden="true"
                />
                <span>
                  Nonaktifkan skenario yang sedang aktif terlebih dahulu untuk
                  mengaktifkan skenario ini.
                </span>
              </p>
            )}
            <TimetableGrid
              schedule={schedule}
              days={TIMETABLE_DAYS}
              showActions={false}
              internalScroll={false}
              showSlotNumber={false}
            />
          </section>

          <section
            aria-labelledby="sb-catalogue-title"
            className="rounded-2xl border border-border bg-surface p-4 lg:col-span-2 xl:col-span-1 print:hidden"
          >
            {catalogLoading ? (
              <p className="px-2 py-10 text-center text-sm text-muted">
                Memuat katalog mata kuliah…
              </p>
            ) : catalogError ? (
              <div className="space-y-3 px-2 py-6 text-center">
                <p role="alert" className="text-sm text-danger">
                  {catalogError}
                </p>
                <button
                  type="button"
                  onClick={() => setCatalogRetry((value) => value + 1)}
                  className="min-h-9 cursor-pointer rounded-full border border-border bg-surface px-4 text-sm font-semibold text-foreground transition-colors hover:bg-accent"
                >
                  Coba Lagi
                </button>
              </div>
            ) : (
              <CataloguePanel
                courses={courses}
                openCodes={openCodes}
                inCartCodes={inCartCodes}
                activeReligion={activeReligion}
                onAdd={handleAdd}
                onOpenCourse={onOpenCourse}
              />
            )}
          </section>
        </div>
      </div>

      {pendingDeleteDraftId && (
        <ConfirmDialog
          labelledBy="delete-builder-draft-title"
          title="Hapus skenario jadwal?"
          body={
            <p className="text-sm leading-relaxed text-muted">
              Skenario yang dihapus tidak dapat dipulihkan. Mata kuliah pada
              skenario lain tidak berubah.
            </p>
          }
          confirmLabel="Hapus skenario"
          tone="danger"
          onConfirm={handleConfirmDelete}
          onCancel={() => setPendingDeleteDraftId(null)}
        />
      )}

      {pendingResetDraft && (
        <ConfirmDialog
          labelledBy="reset-builder-draft-title"
          title="Reset skenario jadwal?"
          body={
            <p className="text-sm leading-relaxed text-muted">
              Semua mata kuliah pada skenario ini akan dihapus. Skenario lain
              tidak berubah.
            </p>
          }
          confirmLabel="Reset skenario"
          tone="danger"
          onConfirm={handleConfirmReset}
          onCancel={() => setPendingResetDraft(false)}
        />
      )}

      <Toast toast={toast} onDismiss={dismissToast} />
    </div>
  )
}
