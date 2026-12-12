import { useEffect, useMemo, useState } from "react"
import {
  AlertTriangle,
  CalendarClock,
  Printer,
  ShoppingCart,
} from "lucide-react"
import { useSession } from "@/features/auth/session"
import { fetchCatalog } from "@/features/catalog/courseData"
import {
  classSectionService,
  mapClassSection,
} from "@/features/degree-planner/services/classSectionService"
import { ApiError } from "@/shared/api/client"
import type { ClassSection, Course } from "@/shared/domain/models"
import { formatTime, TIMETABLE_DAYS } from "@/shared/domain/models"
import TimetableGrid from "@/shared/timetable/TimetableGrid"
import {
  buildBuilderSchedule,
  cartItemFromCourse,
  conflictingCodes,
  loadBuilderCart,
  resolveSectionId,
  saveBuilderCart,
  type BuilderCartItem,
} from "./builder"
import CartItemCard from "./components/CartItemCard"
import CataloguePanel from "./components/CataloguePanel"

const EMPTY_SECTIONS: Record<string, ClassSection[]> = {}

export default function ScheduleBuilderPage() {
  const { user } = useSession()
  const userId = user?.user_id ?? "anon"
  const preferredProgram = user?.student_profile?.study_program

  const [cart, setCart] = useState<BuilderCartItem[]>(() =>
    loadBuilderCart(userId),
  )
  const [sectionsByCode, setSectionsByCode] =
    useState<Record<string, ClassSection[]>>(EMPTY_SECTIONS)
  const [sectionsLoading, setSectionsLoading] = useState(false)
  const [sectionsError, setSectionsError] = useState<string | null>(null)

  const [courses, setCourses] = useState<Course[]>([])
  const [programs, setPrograms] = useState<string[]>([])
  const [catalogLoading, setCatalogLoading] = useState(true)
  const [catalogError, setCatalogError] = useState<string | null>(null)
  const [catalogRetry, setCatalogRetry] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    setCatalogLoading(true)
    setCatalogError(null)
    fetchCatalog()
      .then((result) => {
        if (controller.signal.aborted) return
        setCourses(result.courses)
        setPrograms(result.programs)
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

  useEffect(() => {
    saveBuilderCart(userId, cart)
  }, [userId, cart])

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
    setCart((prev) =>
      prev.map((item) => {
        const sections = sectionsByCode[item.code]
        if (!sections) return item
        const resolved = resolveSectionId(item, sections)
        return resolved === item.sectionId
          ? item
          : { ...item, sectionId: resolved }
      }),
    )
  }, [sectionsByCode])

  const { schedule, conflicts } = useMemo(
    () => buildBuilderSchedule(cart, sectionsByCode),
    [cart, sectionsByCode],
  )
  const conflictedCodes = useMemo(
    () => conflictingCodes(conflicts),
    [conflicts],
  )
  const inCartCodes = useMemo(
    () => new Set(cart.map((item) => item.code)),
    [cart],
  )
  const activeItems = cart.filter((item) => item.enabled)
  const totalCredits = activeItems.reduce((sum, item) => sum + item.credits, 0)

  const handleAdd = (course: Course) => {
    const code = course.code || course.id
    if (inCartCodes.has(code)) return
    setCart((prev) => [...prev, cartItemFromCourse(course, prev.length % 6)])
  }

  const handleRemove = (courseId: string) => {
    setCart((prev) => prev.filter((item) => item.courseId !== courseId))
  }

  const handleToggle = (courseId: string, enabled: boolean) => {
    setCart((prev) =>
      prev.map((item) =>
        item.courseId === courseId ? { ...item, enabled } : item,
      ),
    )
  }

  const handleSectionChange = (courseId: string, sectionId: string) => {
    setCart((prev) =>
      prev.map((item) =>
        item.courseId === courseId ? { ...item, sectionId } : item,
      ),
    )
  }

  return (
    <div className="h-full overflow-y-auto p-4 md:p-6">
      <div className="mx-auto w-full max-w-[1600px] space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2.5 font-heading text-xl font-bold brand-gradient bg-clip-text text-transparent md:text-2xl">
              <CalendarClock
                className="h-6 w-6 shrink-0 text-navy"
                aria-hidden="true"
              />
              Schedule Builder
            </h2>
            <p className="mt-1 max-w-xl text-sm text-muted">
              Rancang jadwal perkuliahanmu dari katalog FTMM dan pastikan tidak
              ada kelas yang bentrok sebelum KRS dibuka.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 print:hidden">
            <p className="font-mono text-xs text-muted">
              {activeItems.length} MK aktif • {totalCredits} SKS
              {conflicts.length > 0
                ? ` • ${conflicts.length} bentrok`
                : " • Bebas bentrok"}
            </p>
            <button
              type="button"
              onClick={() => window.print()}
              className="brand-gradient inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full px-4 text-sm font-semibold text-white transition hover:brightness-105"
            >
              <Printer className="h-4 w-4" aria-hidden="true" />
              Cetak Jadwal
            </button>
          </div>
        </div>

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

        <div className="grid items-start gap-4 xl:grid-cols-[300px_minmax(0,1fr)_320px] lg:grid-cols-[280px_minmax(0,1fr)]">
          <section
            aria-labelledby="sb-cart-title"
            className="rounded-2xl border border-border bg-surface p-4 print:hidden"
          >
            <div className="mb-3 flex items-center justify-between gap-2">
              <h3
                id="sb-cart-title"
                className="flex items-center gap-2 font-heading text-base font-bold brand-gradient bg-clip-text text-transparent"
              >
                <ShoppingCart
                  className="h-4 w-4 text-navy"
                  aria-hidden="true"
                />
                Keranjang Mata Kuliah
              </h3>
              <span className="rounded-full bg-accent px-2.5 py-0.5 font-mono text-[11px] font-semibold text-navy">
                {cart.length} item
              </span>
            </div>

            {cart.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border px-4 py-8 text-center">
                <p className="text-sm font-medium text-foreground">
                  Keranjang masih kosong
                </p>
                <p className="mt-1 text-xs leading-relaxed text-muted">
                  Tambahkan mata kuliah dari katalog, lalu pilih kelas yang
                  diinginkan pada setiap item.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {cart.map((item) => (
                  <CartItemCard
                    key={item.courseId}
                    item={item}
                    sections={sectionsByCode[item.code]}
                    loading={
                      sectionsLoading && sectionsByCode[item.code] === undefined
                    }
                    conflict={conflictedCodes.has(item.code)}
                    onToggleEnabled={(enabled) =>
                      handleToggle(item.courseId, enabled)
                    }
                    onRemove={() => handleRemove(item.courseId)}
                    onSectionChange={(sectionId) =>
                      handleSectionChange(item.courseId, sectionId)
                    }
                  />
                ))}
              </div>
            )}

            <p className="mt-3 text-[11px] leading-relaxed text-muted">
              Keranjang tersimpan otomatis di perangkat ini dan hanya berlaku
              untuk akunmu.
            </p>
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
              <span className="font-mono text-[11px] text-muted">
                Senin–Jumat • 07:00–17:00
              </span>
            </div>
            <TimetableGrid
              schedule={schedule}
              days={TIMETABLE_DAYS}
              showActions={false}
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
                  className="min-h-11 cursor-pointer rounded-full border border-border bg-surface px-4 text-sm font-semibold text-foreground transition-colors hover:bg-accent"
                >
                  Coba Lagi
                </button>
              </div>
            ) : (
              <CataloguePanel
                courses={courses}
                programs={programs}
                preferredProgram={preferredProgram}
                inCartCodes={inCartCodes}
                onAdd={handleAdd}
              />
            )}
          </section>
        </div>
      </div>
    </div>
  )
}
