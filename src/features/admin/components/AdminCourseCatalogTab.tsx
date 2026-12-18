import CourseFinder from "@/features/course-finder/CourseFinderPage"

const EMPTY_ADDED_COURSES = new Set<string>()

export default function AdminCourseCatalogTab() {
  return (
    <CourseFinder
      onAddToPlanner={() => {}}
      addedCourseIds={EMPTY_ADDED_COURSES}
    />
  )
}
