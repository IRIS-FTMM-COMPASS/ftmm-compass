import { CheckCircle2, Clock, AlertCircle } from "lucide-react"
import { Course } from "@/shared/domain/models"
import {
  findCourseByNameOrCode,
  findUnlockedCourses,
} from "@/shared/domain/course"

export interface PrerequisiteDiagramProps {
  course: Course
  catalog: Course[]
  onSelectCourse?: (targetCourse: Course) => void
}

interface DiagramNodeItem {
  id: string
  code?: string
  name: string
  courseObj?: Course
}

type NodeKind = "inbound" | "current" | "outbound"

const NODE_STYLE: Record<
  NodeKind,
  {
    fill: string
    stroke: string
    codeFill: string
    nameFill: string
    subFill: string
  }
> = {
  inbound: {
    fill: "var(--color-cyan-100)",
    stroke: "var(--color-blue-500)",
    codeFill: "var(--color-navy)",
    nameFill: "var(--color-foreground)",
    subFill: "var(--color-gray-600)",
  },
  current: {
    fill: "var(--color-blue-600)",
    stroke: "var(--color-blue-600)",
    codeFill: "var(--color-cyan-100)",
    nameFill: "var(--color-primary-foreground)",
    subFill: "var(--color-cyan-100)",
  },
  outbound: {
    fill: "var(--color-blue-50)",
    stroke: "var(--color-blue-500)",
    codeFill: "var(--color-navy)",
    nameFill: "var(--color-foreground)",
    subFill: "var(--color-gray-600)",
  },
}

