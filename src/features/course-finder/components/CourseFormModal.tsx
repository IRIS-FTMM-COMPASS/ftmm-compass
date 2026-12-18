import { useState, useEffect } from "react"
import { X, BookPlus, Edit3, AlertCircle, Loader2 } from "lucide-react"
import { Course } from "@/shared/domain/models"
import { apiErrorMessage, apiFetch } from "@/shared/api/client"
import { termOfSemester } from "@/shared/domain/academics"
import { normalizeCourse } from "@/shared/domain/course"
import ModalShell from "@/shared/ui/course/ModalShell"
import { useDiscardGuard } from "@/shared/hooks/useDiscardGuard"

interface CourseFormModalProps {
  isOpen: boolean
  onClose: () => void
  onSuccess: (course: Course) => void
  initialCourse?: Course | null
  availablePrograms: string[]
}

function normalizeSavedCourse(raw: Course, program: string): Course {
  return normalizeCourse({
    code: raw.code ?? raw.id,

    fallbackId: raw.id,

    name: raw.name,

    credits: raw.credits,

    semester: raw.semester,

    semester_fixed: raw.semester_fixed,

    type: raw.type,

    parity: raw.parity,

    desc: raw.desc,

    program: raw.program || program,

    prerequisites: raw.prerequisites,

    is_active: raw.is_active,

    course_scope: raw.course_scope,
  })
}

