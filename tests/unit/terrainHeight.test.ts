import { describe, expect, it } from "vitest"
import { edgeDistance, terrainOffset } from "@/engine/terrainHeight"

describe("terrainOffset", () => {
  it("returns zero on the asphalt", () => {
    for (let lateral = -7.75; lateral <= 18.75; lateral += 0.5) {
      expect(terrainOffset(100, lateral)).toBe(0)
      expect(terrainOffset(0, lateral)).toBe(0)
    }
  })

  it("is continuous between samples one metre apart", () => {
    for (const lateral of [-30, -12, 22, 40, 120]) {
      let previous = terrainOffset(500, lateral)
      for (let s = 501; s <= 600; s += 1) {
        const current = terrainOffset(s, lateral)
        expect(Math.abs(current - previous)).toBeLessThan(0.4)
        previous = current
      }
    }
  })

  it("is deterministic", () => {
    expect(terrainOffset(1234.5, -42)).toBe(terrainOffset(1234.5, -42))
    expect(terrainOffset(77.25, 66)).toBe(terrainOffset(77.25, 66))
  })

  it("stays within the expected range", () => {
    let min = Infinity
    let max = -Infinity
    for (const s of [0, 250, 900, 1600, 2900]) {
      for (let lateral = -420; lateral <= 420; lateral += 17) {
        const value = terrainOffset(s, lateral)
        min = Math.min(min, value)
        max = Math.max(max, value)
      }
    }
    expect(min).toBeGreaterThanOrEqual(-1)
    expect(max).toBeLessThanOrEqual(22)
  })

  it("edge distance measures beyond the asphalt", () => {
    expect(edgeDistance(0)).toBe(0)
    expect(edgeDistance(-20)).toBeCloseTo(12.25)
    expect(edgeDistance(25)).toBeCloseTo(6.25)
  })
})
