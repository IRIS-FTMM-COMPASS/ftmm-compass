import { useCallback, useEffect, useReducer, useRef, useState } from "react"
import { ApiError, apiErrorMessage } from "@/shared/api/client"
import type { Course } from "@/shared/domain/models"
import { courseReligion, normalizeCourse } from "@/shared/domain/course"
import {
  DRAFT_NAME_MAX_LENGTH,
  type DegreePlanDraft,
  type PlanCourse,
} from "@/shared/domain/plan"
import {
  degreePlanService,
  type DegreePlanDto,
  type DegreePlanItemDto,
  type DegreePlanItemInput,
  type PlannerCatalogItemDto,
} from "@/features/degree-planner/services/degreePlanService"
import { useSession } from "@/features/auth/session"
import type { AuthUser } from "@/features/auth/authService"
import {
  initialSaveState,
  plansDiffer,
  saveReducer,
  type PlanEntryRef,
} from "@/features/degree-planner/state/saveState"

const LEGACY_KEY = "ftmm_compass_degree_drafts_v2"

const DEFAULT_NAME = "Rencana Studi 1"
const SAVE_DELAY_MS = 500

interface LegacyCourse {
  code?: string
  semester?: number
}

interface LegacyDraft {
  name?: string
  plan?: Record<string, LegacyCourse[]>
}

interface LegacyState {
  activeDraftId?: string
  drafts?: LegacyDraft[]
}

function isLegacyDraft(value: unknown): value is LegacyDraft {
  if (!value || typeof value !== "object") return false
  const draft = value as Record<string, unknown>
  if (draft.name !== undefined && typeof draft.name !== "string") return false
  if (draft.plan === undefined) return true
  if (
    !draft.plan ||
    typeof draft.plan !== "object" ||
    Array.isArray(draft.plan)
  ) {
    return false
  }
  return Object.values(draft.plan).every(
    (courses) =>
      Array.isArray(courses) &&
      courses.every(
        (course) =>
          course !== null &&
          typeof course === "object" &&
          ((course as Record<string, unknown>).code === undefined ||
            typeof (course as Record<string, unknown>).code === "string"),
      ),
  )
}

function isLegacyState(value: unknown): value is LegacyState {
  if (!value || typeof value !== "object") return false
  const state = value as Record<string, unknown>
  if (
    state.activeDraftId !== undefined &&
    typeof state.activeDraftId !== "string"
  ) {
    return false
  }
  if (state.drafts === undefined) return true
  return Array.isArray(state.drafts) && state.drafts.every(isLegacyDraft)
}

function planFromDto(items: DegreePlanItemDto[]): Record<number, PlanCourse[]> {
  const plan: Record<number, PlanCourse[]> = {}
  const ordered = [...items].sort(
    (a, b) => a.semester - b.semester || a.code.localeCompare(b.code),
  )
  for (const item of ordered) {
    const course: PlanCourse = {
      id: item.id,
      code: item.code,
      name: item.name,
      credits: item.credits,
      semester: item.semester,
      semester_fixed: item.semester_fixed,
      type: item.type,
      parity: item.parity,
      desc: item.desc,
      status: "planned",
    }
    plan[item.semester] = [...(plan[item.semester] ?? []), course]
  }
  return plan
}

function planEntries(plan: Record<number, PlanCourse[]>): PlanEntryRef[] {
  return Object.entries(plan).flatMap(([semester, courses]) =>
    courses
      .filter((course) => Boolean(course.code))
      .map((course) => ({ code: course.code, semester: Number(semester) })),
  )
}

function dtoEntries(dto: DegreePlanDto): PlanEntryRef[] {
  return dto.items.map((item) => ({
    code: item.code,
    semester: item.semester,
  }))
}

