import { jsPDF } from "jspdf"
import type { ScheduleItem } from "@/shared/domain/models"

const DAYS = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat"] as const

const PDF_COLOR_STYLES = [
  { fill: [221, 241, 249], stroke: [112, 200, 233], text: [36, 90, 145] },
  { fill: [237, 244, 248], stroke: [157, 180, 198], text: [38, 55, 70] },
  { fill: [226, 238, 248], stroke: [36, 90, 145], text: [36, 90, 145] },
  { fill: [221, 247, 242], stroke: [34, 184, 167], text: [15, 118, 110] },
  { fill: [221, 241, 249], stroke: [88, 190, 226], text: [36, 90, 145] },
  { fill: [220, 252, 231], stroke: [34, 197, 94], text: [22, 101, 52] },
] as const

export interface SchedulePdfCartItem {
  code: string
  colorIndex: number
  credits?: number
}

export interface SchedulePdfInput {
  draftName: string
  schedule: ScheduleItem[]
  cart: SchedulePdfCartItem[]
}

interface Segment {
  item: ScheduleItem
  start: number
  end: number
  lane: number
  lanes: number
  colorIndex: number
}

function sanitizeFilename(value: string): string {
  const cleaned = value
    .replace(/[\\/:*?"<>|]+/g, "-")
    .replace(/\s+/g, " ")
    .trim()
  return cleaned || "Jadwal Kuliah"
}

function clockLabel(hours: number): string {
  const totalMinutes = Math.round(hours * 60)
  const hour = Math.floor(totalMinutes / 60)
  const minute = totalMinutes % 60
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`
}

function assignLanes(segments: Segment[]): Segment[] {
  const sorted = [...segments].sort(
    (a, b) => a.start - b.start || a.end - b.end,
  )
  const clusters: Segment[][] = []
  for (const segment of sorted) {
    const last = clusters[clusters.length - 1]
    const lastEnd = last
      ? Math.max(...last.map((entry) => entry.end))
      : -Infinity
    if (!last || segment.start >= lastEnd - 0.001) {
      clusters.push([segment])
    } else {
      last.push(segment)
    }
  }
  for (const cluster of clusters) {
    const laneEnds: number[] = []
    for (const segment of cluster) {
      let lane = laneEnds.findIndex((end) => end <= segment.start + 0.001)
      if (lane === -1) {
        lane = laneEnds.length
        laneEnds.push(segment.end)
      } else {
        laneEnds[lane] = segment.end
      }
      segment.lane = lane
    }
    for (const segment of cluster) {
      segment.lanes = laneEnds.length
    }
  }
  return sorted
}

export async function exportSchedulePdf(
  input: SchedulePdfInput,
): Promise<void> {
  const doc = new jsPDF({ unit: "mm", format: "a4", orientation: "landscape" })

  const pageWidth = doc.internal.pageSize.getWidth()
  const pageHeight = doc.internal.pageSize.getHeight()
  const marginX = 12
  const gridTop = 38
  const gridBottom = 198
  const timeWidth = 16
  const gridLeft = marginX
  const gridRight = pageWidth - marginX
  const gridWidth = gridRight - gridLeft
  const dayWidth = (gridWidth - timeWidth) / DAYS.length
  const headerHeight = 9
  const bodyTop = gridTop + headerHeight
  const bodyBottom = gridBottom
  const bodyHeight = bodyBottom - bodyTop

  const totalSks = input.cart.reduce(
    (sum, item) => sum + (item.credits ?? 0),
    0,
  )
  const activeCourses = new Set(input.schedule.map((item) => item.code)).size

  doc.setFont("helvetica", "bold")
  doc.setFontSize(16)
  doc.setTextColor(36, 90, 145)
  doc.text("Jadwal Kuliah", marginX, 16)

  doc.setFontSize(10.5)
  doc.text(input.draftName || "Jadwal Semester", marginX, 23)

  doc.setFont("helvetica", "normal")
  doc.setFontSize(8)
  doc.setTextColor(100, 119, 137)
  doc.text(`Mata kuliah: ${activeCourses}`, pageWidth - marginX, 16, {
    align: "right",
  })
  doc.text(
    `Dicetak: ${new Intl.DateTimeFormat("id-ID", { dateStyle: "long" }).format(
      new Date(),
    )}`,
    pageWidth - marginX,
    22,
    { align: "right" },
  )

  doc.setDrawColor(223, 232, 239)
  doc.setLineWidth(0.3)
  doc.line(marginX, 29, pageWidth - marginX, 29)

  const timedItems = input.schedule.filter(
    (item) =>
      DAYS.includes(item.day as (typeof DAYS)[number]) &&
      Number.isFinite(item.start) &&
      Number.isFinite(item.duration) &&
      item.duration > 0,
  )
  const starts = timedItems.map((item) => item.start)
  const ends = timedItems.map((item) => item.start + item.duration)
  const earliest = starts.length ? Math.min(...starts) : 7
  const latest = ends.length ? Math.max(...ends) : 17
  const startHour = Math.max(0, Math.floor(Math.min(7, earliest)))
  const endHour = Math.min(24, Math.ceil(Math.max(17, latest)))
  const hourCount = Math.max(1, endHour - startHour)
  const hourHeight = bodyHeight / hourCount

  doc.setFillColor(246, 250, 252)
  doc.setDrawColor(223, 232, 239)
  doc.setLineWidth(0.2)
  doc.rect(gridLeft, gridTop, gridWidth, headerHeight, "FD")

  doc.setFont("helvetica", "bold")
  doc.setFontSize(8)
  doc.setTextColor(36, 90, 145)
  doc.text("Pukul", gridLeft + timeWidth / 2, gridTop + 5.8, {
    align: "center",
  })
  DAYS.forEach((day, index) => {
    doc.text(
      day,
      gridLeft + timeWidth + dayWidth * index + dayWidth / 2,
      gridTop + 5.8,
      { align: "center" },
    )
  })

  doc.setFont("helvetica", "normal")
  doc.setFontSize(6.5)
  doc.setTextColor(100, 119, 137)
  for (let slot = 0; slot <= hourCount; slot += 1) {
    const y = bodyTop + slot * hourHeight
    doc.setDrawColor(223, 232, 239)
    doc.setLineWidth(0.15)
    doc.line(gridLeft, y, gridRight, y)
    const labelY = slot === hourCount ? y - 1.2 : y + 2.3
    doc.text(clockLabel(startHour + slot), gridLeft + timeWidth - 1.5, labelY, {
      align: "right",
    })
  }

  doc.setDrawColor(223, 232, 239)
  doc.setLineWidth(0.2)
  doc.line(gridLeft, gridTop, gridLeft, bodyBottom)
  doc.line(gridLeft + timeWidth, gridTop, gridLeft + timeWidth, bodyBottom)
  for (let index = 0; index <= DAYS.length; index += 1) {
    const x = gridLeft + timeWidth + dayWidth * index
    doc.line(x, gridTop, x, bodyBottom)
  }

  const colorByCode = new Map(
    input.cart.map((item) => [item.code, item.colorIndex] as const),
  )

  const segmentsByDay = new Map<string, Segment[]>()
  for (const day of DAYS) {
    const segments = timedItems
      .filter((item) => item.day === day)
      .map((item) => ({
        item,
        start: item.start,
        end: item.start + item.duration,
        lane: 0,
        lanes: 1,
        colorIndex: colorByCode.get(item.code) ?? 0,
      }))
    segmentsByDay.set(day, assignLanes(segments))
  }

  for (const day of DAYS) {
    const dayIndex = DAYS.indexOf(day)
    const dayLeft = gridLeft + timeWidth + dayIndex * dayWidth
    const segments = segmentsByDay.get(day) ?? []
    for (const segment of segments) {
      const color =
        PDF_COLOR_STYLES[
          ((segment.colorIndex % PDF_COLOR_STYLES.length) +
            PDF_COLOR_STYLES.length) %
            PDF_COLOR_STYLES.length
        ]
      const laneWidth = (dayWidth - 2) / segment.lanes
      const x = dayLeft + 1 + segment.lane * laneWidth + 0.4
      const width = Math.max(4, laneWidth - 0.8)
      const rawTop = bodyTop + (segment.start - startHour) * hourHeight
      const rawHeight = (segment.end - segment.start) * hourHeight
      const y = rawTop + 0.6
      const height = Math.max(
        4,
        Math.min(rawHeight - 1.2, bodyBottom - y - 0.4),
      )

      doc.setFillColor(color.fill[0], color.fill[1], color.fill[2])
      if (segment.item.conflict) {
        doc.setDrawColor(220, 38, 38)
        doc.setLineWidth(0.45)
      } else {
        doc.setDrawColor(color.stroke[0], color.stroke[1], color.stroke[2])
        doc.setLineWidth(0.2)
      }
      doc.roundedRect(x, y, width, height, 1, 1, "FD")

      const textColor = color.text
      let textY = y + 2.4
      const canDraw = (nextY: number) => nextY <= y + height - 0.7

      doc.setFont("helvetica", "bold")
      doc.setFontSize(6.2)
      doc.setTextColor(textColor[0], textColor[1], textColor[2])
      const heading = segment.item.sectionCode
        ? `${segment.item.code} - ${segment.item.sectionCode}`
        : segment.item.code
      const headingLines = doc.splitTextToSize(heading, width - 1.4) as string[]
      if (canDraw(textY)) {
        doc.text(headingLines[0] ?? heading, x + 1, textY)
        textY += 2.35
      }

      doc.setFont("helvetica", "normal")
      doc.setFontSize(5.7)
      const nameLines = doc.splitTextToSize(
        segment.item.course,
        width - 1.4,
      ) as string[]
      const maxNameLines = Math.max(0, Math.floor((height - 6) / 2.25))
      for (const line of nameLines.slice(0, Math.min(2, maxNameLines))) {
        if (!canDraw(textY)) break
        doc.text(line, x + 1, textY)
        textY += 2.25
      }

      if (segment.item.room && height >= 8.5 && canDraw(textY)) {
        doc.setFontSize(5.2)
        const roomLines = doc.splitTextToSize(
          segment.item.room,
          width - 1.4,
        ) as string[]
        doc.text(roomLines[0] ?? segment.item.room, x + 1, textY)
        textY += 2.1
      }

      if (height >= 11.5 && canDraw(textY)) {
        doc.setFont("helvetica", "normal")
        doc.setFontSize(5.2)
        doc.setTextColor(textColor[0], textColor[1], textColor[2])
        doc.text(
          `${clockLabel(segment.start)}-${clockLabel(segment.end)}`,
          x + 1,
          textY,
        )
      }
    }
  }

  if (timedItems.length === 0) {
    doc.setFont("helvetica", "normal")
    doc.setFontSize(10)
    doc.setTextColor(100, 119, 137)
    doc.text(
      "Belum ada mata kuliah yang dijadwalkan.",
      gridLeft + timeWidth + (gridWidth - timeWidth) / 2,
      bodyTop + bodyHeight / 2,
      { align: "center" },
    )
  }

  doc.setFont("helvetica", "normal")
  doc.setFontSize(7)
  doc.setTextColor(100, 119, 137)
  doc.text("FTMM Compass - Papan Jadwal", marginX, pageHeight - 6)
  doc.text(`Total ${totalSks} SKS`, pageWidth - marginX, pageHeight - 6, {
    align: "right",
  })

  doc.save(`${sanitizeFilename(`Jadwal Kuliah - ${input.draftName}`)}.pdf`)
}
