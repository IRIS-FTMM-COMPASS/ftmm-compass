import { jsPDF } from "jspdf"
import autoTable from "jspdf-autotable"

interface JsPdfWithAutoTable extends jsPDF {
  lastAutoTable?: { finalY?: number }
}

export interface StudyPlanPdfCourse {
  code: string
  name: string
  credits: number
  type: string
  status: string
}

export interface StudyPlanPdfSemester {
  semester: number
  courses: StudyPlanPdfCourse[]
}

export interface StudyPlanPdfInput {
  draftName: string
  studentName?: string
  programName?: string
  semesters: StudyPlanPdfSemester[]
  totalSks?: number
}

function sanitizeFilename(value: string): string {
  const cleaned = value
    .replace(/[\\/:*?"<>|]+/g, "-")
    .replace(/\s+/g, " ")
    .trim()
  return cleaned || "Rencana Studi"
}

function toRow(course: StudyPlanPdfCourse, index: number): (string | number)[] {
  return [
    index + 1,
    course.code || "-",
    course.name,
    course.credits,
    course.type || "-",
    course.status || "Direncanakan",
  ]
}

export async function exportStudyPlanPdf(
  input: StudyPlanPdfInput,
): Promise<void> {
  const doc = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" })
  const pageWidth = doc.internal.pageSize.getWidth()
  const pageHeight = doc.internal.pageSize.getHeight()
  const margin = { top: 14, left: 14, right: 14, bottom: 14 }
  const totalSks =
    input.totalSks ??
    input.semesters.reduce(
      (sum, semester) =>
        sum + semester.courses.reduce((acc, course) => acc + course.credits, 0),
      0,
    )

  doc.setFont("helvetica", "bold")
  doc.setFontSize(16)
  doc.setTextColor(36, 90, 145)
  doc.text("Rencana Studi", margin.left, 18)

  doc.setFontSize(11)
  doc.text(input.draftName || "Rencana Studi", margin.left, 25)

  doc.setFont("helvetica", "normal")
  doc.setFontSize(8.5)
  doc.setTextColor(100, 119, 137)
  doc.text(`Program Studi: ${input.programName || "-"}`, margin.left, 32)
  doc.text(`Total SKS: ${totalSks}`, pageWidth - margin.right, 32, {
    align: "right",
  })
  if (input.studentName) {
    doc.text(`Nama: ${input.studentName}`, margin.left, 37)
  }
  doc.text(
    `Dicetak: ${new Intl.DateTimeFormat("id-ID", { dateStyle: "long" }).format(
      new Date(),
    )}`,
    pageWidth - margin.right,
    37,
    { align: "right" },
  )

  doc.setDrawColor(223, 232, 239)
  doc.setLineWidth(0.3)
  doc.line(margin.left, 41, pageWidth - margin.right, 41)

  let cursorY = 48

  for (const semester of input.semesters) {
    if (cursorY > pageHeight - margin.bottom - 45) {
      doc.addPage()
      cursorY = 18
    }

    const semesterSks = semester.courses.reduce(
      (sum, course) => sum + course.credits,
      0,
    )

    doc.setFont("helvetica", "bold")
    doc.setFontSize(11)
    doc.setTextColor(36, 90, 145)
    doc.text(`Semester ${semester.semester}`, margin.left, cursorY)
    doc.setFont("helvetica", "normal")
    doc.setFontSize(8.5)
    doc.setTextColor(100, 119, 137)
    doc.text(`${semesterSks} SKS`, pageWidth - margin.right, cursorY, {
      align: "right",
    })

    const body =
      semester.courses.length > 0
        ? semester.courses.map(toRow)
        : [
            [
              {
                content: "Belum ada mata kuliah",
                colSpan: 6,
                styles: {
                  halign: "center" as const,
                  textColor: [100, 119, 137] as [number, number, number],
                },
              },
            ],
          ]

    autoTable(doc, {
      startY: cursorY + 2,
      margin,
      theme: "grid",
      showHead: "everyPage",
      styles: {
        font: "helvetica",
        fontSize: 8,
        cellPadding: 2,
        lineColor: [223, 232, 239],
        lineWidth: 0.1,
        textColor: [38, 55, 70],
      },
      headStyles: {
        fillColor: [36, 90, 145],
        textColor: [255, 255, 255],
        fontStyle: "bold",
      },
      alternateRowStyles: { fillColor: [246, 250, 252] },
      columnStyles: {
        0: { cellWidth: 10, halign: "center" },
        1: { cellWidth: 22 },
        2: { cellWidth: "auto" },
        3: { cellWidth: 12, halign: "center" },
        4: { cellWidth: 20, halign: "center" },
        5: { cellWidth: 25, halign: "center" },
      },
      head: [["No", "Kode", "Nama Mata Kuliah", "SKS", "Jenis", "Status"]],
      body,
    })

    // jspdf-autotable attaches lastAutoTable at runtime; its published types omit it.
    const tableDoc = doc as JsPdfWithAutoTable
    cursorY = (tableDoc.lastAutoTable?.finalY ?? cursorY) + 8
  }

  const pageCount = doc.getNumberOfPages()
  for (let page = 1; page <= pageCount; page += 1) {
    doc.setPage(page)
    doc.setFont("helvetica", "normal")
    doc.setFontSize(7.5)
    doc.setTextColor(100, 119, 137)
    doc.text("FTMM Compass - Rencana Studi", margin.left, pageHeight - 7)
    doc.text(
      `Halaman ${page} dari ${pageCount}`,
      pageWidth - margin.right,
      pageHeight - 7,
      { align: "right" },
    )
  }

  doc.save(`${sanitizeFilename(`Rencana Studi - ${input.draftName}`)}.pdf`)
}