function itemsFromPlan(
  plan: Record<number, PlanCourse[]>,
): DegreePlanItemInput[] {
  const items: DegreePlanItemInput[] = []
  for (const [semester, courses] of Object.entries(plan)) {
    for (const course of courses) {
      if (!course.code) continue
      items.push({
        course_code: course.code,
        planned_semester: Number(semester),
      })
    }
  }
  return items
}

function draftFromDto(dto: DegreePlanDto): DegreePlanDraft {
  return {
    id: dto.id,
    name: dto.name,
    status: dto.status,
    plan: planFromDto(dto.items),
    updatedAt: dto.updated_at,
    createdAt: dto.created_at,
  }
}

export interface PlanConflict {
  title: string
  message: string
  confirmLabel: string
}

export interface DegreeDraftsReturn {
  drafts: DegreePlanDraft[]
  courses: Course[]
  activeDraftId: string
  activeDraft: DegreePlanDraft | undefined
  plan: Record<number, PlanCourse[]>
  isLoading: boolean
  isSaving: boolean
  lastSaved: Date | null
  saveError: string | null
  planConflict: PlanConflict | null
  confirmPlanConflict: () => Promise<void>
  cancelPlanConflict: () => void
  setPlan: (
    updater:
      | Record<number, PlanCourse[]>
      | ((prev: Record<number, PlanCourse[]>) => Record<number, PlanCourse[]>),
  ) => void
  switchDraft: (draftId: string) => Promise<void>
  createDraft: (name: string) => Promise<boolean>
  renameDraft: (name: string) => Promise<boolean>
  duplicateCurrentDraft: () => Promise<boolean>
  resetCurrentDraft: () => Promise<boolean>
  deleteDraft: (draftId: string) => Promise<boolean>
  retrySave: () => Promise<void>
}

