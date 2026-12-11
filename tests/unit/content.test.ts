import { describe, expect, it } from "vitest"
import { TEXTURE_STRING_ALLOWLIST } from "@/engine/content"

const denied = ["Tata", "Ashok", "Leyland", "Eicher", "Mahindra", "BharatBenz", "Volvo", "Scania"]

describe("texture copy", () => {
  it("uses only allowlisted fictional strings without dashes or brands", () => {
    expect(TEXTURE_STRING_ALLOWLIST.length).toBeGreaterThan(10)
    for (const text of TEXTURE_STRING_ALLOWLIST) {
      expect(text).not.toMatch(/[\u2013\u2014]/)
      for (const brand of denied) expect(text).not.toContain(brand)
    }
  })
})
