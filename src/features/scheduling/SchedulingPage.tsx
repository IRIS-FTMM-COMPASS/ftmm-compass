import { useEffect, useMemo, useState } from "react"
import { AlertCircle } from "lucide-react"
import { useSession } from "@/features/auth/session"
import { canManageSchedule } from "@/features/auth/access"
import ConfirmDialog, {
  type ConfirmDialogValues,
} from "@/shared/ui/ConfirmDialog"
import type { SchedulingAdminTab } from "@/app/adminRoutes"
import type { ComboboxOption } from "@/shared/ui/SearchableCombobox"
import BoardGrid from "./components/BoardGrid"
import ClassEditSection from "./components/ClassEditSection"
import SchedulingConflictSection from "./components/SchedulingConflictSection"
import SchedulingControls from "./components/SchedulingControls"
import SchedulingDiagnosticsSection from "./components/SchedulingDiagnosticsSection"
import SchedulingLifecycleStatus from "./components/SchedulingLifecycleStatus"
import SchedulingPageHeader, {
  type SchedulingTabId,
} from "./components/SchedulingPageHeader"
import AssignmentPanel from "./components/AssignmentPanel"
import PdbSchedulePanel from "./components/PdbSchedulePanel"
import UnassignedDiagnosticDialog from "./components/UnassignedDiagnosticDialog"
import { useSchedulingBoard } from "./hooks/useSchedulingBoard"
import { useSchedulingActions } from "./hooks/useSchedulingActions"
import { buildSchedulingModel, type ClassScope } from "./boardModel"
import {
  schedulingService,
  type SchedulingReadiness,
  type UnassignedItem,
} from "./schedulingService"

interface SchedulingPageProps {
  onOpenPanel?: (
    target: "teaching-team" | "class-assignment",
    params: {
      period?: string | null
      course?: string | null
      reference?: string | null
    },
  ) => void
  initialTab?: SchedulingAdminTab
  initialAcademicPeriodId?: string | null
  initialCurriculumCourseId?: string | null
}