export default function CourseFormModal({
  isOpen,

  onClose,

  onSuccess,

  initialCourse,

  availablePrograms,
}: CourseFormModalProps) {
  const isEdit = Boolean(initialCourse)
  const flexibleSemester = Boolean(
    isEdit && initialCourse?.semester_fixed === false,
  )

  const [code, setCode] = useState("")

  const [name, setName] = useState("")

  const [program, setProgram] = useState("")

  const [credits, setCredits] = useState(3)

  const [semester, setSemester] = useState(1)

  const [term, setTerm] = useState<"ganjil" | "genap">("ganjil")

  const [type, setType] = useState<"Wajib" | "Pilihan">("Pilihan")

  const [desc, setDesc] = useState("")

  const [lecturer, setLecturer] = useState("")

  const [prereqInput, setPrereqInput] = useState("")

  const [isLoading, setIsLoading] = useState(false)

  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const [initialSnapshot, setInitialSnapshot] = useState("")

  useEffect(() => {
    const seeded = initialCourse
      ? {
          code: initialCourse.code || initialCourse.id || "",
          name: initialCourse.name || "",
          program: initialCourse.program || availablePrograms[0] || "",
          credits: initialCourse.credits || 3,
          semester: initialCourse.semester || 1,
          term: (initialCourse.parity === "even" ? "genap" : "ganjil") as
            | "ganjil"
            | "genap",
          type: (initialCourse.type === "Wajib" ? "Wajib" : "Pilihan") as
            | "Wajib"
            | "Pilihan",
          desc: initialCourse.desc || "",
          lecturer: initialCourse.lecturer || "",
          prereqInput:
            initialCourse.prerequisites
              ?.map((prereq) => prereq.id || prereq.name)
              .join(", ") || "",
        }
      : {
          code: "",
          name: "",
          program: availablePrograms[0] || "",
          credits: 3,
          semester: 1,
          term: "ganjil" as "ganjil" | "genap",
          type: "Pilihan" as "Wajib" | "Pilihan",
          desc: "",
          lecturer: "",
          prereqInput: "",
        }

    setCode(seeded.code)
    setName(seeded.name)
    setProgram(seeded.program)
    setCredits(seeded.credits)
    setSemester(seeded.semester)
    setTerm(seeded.term)
    setType(seeded.type)
    setDesc(seeded.desc)
    setLecturer(seeded.lecturer)
    setPrereqInput(seeded.prereqInput)
    setInitialSnapshot(JSON.stringify(seeded))

    setErrorMessage(null)
  }, [initialCourse, isOpen, availablePrograms])

  const currentSnapshot = JSON.stringify({
    code,
    name,
    program,
    credits,
    semester,
    term,
    type,
    desc,
    lecturer,
    prereqInput,
  })

  const { requestClose, discardDialog } = useDiscardGuard({
    dirty:
      initialSnapshot !== "" &&
      currentSnapshot !== initialSnapshot &&
      !isLoading,
    onClose,
  })

  if (!isOpen) return null

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    setIsLoading(true)

    setErrorMessage(null)

    const prereqs = prereqInput

      .split(",")

      .map((s) => s.trim())

      .filter(Boolean)

    try {
      if (isEdit && initialCourse) {
        const payload = {
          course_code: code.trim().toUpperCase(),

          course_name: name.trim(),

          program_name: program,

          credits,

          ...(flexibleSemester ? {} : { recommended_semester: semester, term }),

          course_type: type,

          description: desc,

          lecturer: lecturer.trim(),

          prerequisites: prereqs,
        }

        const courseId = initialCourse.code || initialCourse.id

        const saved = await apiFetch<Course>(
          `/api/v1/admin/courses/${encodeURIComponent(courseId)}`,

          { method: "PUT", body: payload, auth: true },
        )

        onSuccess(normalizeSavedCourse(saved, program))

        onClose()
      } else {
        const payload = {
          course_code: code.trim().toUpperCase(),

          course_name: name.trim(),

          program_name: program,

          credits,

          recommended_semester: semester,

          term,

          course_type: type,

          description: desc,

          lecturer: lecturer.trim(),

          prerequisites: prereqs,
        }

        const created = await apiFetch<Course>("/api/v1/admin/courses", {
          method: "POST",

          body: payload,

          auth: true,
        })

        onSuccess(normalizeSavedCourse(created, program))

        onClose()
      }
    } catch (err: unknown) {
      setErrorMessage(apiErrorMessage(err, "Terjadi kesalahan pada server"))
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <>
      <ModalShell
        onClose={requestClose}
        labelledBy="course-modal-title"
        overlayClassName="bg-black/60 backdrop-blur-xs animate-in fade-in duration-200"
        panelClassName="bg-surface rounded-2xl border border-border shadow-2xl max-w-xl w-full p-6 space-y-4 animate-in zoom-in-95 duration-200 max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between border-b border-border pb-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-teal-100 text-navy">
              {isEdit ? (
                <Edit3 className="w-5 h-5 text-navy" />
              ) : (
                <BookPlus className="w-5 h-5 text-navy" />
              )}
            </div>
            <div>
              <h3
                id="course-modal-title"
                className="font-heading font-bold text-lg brand-gradient bg-clip-text text-transparent"
              >
                {isEdit ? "Ubah Mata Kuliah" : "Tambah Mata Kuliah Baru"}
              </h3>
              <p className="text-xs text-muted">
                {isEdit
                  ? `Perbarui metadata mata kuliah ${initialCourse?.code}`
                  : "Daftarkan mata kuliah baru ke dalam master kurikulum prodi"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={requestClose}
            aria-label="Tutup formulir"
            className="inline-flex min-h-9 min-w-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted transition-colors hover:bg-accent hover:text-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {errorMessage && (
          <div className="p-3 rounded-xl bg-orange/10 border border-orange/30 text-orange text-xs flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-orange flex-shrink-0 mt-0.5" />
            <span>{errorMessage}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label
                htmlFor="course-code"
                className="block text-xs font-semibold text-navy"
              >
                Kode MK *
              </label>
              <input
                id="course-code"
                type="text"
                required
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="TSD401"
                className="w-full h-10 px-3 rounded-xl border border-border bg-background text-sm font-mono uppercase text-foreground focus:border-blue-700 focus:ring-1 focus:ring-blue-700 outline-hidden transition-colors"
              />
            </div>

            <div className="sm:col-span-2 space-y-1">
              <label
                htmlFor="course-name"
                className="block text-xs font-semibold text-navy"
              >
                Nama Mata Kuliah *
              </label>
              <input
                id="course-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Pengenalan Pemrosesan Teks"
                className="w-full h-10 px-3 rounded-xl border border-border bg-background text-sm text-foreground focus:border-blue-700 focus:ring-1 focus:ring-blue-700 outline-hidden transition-colors"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label
                htmlFor="course-program"
                className="block text-xs font-semibold text-navy"
              >
                Program Studi
              </label>
              <select
                id="course-program"
                value={program}
                onChange={(e) => setProgram(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-border bg-background text-sm text-foreground focus:border-blue-700 focus:ring-1 focus:ring-blue-700 outline-hidden transition-colors"
              >
                {availablePrograms

                  .filter((p) => p !== "all")

                  .map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <label
                  htmlFor="course-credits"
                  className="block text-xs font-semibold text-navy"
                >
                  Bobot SKS
                </label>
                <select
                  id="course-credits"
                  value={credits}
                  onChange={(e) => setCredits(Number(e.target.value))}
                  className="w-full h-10 px-3 rounded-xl border border-border bg-background text-sm text-foreground focus:border-blue-700 focus:ring-1 focus:ring-blue-700 outline-hidden transition-colors"
                >
                  {[1, 2, 3, 4, 6].map((cr) => (
                    <option key={cr} value={cr}>
                      {cr} SKS
                    </option>
                  ))}
                </select>
              </div>

              {flexibleSemester ? (
                <div className="space-y-1">
                  <span className="block text-xs font-semibold text-navy">
                    Semester
                  </span>
                  <p className="flex h-10 items-center rounded-xl border border-border bg-background px-3 text-sm text-muted">
                    Semester fleksibel (tanpa semester tetap)
                  </p>
                </div>
              ) : (
                <div className="space-y-1">
                  <label
                    htmlFor="course-sem"
                    className="block text-xs font-semibold text-navy"
                  >
                    Semester
                  </label>
                  <select
                    id="course-sem"
                    value={semester}
                    onChange={(e) => {
                      const s = Number(e.target.value)

                      setSemester(s)

                      setTerm(termOfSemester(s))
                    }}
                    className="w-full h-10 px-3 rounded-xl border border-border bg-background text-sm text-foreground focus:border-blue-700 focus:ring-1 focus:ring-blue-700 outline-hidden transition-colors"
                  >
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                      <option key={s} value={s}>
                        Semester {s}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {!flexibleSemester && (
              <div className="space-y-1">
                <label
                  htmlFor="course-term"
                  className="block text-xs font-semibold text-navy"
                >
                  Term / Paritas
                </label>
                <select
                  id="course-term"
                  value={term}
                  onChange={(e) =>
                    setTerm(e.target.value as "ganjil" | "genap")
                  }
                  className="w-full h-10 px-3 rounded-xl border border-border bg-background text-sm text-foreground focus:border-blue-700 focus:ring-1 focus:ring-blue-700 outline-hidden transition-colors"
                >
                  <option value="ganjil">Ganjil (Odd)</option>
                  <option value="genap">Genap (Even)</option>
                </select>
              </div>
            )}

            <div className="space-y-1">
              <label
                htmlFor="course-type"
                className="block text-xs font-semibold text-navy"
              >
                Sifat Mata Kuliah
              </label>
              <select
                id="course-type"
                value={type}
                onChange={(e) => setType(e.target.value as "Wajib" | "Pilihan")}
                className="w-full h-10 px-3 rounded-xl border border-border bg-background text-sm text-foreground focus:border-blue-700 focus:ring-1 focus:ring-blue-700 outline-hidden transition-colors"
              >
                <option value="Wajib">Wajib (Compulsory)</option>
                <option value="Pilihan">Pilihan (Elective)</option>
              </select>
            </div>
          </div>

          <div className="space-y-1">
            <label
              htmlFor="course-prereqs"
              className="block text-xs font-semibold text-navy"
            >
              Prasyarat (Pisahkan dengan koma)
            </label>
            <input
              id="course-prereqs"
              type="text"
              value={prereqInput}
              onChange={(e) => setPrereqInput(e.target.value)}
              placeholder="Contoh: Matematika I, Dasar Pemrograman"
              className="w-full h-10 px-3 rounded-xl border border-border bg-background text-sm text-foreground focus:border-blue-700 focus:ring-1 focus:ring-blue-700 outline-hidden transition-colors"
            />
          </div>
          <div className="space-y-1">
            <label
              htmlFor="course-lecturer"
              className="block text-xs font-semibold text-navy"
            >
              Dosen Pengampu / PJMK
            </label>
            <input
              id="course-lecturer"
              type="text"
              value={lecturer}
              onChange={(e) => setLecturer(e.target.value)}
              placeholder="Contoh: Nama Dosen, S.T., M.T."
              className="w-full h-10 px-3 rounded-xl border border-border bg-background text-sm text-foreground focus:border-blue-700 focus:ring-1 focus:ring-blue-700 outline-hidden transition-colors"
            />
          </div>

          <div className="space-y-1">
            <label
              htmlFor="course-desc"
              className="block text-xs font-semibold text-navy"
            >
              Deskripsi Silabus / CPMK
            </label>
            <textarea
              id="course-desc"
              rows={3}
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
              placeholder="Jelaskan ringkasan materi, capaian pembelajaran lulusan, atau topik utama..."
              className="w-full p-3 rounded-xl border border-border bg-background text-sm text-foreground focus:border-blue-700 focus:ring-1 focus:ring-blue-700 outline-hidden transition-colors resize-none"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-border">
            <button
              type="button"
              onClick={requestClose}
              disabled={isLoading}
              className="px-4 py-2 rounded-xl border border-border text-xs font-semibold text-navy transition-colors hover:border-danger/40 hover:bg-danger-bg hover:text-danger cursor-pointer disabled:opacity-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isLoading || !code.trim() || !name.trim()}
              className="px-5 py-2 rounded-xl bg-navy-light text-white text-xs font-semibold hover:bg-navy transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {isLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>
                {isEdit ? "Simpan perubahan" : "Tambahkan mata kuliah"}
              </span>
            </button>
          </div>
        </form>
      </ModalShell>
      {discardDialog}
    </>
  )
}