export default function PrerequisiteDiagram({
  course,
  catalog,
  onSelectCourse,
}: PrerequisiteDiagramProps) {
  const allPrereqs = course.prerequisites || []
  const coursePrereqs = allPrereqs.filter((p) => !p.isAdministrative)
  const adminPrereqs = allPrereqs.filter((p) => p.isAdministrative)

  const inboundNodes: DiagramNodeItem[] = coursePrereqs.map((p) => {
    const matched = findCourseByNameOrCode(p.name, catalog, course.program)
    return {
      id: matched?.id || p.id,
      code: matched?.code,
      name: matched?.name || p.name,
      courseObj: matched,
    }
  })

  const outboundNodes: DiagramNodeItem[] = findUnlockedCourses(
    course,
    catalog,
  ).map((c) => ({
    id: c.id,
    code: c.code,
    name: c.name,
    courseObj: c,
  }))

  const hasInbound = inboundNodes.length > 0
  const hasOutbound = outboundNodes.length > 0

  if (!hasInbound && !hasOutbound) {
    if (adminPrereqs.length > 0) {
      return (
        <div className="bg-card rounded-xl p-6 text-center border border-border">
          <div className="w-12 h-12 rounded-full bg-teal-100 flex items-center justify-center mx-auto mb-3">
            <Clock className="w-6 h-6 text-teal-700" />
          </div>
          <p className="text-base font-bold text-navy">
            Syarat Akademik Administratif
          </p>
          <p className="text-sm text-foreground/80 mt-1.5 max-w-md mx-auto">
            Mata kuliah ini tidak memiliki prasyarat mata kuliah langsung,
            melainkan syarat kelayakan akademik:
          </p>
          <div className="flex flex-wrap justify-center gap-2 mt-3">
            {adminPrereqs.map((a) => (
              <span
                key={a.id}
                className="px-3 py-1 bg-info-bg text-navy font-semibold text-xs rounded-full border border-blue-500/40"
              >
                {a.name}
              </span>
            ))}
          </div>
        </div>
      )
    }

    return (
      <div className="bg-card border border-border rounded-xl p-6 text-center">
        <div className="w-12 h-12 rounded-full bg-info-bg flex items-center justify-center mx-auto mb-3">
          <CheckCircle2 className="w-6 h-6 text-navy" />
        </div>
        <p className="text-base font-bold text-navy">Mata Kuliah Mandiri</p>
        <p className="text-sm text-muted mt-1">
          Mata kuliah ini dapat langsung diambil dan tidak menjadi prasyarat
          bagi mata kuliah lain.
        </p>
      </div>
    )
  }

  const NODE_W = 224
  const NODE_H = 76
  const COL_GAP = 84
  const ROW_GAP = 18
  const PAD = 28
  const CTRL = 44

  const inboundCol = hasInbound ? 0 : -1
  const currentCol = hasInbound ? 1 : 0
  const outboundCol = hasOutbound ? currentCol + 1 : -1
  const numCols = outboundCol >= 0 ? outboundCol + 1 : currentCol + 1

  const maxPerCol = Math.max(inboundNodes.length, outboundNodes.length, 1)

  const svgWidth = numCols * NODE_W + (numCols - 1) * COL_GAP + PAD * 2

  const svgHeight = maxPerCol * NODE_H + (maxPerCol - 1) * ROW_GAP + PAD * 2

  const colX = (col: number): number => PAD + col * (NODE_W + COL_GAP)

  const rowY = (index: number, total: number): number => {
    const contentH = total * NODE_H + (total - 1) * ROW_GAP
    const startY = (svgHeight - contentH) / 2
    return startY + index * (NODE_H + ROW_GAP)
  }

  const currentX = colX(currentCol)
  const currentY = rowY(0, 1)
  const currentCenterY = currentY + NODE_H / 2

  const renderNode = (
    node: DiagramNodeItem,
    x: number,
    y: number,
    kind: NodeKind,
    subLabel: string,
  ) => {
    const style = NODE_STYLE[kind]
    const clickable =
      kind !== "current" && Boolean(node.courseObj && onSelectCourse)

    return (
      <g
        key={`${kind}-${node.id}`}
        onClick={() => {
          if (clickable && node.courseObj) onSelectCourse?.(node.courseObj)
        }}
        className={clickable ? "cursor-pointer group" : ""}
      >
        <rect
          x={x}
          y={y}
          width={NODE_W}
          height={NODE_H}
          rx="10"
          fill={style.fill}
          stroke={style.stroke}
          strokeWidth="1.5"
          className={
            clickable
              ? "transition-colors group-hover:stroke-primary group-hover:stroke-2"
              : undefined
          }
        />
        {node.code && (
          <text
            x={x + NODE_W / 2}
            y={y + 24}
            textAnchor="middle"
            fontSize="11"
            fontWeight="700"
            letterSpacing="0.5"
            fill={style.codeFill}
            fontFamily="JetBrains Mono, monospace"
          >
            {node.code}
          </text>
        )}
        <text
          x={x + NODE_W / 2}
          y={node.code ? y + 48 : y + 42}
          textAnchor="middle"
          fontSize="13.5"
          fontWeight="600"
          fill={style.nameFill}
        >
          {node.name.length > 26 ? node.name.slice(0, 26) + "…" : node.name}
        </text>
        <text
          x={x + NODE_W / 2}
          y={node.code ? y + 65 : y + 62}
          textAnchor="middle"
          fontSize="10.5"
          fontWeight="500"
          fill={style.subFill}
        >
          {subLabel}
        </text>
      </g>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted pb-1">
        <div className="flex flex-wrap items-center gap-3">
          {hasInbound && (
            <span className="flex items-center gap-1.5 font-medium">
              <span className="w-3 h-3 rounded bg-cyan-100 border border-blue-500" />
              Prasyarat Diperlukan
            </span>
          )}
          <span className="flex items-center gap-1.5 font-medium">
            <span className="w-3 h-3 rounded bg-blue-600 border border-blue-600" />
            Matkul Aktif
          </span>
          {hasOutbound && (
            <span className="flex items-center gap-1.5 font-medium">
              <span className="w-3 h-3 rounded bg-blue-50 border border-blue-500" />
              Membuka Matkul Lanjutan
            </span>
          )}
        </div>
        <span className="text-[11px] text-muted">
          Tip: Klik kotak mata kuliah untuk melihat detailnya
        </span>
      </div>

      <div className="overflow-x-auto py-2">
        <svg
          viewBox={`0 0 ${svgWidth} ${svgHeight}`}
          className="mx-auto block h-auto w-full"
          style={{
            fontFamily: "'Plus Jakarta Sans', sans-serif",
            maxWidth: svgWidth * 1.35,
            minWidth: Math.min(svgWidth, 620),
          }}
        >
          <defs>
            <marker
              id={`arrow-right-${course.id}`}
              markerWidth="7"
              markerHeight="6"
              refX="6"
              refY="3"
              orient="auto"
            >
              <polygon points="0 0, 7 3, 0 6" fill="var(--color-blue-500)" />
            </marker>
          </defs>

          {hasInbound &&
            inboundNodes.map((node, i) => {
              const x1 = colX(inboundCol) + NODE_W
              const y1 = rowY(i, inboundNodes.length) + NODE_H / 2
              const x2 = currentX
              const y2 = currentCenterY

              return (
                <path
                  key={`edge-inbound-${node.id}`}
                  d={`M${x1},${y1} C${x1 + CTRL},${y1} ${x2 - CTRL},${y2} ${x2},${y2}`}
                  stroke="var(--color-blue-500)"
                  strokeWidth="2"
                  fill="none"
                  markerEnd={`url(#arrow-right-${course.id})`}
                />
              )
            })}

          {hasOutbound &&
            outboundNodes.map((node, i) => {
              const x1 = currentX + NODE_W
              const y1 = currentCenterY
              const x2 = colX(outboundCol)
              const y2 = rowY(i, outboundNodes.length) + NODE_H / 2

              return (
                <path
                  key={`edge-outbound-${node.id}`}
                  d={`M${x1},${y1} C${x1 + CTRL},${y1} ${x2 - CTRL},${y2} ${x2},${y2}`}
                  stroke="var(--color-blue-500)"
                  strokeWidth="2"
                  fill="none"
                  markerEnd={`url(#arrow-right-${course.id})`}
                />
              )
            })}

          {hasInbound &&
            inboundNodes.map((node, i) =>
              renderNode(
                node,
                colX(inboundCol),
                rowY(i, inboundNodes.length),
                "inbound",
                node.courseObj && onSelectCourse
                  ? "Prasyarat, klik detail"
                  : "Prasyarat",
              ),
            )}

          {renderNode(
            {
              id: course.id,
              code: course.code ?? course.id,
              name: course.name,
            },
            currentX,
            currentY,
            "current",
            "Mata Kuliah Ini",
          )}

          {hasOutbound &&
            outboundNodes.map((node, i) =>
              renderNode(
                node,
                colX(outboundCol),
                rowY(i, outboundNodes.length),
                "outbound",
                node.courseObj && onSelectCourse
                  ? "Membuka Matkul, klik"
                  : "Membuka Matkul",
              ),
            )}
        </svg>
      </div>

      {adminPrereqs.length > 0 && (
        <div className="flex items-center gap-2.5 p-3 bg-warning/10 border border-warning/30 rounded-xl text-xs text-warning max-w-xl mx-auto">
          <AlertCircle className="w-4 h-4 text-warning flex-shrink-0" />
          <div>
            <strong>Persyaratan Akademik Tambahan:</strong>{" "}
            {adminPrereqs.map((a) => a.name).join("; ")}
          </div>
        </div>
      )}
    </div>
  )
}
