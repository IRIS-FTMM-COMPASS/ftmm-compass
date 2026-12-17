import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"
import StatusLabel, { type StatusLabelVariant } from "@/shared/ui/StatusLabel"

const EXPECTED: Record<StatusLabelVariant, string> = {
  qualified: "bg-teal-700",
  success: "bg-success-bg",
  warning: "bg-warning-bg",
  danger: "bg-danger-bg",
  info: "bg-info-bg",
  neutral: "bg-neutral-bg",
  teal: "bg-teal-100",
}

describe("StatusLabel", () => {
  it.each(Object.entries(EXPECTED))(
    "renders the %s variant with its token class",
    (variant, className) => {
      const html = renderToStaticMarkup(
        <StatusLabel variant={variant as StatusLabelVariant}>
          Sudah Diisi
        </StatusLabel>,
      )
      expect(html).toContain(className)
      expect(html).toContain("Sudah Diisi")
      expect(html).toContain("min-h-6")
      expect(html).toContain("rounded-full")
    },
  )
})