export function useDegreeDrafts(): DegreeDraftsReturn {
  const { user, isLoggedIn } = useSession()
  const [drafts, setDrafts] = useState<DegreePlanDraft[]>([])
  const [activeDraftId, setActiveDraftId] = useState("")
  const [isLoading, setIsLoading] = useState(true)
  const [save, dispatchSave] = useReducer(saveReducer, initialSaveState)
  const [planConflict, setPlanConflict] = useState<PlanConflict | null>(null)
  const [courses, setCourses] = useState<Course[]>([])
  const coursesRef = useRef<Course[]>([])
  coursesRef.current = courses
  const userRef = useRef(user)
  userRef.current = user

  const draftsRef = useRef(drafts)
  draftsRef.current = drafts
  const activeIdRef = useRef(activeDraftId)
  activeIdRef.current = activeDraftId
  const planRef = useRef<Record<number, PlanCourse[]>>({})
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const flushRef = useRef<() => Promise<void>>(async () => {})
  const pendingRef = useRef(false)
  const revisionRef = useRef(0)
  const loadedRef = useRef(false)
  const conflictActionRef = useRef<(() => Promise<void>) | null>(null)
  const conflictPendingRef = useRef(false)

  const activeDraft = drafts.find((draft) => draft.id === activeDraftId)
  const plan = activeDraft?.plan ?? {}

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current)
      timerRef.current = null
    }
  }, [])

  const scheduleFlush = useCallback(
    (delay: number) => {
      clearTimer()
      timerRef.current = setTimeout(() => {
        timerRef.current = null
        void flushRef.current()
      }, delay)
    },
    [clearTimer],
  )

  const persist = useCallback(
    async (
      planId: string,
      nextPlan: Record<number, PlanCourse[]>,
      revision: number,
    ) => {
      if (!planId) return
      dispatchSave({ type: "save-start" })
      try {
        const dto = await degreePlanService.replaceItems(
          planId,
          itemsFromPlan(nextPlan),
        )
        setDrafts((prev) =>
          prev.map((draft) =>
            draft.id === dto.id && revision === revisionRef.current
              ? draftFromDto(dto)
              : draft.id === dto.id
                ? { ...draft, updatedAt: dto.updated_at }
                : draft,
          ),
        )
        dispatchSave({ type: "save-success", revision, at: new Date() })
        if (revision < revisionRef.current) {
          pendingRef.current = true
          scheduleFlush(0)
        }
      } catch (error) {
        dispatchSave({
          type: "save-failure",
          message: `Gagal menyimpan rencana: ${apiErrorMessage(error, "permintaan ke server gagal")}`,
        })
      }
    },
    [scheduleFlush],
  )

  const flush = useCallback(async () => {
    clearTimer()
    if (!pendingRef.current) return
    pendingRef.current = false
    const draftId = activeIdRef.current
    if (!draftId) return
    await persist(draftId, planRef.current, revisionRef.current)
  }, [clearTimer, persist])
  flushRef.current = flush

  const replaceDraft = useCallback((dto: DegreePlanDto) => {
    const next = draftFromDto(dto)
    if (dto.id === activeIdRef.current) planRef.current = next.plan
    setDrafts((prev) =>
      prev.map((draft) => (draft.id === next.id ? next : draft)),
    )
  }, [])

  const requestCopy = useCallback(
    async (planId: string, localPlan: Record<number, PlanCourse[]>) => {
      const dto = await degreePlanService.get(planId)
      return {
        dto,
        differs: plansDiffer(planEntries(localPlan), dtoEntries(dto)),
      }
    },
    [],
  )

  const openConflict = useCallback(
    (conflict: PlanConflict, action: () => Promise<void>, resume: boolean) => {
      conflictActionRef.current = action
      conflictPendingRef.current = resume
      setPlanConflict(conflict)
    },
    [],
  )

  const activate = useCallback(
    async (draftId: string, nextPlan: Record<number, PlanCourse[]>) => {
      if (draftId === activeIdRef.current) return
      planRef.current = nextPlan
      setActiveDraftId(draftId)
      try {
        const dto = await degreePlanService.update(draftId, {
          status: "active",
        })
        setDrafts((prev) =>
          prev.map((draft) =>
            draft.id === dto.id
              ? { ...draft, status: dto.status }
              : draft.status === "active"
                ? { ...draft, status: "draft" }
                : draft,
          ),
        )
        dispatchSave({ type: "clear-error" })
      } catch (error) {
        dispatchSave({
          type: "save-failure",
          message: apiErrorMessage(
            error,
            "Gagal mengaktifkan skenario rencana",
          ),
        })
      }
    },
    [],
  )

  const createWithName = useCallback(
    async (name: string, items: DegreePlanItemInput[]) => {
      let attempt = 1
      let candidate = name
      while (true) {
        try {
          return await degreePlanService.create({
            name: candidate,
            items,
          })
        } catch (error) {
          const conflict = error instanceof ApiError && error.status === 409
          if (!conflict || attempt >= 4) throw error
          attempt += 1
          candidate = `${name} (${attempt})`
        }
      }
    },
    [],
  )

  const load = useCallback(async () => {
    setIsLoading(true)
    try {
      await migrateLegacy(createWithName)
      const [catalogItems, response] = await Promise.all([
        degreePlanService.catalog(),
        degreePlanService.list(),
      ])
      const mappedCourses = catalogItems.map(toCourse)
      setCourses(mappedCourses)
      if (response.data.length === 0) {
        const created = await createWithName(
          DEFAULT_NAME,
          defaultWajibItems(mappedCourses, userRef.current),
        )
        await degreePlanService.update(created.id, { status: "active" })
        response.data = (await degreePlanService.list()).data
      }
      const nextDrafts = response.data.map(draftFromDto)
      const active =
        nextDrafts.find((draft) => draft.status === "active") ?? nextDrafts[0]
      clearTimer()
      pendingRef.current = false
      planRef.current = active?.plan ?? {}
      setDrafts(nextDrafts)
      setActiveDraftId(active?.id ?? "")
      setPlanConflict(null)
      conflictActionRef.current = null
      conflictPendingRef.current = false
      dispatchSave({
        type: "loaded",
        revision: revisionRef.current,
        at: new Date(),
      })
    } catch (error) {
      dispatchSave({
        type: "save-failure",
        message: apiErrorMessage(
          error,
          "Gagal memuat rencana studi dari server",
        ),
      })
    } finally {
      setIsLoading(false)
    }
  }, [clearTimer, createWithName])

  useEffect(() => {
    if (!isLoggedIn || user?.role !== "student") {
      loadedRef.current = false
      clearTimer()
      pendingRef.current = false
      revisionRef.current = 0
      planRef.current = {}
      conflictActionRef.current = null
      conflictPendingRef.current = false
      setPlanConflict(null)
      setDrafts([])
      setCourses([])
      setActiveDraftId("")
      dispatchSave({ type: "cleared" })
      setIsLoading(false)
      return
    }
    if (loadedRef.current) return
    loadedRef.current = true
    void load()
  }, [clearTimer, isLoggedIn, load, user?.role])

  useEffect(() => clearTimer, [clearTimer])

  const setPlan = useCallback(
    (
      updater:
        | Record<number, PlanCourse[]>
        | ((
            prev: Record<number, PlanCourse[]>,
          ) => Record<number, PlanCourse[]>),
    ) => {
      const draftId = activeIdRef.current
      if (!draftId) return
      const revision = ++revisionRef.current
      const nextPlan =
        typeof updater === "function" ? updater(planRef.current) : updater
      planRef.current = nextPlan
      pendingRef.current = true
      dispatchSave({ type: "edit", revision })
      setDrafts((prev) =>
        prev.map((draft) =>
          draft.id === draftId ? { ...draft, plan: nextPlan } : draft,
        ),
      )
      scheduleFlush(SAVE_DELAY_MS)
    },
    [scheduleFlush],
  )

  const switchDraft = useCallback(
    async (draftId: string) => {
      if (draftId === activeIdRef.current) return
      const target = draftsRef.current.find((draft) => draft.id === draftId)
      await flush()
      await activate(draftId, target?.plan ?? {})
    },
    [activate, flush],
  )

  const createDraft = useCallback(
    async (name: string) => {
      const trimmed = name.trim().slice(0, DRAFT_NAME_MAX_LENGTH)
      if (!trimmed) return false
      await flush()
      try {
        const created = await createWithName(
          trimmed,
          defaultWajibItems(coursesRef.current, userRef.current),
        )
        const next = draftFromDto(created)
        setDrafts((prev) => [...prev, next])
        await activate(created.id, next.plan)
        return true
      } catch (error) {
        dispatchSave({
          type: "save-failure",
          message: apiErrorMessage(
            error,
            "Gagal membuat skenario rencana baru",
          ),
        })
        return false
      }
    },
    [activate, createWithName, flush],
  )

  const renameDraft = useCallback(
    async (name: string) => {
      const draftId = activeIdRef.current
      const trimmed = name.trim().slice(0, DRAFT_NAME_MAX_LENGTH)
      if (!draftId || !trimmed) return false
      await flush()
      try {
        const dto = await degreePlanService.update(draftId, { name: trimmed })
        setDrafts((prev) =>
          prev.map((draft) =>
            draft.id === dto.id ? { ...draft, name: dto.name } : draft,
          ),
        )
        dispatchSave({
          type: "save-success",
          revision: revisionRef.current,
          at: new Date(),
        })
        return true
      } catch (error) {
        dispatchSave({
          type: "save-failure",
          message: apiErrorMessage(error, "Gagal mengganti nama skenario"),
        })
        return false
      }
    },
    [flush],
  )

  const duplicateCurrentDraft = useCallback(async () => {
    await flush()
    const source = draftsRef.current.find(
      (draft) => draft.id === activeIdRef.current,
    )
    if (!source) return false
    try {
      const created = await createWithName(
        `${source.name} (Salinan)`.slice(0, DRAFT_NAME_MAX_LENGTH),
        itemsFromPlan(source.plan),
      )
      const next = draftFromDto(created)
      setDrafts((prev) => [...prev, next])
      await activate(created.id, next.plan)
      return true
    } catch (error) {
      dispatchSave({
        type: "save-failure",
        message: apiErrorMessage(error, "Gagal menyalin skenario rencana"),
      })
      return false
    }
  }, [activate, createWithName, flush])

  const resetCurrentDraft = useCallback(async () => {
    clearTimer()
    pendingRef.current = false
    const draftId = activeIdRef.current
    if (!draftId) return false
    try {
      const dto = await degreePlanService.replaceItems(
        draftId,
        defaultWajibItems(coursesRef.current, userRef.current),
      )
      replaceDraft(dto)
      dispatchSave({
        type: "discard",
        revision: revisionRef.current,
        at: new Date(),
      })
      return true
    } catch (error) {
      dispatchSave({
        type: "save-failure",
        message: apiErrorMessage(error, "Gagal mereset skenario rencana"),
      })
      return false
    }
  }, [clearTimer, replaceDraft])

  const deleteDraft = useCallback(
    async (draftId: string): Promise<boolean> => {
      if (draftsRef.current.length <= 1) return false
      await flush()
      try {
        await degreePlanService.remove(draftId)
      } catch (error) {
        dispatchSave({
          type: "save-failure",
          message: apiErrorMessage(error, "Gagal menghapus skenario rencana"),
        })
        return false
      }
      const remaining = draftsRef.current.filter(
        (draft) => draft.id !== draftId,
      )
      setDrafts(remaining)
      if (draftId === activeIdRef.current && remaining.length > 0) {
        const hasCreatedAt = remaining.some((draft) => draft.createdAt)
        const newest = hasCreatedAt
          ? [...remaining].sort(
              (a, b) =>
                Date.parse(b.createdAt ?? "") - Date.parse(a.createdAt ?? ""),
            )[0]
          : remaining[remaining.length - 1]
        await activate(newest.id, newest.plan)
      }
      return true
    },
    [activate, flush],
  )

  const retrySave = useCallback(async () => {
    const draftId = activeIdRef.current
    if (!draftId) return
    const snapshot = planRef.current
    const revision = revisionRef.current
    try {
      const { differs } = await requestCopy(draftId, snapshot)
      const send = async () => {
        dispatchSave({ type: "retry" })
        await persist(draftId, snapshot, revision)
      }
      if (differs) {
        openConflict(
          {
            title: "Rencana di server berubah",
            message:
              "Salinan di server berbeda dengan draf lokal. Timpa salinan server dengan draf ini?",
            confirmLabel: "Timpa versi server",
          },
          send,
          false,
        )
        return
      }
      await send()
    } catch (error) {
      dispatchSave({
        type: "save-failure",
        message: `Gagal memeriksa salinan server: ${apiErrorMessage(error, "permintaan ke server gagal")}`,
      })
    }
  }, [openConflict, persist, requestCopy])

  const confirmPlanConflict = useCallback(async () => {
    const action = conflictActionRef.current
    conflictActionRef.current = null
    conflictPendingRef.current = false
    setPlanConflict(null)
    await action?.()
  }, [])

  const cancelPlanConflict = useCallback(() => {
    conflictActionRef.current = null
    const hadPending = conflictPendingRef.current
    conflictPendingRef.current = false
    setPlanConflict(null)
    if (hadPending) {
      pendingRef.current = true
      scheduleFlush(SAVE_DELAY_MS)
    }
  }, [scheduleFlush])

  return {
    drafts,
    courses,
    activeDraftId,
    activeDraft,
    plan,
    isLoading,
    isSaving: save.status === "saving",
    lastSaved: save.lastSaved,
    saveError: save.error,
    planConflict,
    confirmPlanConflict,
    cancelPlanConflict,
    setPlan,
    switchDraft,
    createDraft,
    renameDraft,
    duplicateCurrentDraft,
    resetCurrentDraft,
    deleteDraft,
    retrySave,
  }
}

