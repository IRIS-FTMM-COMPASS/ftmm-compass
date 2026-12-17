import { describe, expect, it } from "vitest"
import { minGraduationSksForProdi } from "@/shared/domain/prodi"

describe("minGraduationSksForProdi", () => {
  it("uses 144 SKS for RN, TSD, and TE and 145 SKS for TI and TRKB", () => {
    expect(minGraduationSksForProdi("RN")).toBe(144)
    expect(minGraduationSksForProdi("TSD")).toBe(144)
    expect(minGraduationSksForProdi("TE")).toBe(144)
    expect(minGraduationSksForProdi("TI")).toBe(145)
    expect(minGraduationSksForProdi("TRKB")).toBe(145)
  })

  it("accepts full program names and falls back to 144 SKS", () => {
    expect(minGraduationSksForProdi("Teknik Industri")).toBe(145)
    expect(minGraduationSksForProdi("S1 Teknologi Sains Data")).toBe(144)
    expect(minGraduationSksForProdi("Program Lain")).toBe(144)
    expect(minGraduationSksForProdi(null)).toBe(144)
  })
})
