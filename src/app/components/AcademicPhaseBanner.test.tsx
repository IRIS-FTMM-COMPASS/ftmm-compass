import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"
import AcademicPhaseBanner from "@/app/components/AcademicPhaseBanner"

describe("AcademicPhaseBanner", () => {
  it("renders nothing outside pra-KRS", () => {
    const html = renderToStaticMarkup(
      <AcademicPhaseBanner isPreKrs={false} manageHref="/academic-period" />,
    )

    expect(html).toBe("")
  })

  it("renders the compact pra-KRS notice without admin action", () => {
    const html = renderToStaticMarkup(
      <AcademicPhaseBanner isPreKrs manageHref={undefined} />,
    )

    expect(html).toContain("Masa pra-KRS")
    expect(html).toContain(
      "Mata kuliah aktif mengacu pada semester berikutnya.",
    )
    expect(html).toContain("bg-blue-50")
    expect(html).toContain("min-h-5")
    expect(html).not.toContain("Kelola periode")
  })

  it("renders the admin manage link when a destination is supplied", () => {
    const html = renderToStaticMarkup(
      <AcademicPhaseBanner isPreKrs manageHref="/academic-period" />,
    )

    expect(html).toContain('href="/academic-period"')
    expect(html).toContain("Kelola periode")
  })
})
