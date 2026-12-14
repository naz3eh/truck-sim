import { describe, expect, it } from "vitest"
import { chaseBank, chaseFov } from "@/engine/camera"

describe("chase camera helpers", () => {
  it("bank is symmetric and clamped", () => {
    expect(chaseBank(0.002, 20)).toBeCloseTo(-chaseBank(-0.002, 20))
    expect(chaseBank(1, 30)).toBe(0.05)
    expect(chaseBank(-1, 30)).toBe(-0.05)
  })

  it("fov widens with speed and acceleration", () => {
    expect(chaseFov(0, 0)).toBe(56)
    expect(chaseFov(27, 0)).toBeGreaterThan(62)
    expect(chaseFov(27, 0)).toBeLessThan(70)
    expect(chaseFov(20, 2)).toBeGreaterThan(chaseFov(20, 0))
  })
})