export default function SchedulingPage({
  onOpenPanel,
  initialTab = "board",
  initialAcademicPeriodId = null,
  initialCurriculumCourseId = null,
}: SchedulingPageProps) {
  const { user } = useSession()

  const canOperateSchedule = canManageSchedule(user)

  const { board, rooms, isLoading, loadError, loadBoard, reload, isFinal } =
    useSchedulingBoard(canOperateSchedule)

  const [selectedProgramId, setSelectedProgramId] = useState("")

  const [classScope, setClassScope] = useState<ClassScope>("all")

  const [activeTab, setActiveTab] = useState<SchedulingTabId>(initialTab)

  const [assignmentView, setAssignmentView] = useState({
    page: 1,
    contextFilter: "",
  })

  const [assignmentBootstrap, setAssignmentBootstrap] = useState({
    period: initialTab === "assignment" ? initialAcademicPeriodId : null,
    course: initialTab === "assignment" ? initialCurriculumCourseId : null,
    key: 0,
  })

  const [readiness, setReadiness] = useState<SchedulingReadiness | null>(null)

  const [diagnosticItem, setDiagnosticItem] = useState<UnassignedItem | null>(
    null,
  )

  const model = useMemo(
    () =>
      buildSchedulingModel({
        board,

        user,

        selectedProgramId,

        classScope,

        isFinal,
      }),

    [board, user, selectedProgramId, classScope, isFinal],
  )

  const actions = useSchedulingActions({
    isAdmin: model.isAdmin,

    canGenerate: model.canGenerate,

    generationTargetProgramId: model.generationTargetProgramId,

    finalizeBlockers: model.finalizeBlockers,

    periodId: model.periodId,

    canEditClass: model.canEditClass,

    loadBoard,
  })

  useEffect(() => {
    if (!model.canOperateSchedule) setActiveTab("board")
  }, [model.canOperateSchedule])

  useEffect(() => {
    if (initialTab !== "assignment") return
    if (!initialAcademicPeriodId && !initialCurriculumCourseId) return
    setAssignmentBootstrap((previous) => {
      if (
        previous.key > 0 &&
        previous.period === initialAcademicPeriodId &&
        previous.course === initialCurriculumCourseId
      ) {
        return previous
      }
      return {
        period: initialAcademicPeriodId,
        course: initialCurriculumCourseId,
        key: previous.key + 1,
      }
    })
  }, [initialAcademicPeriodId, initialCurriculumCourseId, initialTab])

  const selectTab = (tab: SchedulingTabId) => {
    setActiveTab(tab)
    const url = new URL(window.location.href)
    if (tab === "board") {
      url.searchParams.delete("tab")
    } else {
      url.searchParams.set("tab", tab)
    }
    if (tab !== "assignment") {
      url.searchParams.delete("period")
      url.searchParams.delete("course")
    }
    window.history.replaceState(window.history.state, "", url)
  }

  useEffect(() => {
    if (!model.isAdmin) return
    let active = true
    schedulingService
      .getReadiness(model.periodId || null)
      .then((response) => {
        if (active) setReadiness(response.data)
      })
      .catch(() => {
        if (active) setReadiness(null)
      })
    return () => {
      active = false
    }
  }, [model.isAdmin, model.periodId, actions.actionNotice])

  useEffect(() => {
    if (!board) return

    actions.setGenerationResult((current) => {
      if (!current) return current

      const program = current.study_program_id
        ? board.data.programs.find(
            (item) => item.study_program_id === current.study_program_id,
          )
        : undefined

      const revision = program?.input_revision ?? board.meta.input_revision

      return current.input_revision === revision ? current : null
    })
  }, [board, actions.setGenerationResult])

  const roomOptions = useMemo<ComboboxOption[]>(
    () => [
      { value: "", label: "Tanpa ruangan" },

      ...rooms

        .filter((room) => room.is_active)

        .map((room) => ({
          value: room.room_id,

          label: `${room.room_code}, ${room.capacity} kursi`,
        })),
    ],

    [rooms],
  )

  const generationProgram = actions.generationResult?.study_program_id
    ? model.programLabels.get(actions.generationResult.study_program_id)
    : null

  const generationScopeLabel = actions.generationResult
    ? generationProgram
      ? [generationProgram.code, generationProgram.name]

          .filter(Boolean)

          .join(" ")
      : "semua program studi"
    : null

  const openMappingForUnassigned = (item: UnassignedItem) => {
    const contexts = item.eligible_curriculum_contexts

    const actorContexts =
      model.isPjProdi && model.actorStudyProgramId
        ? contexts.filter(
            (context) => context.study_program_id === model.actorStudyProgramId,
          )
        : contexts

    const context =
      actorContexts.find(
        (candidate) =>
          item.pjmk_reference_id !== null &&
          candidate.pjmk_reference_id === item.pjmk_reference_id,
      ) ??
      actorContexts[0] ??
      contexts.find(
        (candidate) =>
          item.pjmk_reference_id !== null &&
          candidate.pjmk_reference_id === item.pjmk_reference_id,
      ) ??
      contexts[0]

    if (!context || !model.periodId) {
      setDiagnosticItem(item)

      return
    }

    onOpenPanel?.("teaching-team", {
      period: model.periodId,

      course: context.curriculum_course_id,

      reference: item.pjmk_reference_id,
    })
  }

  const openAssignmentForUnassigned = (item: UnassignedItem) => {
    if (!model.periodId || item.eligible_curriculum_contexts.length === 0) {
      setDiagnosticItem(item)

      return
    }

    const course =
      item.eligible_curriculum_contexts.length === 1
        ? item.eligible_curriculum_contexts[0].curriculum_course_id
        : null
    setAssignmentBootstrap((previous) => ({
      period: model.periodId,
      course,
      key: previous.key + 1,
    }))
    setAssignmentView({ page: 1, contextFilter: "" })
    const url = new URL(window.location.href)
    url.searchParams.set("tab", "assignment")
    url.searchParams.set("period", model.periodId)
    if (course) {
      url.searchParams.set("course", course)
    } else {
      url.searchParams.delete("course")
    }
    window.history.replaceState(window.history.state, "", url)
    setActiveTab("assignment")
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      {model.canOperateSchedule && (
        <SchedulingPageHeader
          periodLabel={board?.data.period_label}
          scopeLabel={model.scopeLabel}
          canOperateSchedule={model.canOperateSchedule}
          statusLabel={model.statusLabel}
          isCurrentScopeFinal={model.isCurrentScopeFinal}
          isAdmin={model.isAdmin}
          activeTab={activeTab}
          onSelectTab={selectTab}
          onReload={reload}
        />
      )}

      {!isLoading &&
        !model.isAdmin &&
        board &&
        board.meta.released === false && (
          <div
            role="status"
            className="rounded-xl border border-border bg-surface px-4 py-3 text-sm text-navy"
          >
            Jadwal periode ini belum dirilis. Jadwal akan tampil setelah admin
            memvalidasi hasil pembagian jadwal.
          </div>
        )}

      {isLoading && (
        <div
          role="status"
          className="flex flex-col items-center gap-3 rounded-xl border border-border bg-surface py-12 text-muted"
        >
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-teal-500/40 border-t-teal-500" />
          <p className="font-mono text-xs">Memuat papan jadwal...</p>
        </div>
      )}

      {!isLoading && loadError && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-xl border border-orange/30 bg-orange/10 px-4 py-3 text-sm text-navy sm:flex-row sm:items-center sm:justify-between"
        >
          <span className="flex items-center gap-2">
            <AlertCircle
              className="h-4 w-4 shrink-0 text-orange"
              aria-hidden="true"
            />
            {loadError}
          </span>
          <button
            type="button"
            onClick={reload}
            className="min-h-9 rounded-full border border-orange bg-surface px-4 text-xs font-semibold text-orange transition-colors hover:bg-orange/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 cursor-pointer"
          >
            Coba lagi
          </button>
        </div>
      )}

      {model.canOperateSchedule && actions.actionError && (
        <div
          role="alert"
          className="rounded-xl border border-orange/30 bg-orange/10 px-4 py-3 text-sm text-navy"
        >
          {actions.actionError}
        </div>
      )}
      {model.canOperateSchedule && actions.actionNotice && (
        <div
          role="status"
          className="rounded-xl border border-teal/40 bg-teal/15 px-4 py-3 text-sm text-navy"
        >
          {actions.actionNotice}
        </div>
      )}

      <div
        role="tabpanel"
        id="scheduling-panel-board"
        aria-labelledby={
          model.canOperateSchedule ? "scheduling-tab-board" : undefined
        }
        aria-label={
          model.canOperateSchedule ? undefined : "Papan Jadwal Fakultas"
        }
        hidden={activeTab !== "board"}
        className="space-y-6"
      >
        {activeTab === "board" && !isLoading && !loadError && (
          <>
            {model.isAdmin && readiness && !readiness.ready && (
              <section
                role="status"
                className="rounded-xl border border-warning/40 bg-warning-bg px-4 py-3 text-sm text-navy"
              >
                <p className="font-semibold">
                  Penjadwalan otomatis belum dapat dimulai.
                </p>
                <ul className="mt-1 list-disc space-y-1 pl-4">
                  {readiness.blockers.map((blocker) => (
                    <li key={blocker.code}>{blocker.message}</li>
                  ))}
                </ul>
                <p className="mt-2 text-muted">
                  Lengkapi batas di halaman Periode Akademik dan isi jadwal PDB
                  pada tab Jadwal PDB.
                </p>
              </section>
            )}

            {model.canOperateSchedule && (
              <SchedulingLifecycleStatus
                staleCount={model.staleCount}
                inputRevision={model.inputRevision}
                stalePrograms={model.stalePrograms}
                staleClasses={model.staleClasses}
                generationResult={actions.generationResult}
                finalizeResult={actions.finalizeResult}
                generationScopeLabel={generationScopeLabel}
              />
            )}

            <SchedulingControls
              model={model}
              selectedProgramId={selectedProgramId}
              classScope={classScope}
              busyAction={actions.busyAction}
              onSelectProgram={setSelectedProgramId}
              onSelectClassScope={setClassScope}
              onRegenerate={() => void actions.runGenerate("regenerate")}
              onFullReset={() => actions.openConfirm("reset")}
              onFinalize={() => void actions.runFinalize()}
              onUnlock={() => actions.openConfirm("unlock")}
            />

            {model.canOperateSchedule && actions.editDraft && (
              <ClassEditSection
                draft={actions.editDraft}
                roomOptions={roomOptions}
                busy={actions.busyAction !== null}
                roomError={actions.editRoomError}
                onChange={actions.setEditDraft}
                onClearRoomError={() => actions.setEditRoomError(null)}
                onSubmit={(event) => void actions.submitEdit(event)}
                onRequestClose={actions.requestCloseEdit}
              />
            )}

            <div className="space-y-3">
              {model.canOperateSchedule &&
                model.allClasses.length > 0 &&
                model.allClasses.every((item) => !item.day_of_week) && (
                  <div
                    role="alert"
                    className="flex items-center gap-2 rounded-xl border border-orange/30 bg-orange/10 px-4 py-2.5 text-xs text-navy"
                  >
                    <AlertCircle
                      className="h-4 w-4 shrink-0 text-orange"
                      aria-hidden="true"
                    />
                    Jadwal ada tetapi belum memiliki hari; muat ulang setelah
                    perbaikan backend.
                  </div>
                )}
              <BoardGrid
                classes={model.allClasses}
                conflicts={board?.data.conflicts ?? []}
                selectedProgramId={selectedProgramId || null}
                mineOnly={model.isOrdinaryLecturer && classScope === "mine"}
                assignedLecturerId={user?.user_id ?? null}
                highlightProgramId={
                  model.isOrdinaryLecturer ? model.lecturerStudyProgramId : null
                }
                showConflictIndicators={!model.isOrdinaryLecturer}
                canEditClass={model.canEditClass}
                onEditClass={actions.openEdit}
              />
            </div>

            {model.isAdmin && (
              <>
                <SchedulingConflictSection rows={model.visibleConflictRows} />
                <SchedulingDiagnosticsSection
                  items={model.scopedUnassigned}
                  onMapping={openMappingForUnassigned}
                  onAssignment={openAssignmentForUnassigned}
                  onDiagnostic={setDiagnosticItem}
                />
              </>
            )}
          </>
        )}
      </div>

      <div
        role="tabpanel"
        id="scheduling-panel-assignment"
        aria-labelledby="scheduling-tab-assignment"
        hidden={activeTab !== "assignment"}
        className="space-y-4"
      >
        {model.isAdmin && (
          <AssignmentPanel
            embedded
            initialAcademicPeriodId={assignmentBootstrap.period}
            initialCurriculumCourseId={assignmentBootstrap.course}
            bootstrapKey={assignmentBootstrap.key}
            page={assignmentView.page}
            onPageChange={(page) =>
              setAssignmentView((view) => ({ ...view, page }))
            }
            contextFilter={assignmentView.contextFilter}
            onContextFilterChange={(contextFilter) =>
              setAssignmentView((view) => ({
                ...view,
                page: 1,
                contextFilter,
              }))
            }
          />
        )}
      </div>
      <div
        role="tabpanel"
        id="scheduling-panel-pdb"
        aria-labelledby="scheduling-tab-pdb"
        hidden={activeTab !== "pdb"}
        className="rounded-xl border border-border bg-surface p-4"
      >
        {model.isAdmin && <PdbSchedulePanel />}
      </div>

      {diagnosticItem && (
        <UnassignedDiagnosticDialog
          item={diagnosticItem}
          onClose={() => setDiagnosticItem(null)}
        />
      )}

      {actions.discardDialog}

      {actions.confirmAction === "reset" && (
        <ConfirmDialog
          title="Reset dan generate ulang jadwal?"
          body={
            <p className="text-xs text-muted">
              Penjadwalan draf untuk {model.actionScopeLabel} akan dibuat ulang.
              Periksa cakupan dan hasilnya sebelum finalisasi.
            </p>
          }
          confirmLabel="Reset & generate"
          tone="danger"
          busy={actions.busyAction === "full_reset"}
          errorMessage={actions.actionError}
          manualField={{
            expected: "RESET",

            label: "Ketik RESET untuk mengonfirmasi",

            placeholder: "RESET",
          }}
          onConfirm={() => void actions.runGenerate("full_reset")}
          onCancel={() => actions.setConfirmAction(null)}
        />
      )}

      {actions.confirmAction === "unlock" && (
        <ConfirmDialog
          title="Buka kunci jadwal?"
          body={
            <p className="text-xs text-muted">
              Jadwal yang telah final dapat diubah kembali setelah kunci dibuka.
            </p>
          }
          confirmLabel="Buka kunci"
          tone="danger"
          busy={actions.busyAction === "unlock"}
          errorMessage={actions.actionError}
          reasonField={{ required: true, label: "Alasan pembukaan kunci" }}
          onConfirm={(values: ConfirmDialogValues) =>
            void actions.runUnlock(values.reason)
          }
          onCancel={() => actions.setConfirmAction(null)}
        />
      )}
    </div>
  )
}