async function migrateLegacy(
  createWithName: (
    name: string,
    items: DegreePlanItemInput[],
  ) => Promise<DegreePlanDto>,
): Promise<void> {
  if (typeof window === "undefined") return
  const raw = window.localStorage.getItem(LEGACY_KEY)
  if (!raw) return

  const existing = await degreePlanService.list()
  if (existing.meta.total > 0) {
    window.localStorage.removeItem(LEGACY_KEY)
    return
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    window.localStorage.removeItem(LEGACY_KEY)
    return
  }
  if (!isLegacyState(parsed)) {
    window.localStorage.removeItem(LEGACY_KEY)
    return
  }

  const legacyDrafts = parsed.drafts ?? []
  let activeDraftId = ""
  for (const [index, draft] of legacyDrafts.entries()) {
    const items: DegreePlanItemInput[] = []
    for (const [semester, courses] of Object.entries(draft.plan ?? {})) {
      for (const course of courses) {
        if (!course.code) continue
        items.push({
          course_code: course.code,
          planned_semester: Number(semester),
        })
      }
    }
    const created = await createWithName(
      draft.name || `Rencana Studi ${index + 1}`,
      items,
    )
    if (
      legacyDrafts[index] &&
      parsed.activeDraftId === legacyDrafts[index].name
    ) {
      activeDraftId = created.id
    }
    if (index === 0 && !activeDraftId) activeDraftId = created.id
  }

  const invalid = legacyDrafts.some((draft) =>
    Object.values(draft.plan ?? {})
      .flat()
      .some((course) => !course.code),
  )
  if (activeDraftId) {
    await degreePlanService.update(activeDraftId, { status: "active" })
  }
  if (!invalid) {
    window.localStorage.removeItem(LEGACY_KEY)
  }
}

