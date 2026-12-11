import { describe, expect, it } from "vitest"
import { RainField } from "@/sim/rain"
import { Wipers } from "@/sim/wipers"

describe("rain field", () => {
  it("spawns at the rain rate and respects the cap", () => {
    const rain = new RainField()
    for (let i = 0; i < 240; i += 1) rain.step(1 / 120, true, 20)
    expect(rain.activeCount()).toBeGreaterThan(35)
    expect(rain.activeCount()).toBeLessThanOrEqual(220)
    for (let i = 0; i < 3600; i += 1) rain.step(1 / 120, true, 20)
    expect(rain.activeCount()).toBeLessThanOrEqual(220)
    expect(rain.coverage()).toBeLessThanOrEqual(0.36)
  })

  it("slides drops after they grow past the threshold", () => {
    const rain = new RainField()
    for (let i = 0; i < 240; i += 1) rain.step(1 / 120, true, 0)
    const drop = rain.drops.find((item) => item.active)
    expect(drop).toBeDefined()
    if (!drop) return
    drop.radius = 0.013
    const y = drop.y
    rain.step(1 / 120, true, 0)
    expect(drop.y).toBeGreaterThan(y)
    expect(drop.sliding).toBe(true)
  })

  it("merges overlapping drops", () => {
    const rain = new RainField()
    const [a, b] = rain.drops
    a.active = true
    b.active = true
    a.x = 0.5
    a.y = 0.5
    a.radius = 0.01
    b.x = 0.505
    b.y = 0.5
    b.radius = 0.008
    rain.step(0, false, 0)
    expect(a.active !== b.active).toBe(true)
  })

  it("clears the swept area and leaves outside drops", () => {
    const rain = new RainField()
    for (const drop of rain.drops) drop.active = false
    const inside = rain.drops[0]
    const outside = rain.drops[1]
    inside.active = true
    inside.x = 0.4
    inside.y = 0.5
    inside.radius = 0.01
    outside.active = true
    outside.x = 0.98
    outside.y = 0.02
    outside.radius = 0.006
    const wipers = new Wipers()
    for (let i = 0; i < 180; i += 1) {
      const snapshot = wipers.step(1 / 120, true)
      rain.clear(snapshot)
    }
    expect(inside.active).toBe(false)
    expect(outside.active).toBe(true)
  })

  it("drains to zero within six seconds after rain switches off", () => {
    const rain = new RainField()
    for (let i = 0; i < 240; i += 1) rain.step(1 / 120, true, 20)
    expect(rain.activeCount()).toBeGreaterThan(0)
    for (let i = 0; i < 720; i += 1) rain.step(1 / 120, false, 20)
    expect(rain.activeCount()).toBe(0)
  })
})
