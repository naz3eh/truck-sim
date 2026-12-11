import { describe, expect, it } from "vitest"
import { Wipers } from "@/sim/wipers"

describe("wipers", () => {
  it("sweeps and emits stroke thumps", () => {
    const wipers = new Wipers()
    let min = Infinity
    let max = -Infinity
    let thumps = 0
    for (let i = 0; i < 150; i += 1) {
      const snapshot = wipers.step(1 / 120, true)
      min = Math.min(min, snapshot.angle)
      max = Math.max(max, snapshot.angle)
      if (snapshot.thump) thumps += 1
    }
    expect(max - min).toBeGreaterThan(1.2)
    expect(thumps).toBeGreaterThanOrEqual(2)
  })

  it("finishes the stroke and parks after switching off", () => {
    const wipers = new Wipers()
    for (let i = 0; i < 30; i += 1) wipers.step(1 / 120, true)
    let snapshot = wipers.step(1 / 120, false)
    for (let i = 0; i < 180 && snapshot.phase !== 0; i += 1) snapshot = wipers.step(1 / 120, false)
    expect(snapshot.phase).toBe(0)
    expect(snapshot.angle).toBeCloseTo(-0.1)
  })
})
