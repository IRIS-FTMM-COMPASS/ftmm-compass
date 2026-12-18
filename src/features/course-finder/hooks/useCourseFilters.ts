import { useMemo, useState } from "react"
import {
  getProdiAbbreviation,
  isCourseOpenThisSemester,
} from "@/shared/domain/course"
import type { AcademicTerm } from "@/shared/domain/academics"
import type { Course } from "@/shared/domain/models"

type CourseTypeFilter = "all" | "Wajib" | "Pilihan"
type AvailabilityFilter = "all" | "open" | "closed"
type SemesterFilter = string

interface UseCourseFiltersArgs {
  catalogCourses: Course[]
  programs: string[]
  demandStats: Record<string, number>
  effectiveTerm: AcademicTerm | null
  minQuorum: number
}

export interface CourseFiltersReturn {
  activeProgram: string
  setActiveProgram: (value: string) => void
  availablePrograms: string[]
  courses: Course[]
  creditCounts: Record<string, number>
  searchQuery: string
  setSearchQuery: (value: string) => void
  selectedType: CourseTypeFilter
  setSelectedType: (value: CourseTypeFilter) => void
  selectedAvailability: AvailabilityFilter
  setSelectedAvailability: (value: AvailabilityFilter) => void
  selectedSemester: SemesterFilter
  setSelectedSemester: (value: SemesterFilter) => void
  selectedCredits: string
  setSelectedCredits: (value: string) => void
  selectedCategory: string
  setSelectedCategory: (value: string) => void
  filtered: Course[]
  hasActiveFilters: boolean
  handleResetFilters: () => void
}

export function useCourseFilters({
  catalogCourses,
  programs,
  demandStats,
  effectiveTerm,
  minQuorum,
}: UseCourseFiltersArgs) {
  const [searchQuery, setSearchQuery] = useState("")
  const [selectedType, setSelectedType] = useState<CourseTypeFilter>("all")
  const [selectedAvailability, setSelectedAvailability] =
    useState<AvailabilityFilter>("all")
  const [selectedSemester, setSelectedSemester] =
    useState<SemesterFilter>("all")
  const [selectedCredits, setSelectedCredits] = useState<string>("all")
  const [selectedCategory, setSelectedCategory] = useState<string>("all")
  const [activeProgram, setActiveProgram] = useState<string>("all")

  const courses = useMemo(
    () =>
      activeProgram === "all"
        ? catalogCourses
        : catalogCourses.filter((course) => course.program === activeProgram),
    [activeProgram, catalogCourses],
  )

  const availablePrograms = programs

  const creditCounts = useMemo(() => {
    const counts: Record<string, number> = { other: 0 }
    for (const item of courses) {
      const key =
        item.credits >= 1 && item.credits <= 4 ? String(item.credits) : "other"
      counts[key] = (counts[key] ?? 0) + 1
    }
    return counts
  }, [courses])

  const voteKey = (course: Course) => course.code || course.id
  const votesFor = (course: Course) => demandStats[voteKey(course)] ?? 0

  const filtered = useMemo(() => {
    const list = courses.filter((c) => {
      const q = searchQuery.toLowerCase().trim()
      const matchesSearch =
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.id.toLowerCase().includes(q) ||
        (c.code ?? "").toLowerCase().includes(q) ||
        (c.prodiAbbr ?? "").toLowerCase().includes(q) ||
        (c.program ?? "").toLowerCase().includes(q)

      const matchesProgram =
        activeProgram === "all" ||
        c.program === activeProgram ||
        Boolean(
          c.prodiAbbr && getProdiAbbreviation(activeProgram) === c.prodiAbbr,
        )

      const matchesType = selectedType === "all" || c.type === selectedType

      const isCourseOpen = isCourseOpenThisSemester(
        c,
        effectiveTerm,
        votesFor(c),
        minQuorum,
      )

      const matchesAvailability =
        selectedAvailability === "all" ||
        (selectedAvailability === "open" && isCourseOpen) ||
        (selectedAvailability === "closed" && !isCourseOpen)

      const matchesSemester =
        selectedSemester === "all" ||
        (selectedSemester === "flexible"
          ? c.semester_fixed === false
          : c.semester_fixed !== false &&
            c.semester === Number(selectedSemester))

      const matchesCredits =
        selectedCredits === "all" ||
        (selectedCredits === "2" && c.credits === 2) ||
        (selectedCredits === "3" && c.credits === 3) ||
        (selectedCredits === "4" && c.credits === 4) ||
        (selectedCredits === "1" && c.credits === 1) ||
        (selectedCredits === "other" && c.credits > 4)

      const matchesCategory =
        selectedCategory === "all" || c.category === selectedCategory

      return (
        matchesSearch &&
        matchesProgram &&
        matchesType &&
        matchesAvailability &&
        matchesSemester &&
        matchesCredits &&
        matchesCategory
      )
    })

    return list
  }, [
    courses,
    searchQuery,
    activeProgram,
    selectedType,
    selectedAvailability,
    selectedSemester,
    selectedCredits,
    selectedCategory,
    demandStats,
    effectiveTerm,
    minQuorum,
  ])

  const hasActiveFilters =
    searchQuery.trim() !== "" ||
    activeProgram !== "all" ||
    selectedType !== "all" ||
    selectedAvailability !== "all" ||
    selectedSemester !== "all" ||
    selectedCredits !== "all" ||
    selectedCategory !== "all"

  const handleResetFilters = () => {
    setSearchQuery("")
    setActiveProgram("all")
    setSelectedType("all")
    setSelectedAvailability("all")
    setSelectedSemester("all")
    setSelectedCredits("all")
    setSelectedCategory("all")
  }

  return {
    activeProgram,
    setActiveProgram,
    availablePrograms,
    courses,
    creditCounts,
    searchQuery,
    setSearchQuery,
    selectedType,
    setSelectedType,
    selectedAvailability,
    setSelectedAvailability,
    selectedSemester,
    setSelectedSemester,
    selectedCredits,
    setSelectedCredits,
    selectedCategory,
    setSelectedCategory,
    filtered,
    hasActiveFilters,
    handleResetFilters,
  }
}