function toCourse(item: PlannerCatalogItemDto, index: number): Course {
  return normalizeCourse({
    code: item.code ?? item.id,
    fallbackId: `mk-${index + 1}`,
    name: item.name,
    credits: item.credits,
    semester: item.semester,
    semester_fixed: item.semester_fixed,
    type: item.type,
    parity: item.parity,
    desc: item.desc,
    program: item.program ?? "",
    prerequisites: item.prerequisites ?? [],
  })
}

function defaultWajibItems(
  catalogCourses: Course[],
  user: AuthUser | null,
): DegreePlanItemInput[] {
  if (user?.role !== "student") return []
  const seen = new Set<string>()
  const religionGroups = new Map<string, Course[]>()
  const items: DegreePlanItemInput[] = []
  for (const course of catalogCourses) {
    if (course.type !== "Wajib") continue
    const religion = courseReligion(course)
    if (religion && religion !== "Umum") {
      const group = religionGroups.get(religion)
      if (group) {
        group.push(course)
      } else {
        religionGroups.set(religion, [course])
      }
      continue
    }
    const code = course.code || (course.id.includes(":") ? "" : course.id)
    if (!code || seen.has(code)) continue
    seen.add(code)
    items.push({ course_code: code, planned_semester: course.semester })
  }
  const allReligions = [...religionGroups.values()]
  const chosenReligion =
    allReligions.find((courses) =>
      courses.some((course) => /islam/i.test(course.name)),
    ) ?? allReligions[0]
  for (const chosen of chosenReligion ?? []) {
    const code = chosen.code || (chosen.id.includes(":") ? "" : chosen.id)
    if (!code || seen.has(code)) continue
    seen.add(code)
    items.push({ course_code: code, planned_semester: chosen.semester })
  }
  return items
}
