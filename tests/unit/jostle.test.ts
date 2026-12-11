import { describe, expect, it } from "vitest"
import { Garland, NimbuMirchi } from "@/sim/jostle"

describe("hanging charms", () => {
  it("keeps garland bead spacing within two percent", () => {
    const garland = new Garland()
    for (let i = 0; i < 240; i += 1) garland.step(1 / 120, 2, 1, 0, 1, i / 120)
    expect(garland.spacingError()).toBeLessThanOrEqual(0.02)
  })

  it("decays after forcing stops", () => {
    const garland = new Garland()
    for (let i = 0; i < 120; i += 1) garland.step(1 / 120, 8, 5, 0, 1, i / 120)
    const excited = garland.kineticEnergy()
    for (let i = 0; i < 720; i += 1) garland.step(1 / 120, 0, 0, 0, 0, i / 120)
    expect(garland.kineticEnergy()).toBeLessThan(excited * 0.2)
  })

  it("stays finite under a 10 g impulse", () => {
    const garland = new Garland()
    const nimbu = new NimbuMirchi()
    for (let i = 0; i < 240; i += 1) {
      garland.step(1 / 120, 98, -98, 98, 1, i / 120)
      nimbu.step(1 / 120, 98, -98)
    }
    expect(garland.finite()).toBe(true)
    expect(nimbu.finite()).toBe(true)
  })

  it("settles the nimbu pendulum in a few seconds", () => {
    const nimbu = new NimbuMirchi()
    for (let i = 0; i < 120; i += 1) nimbu.step(1 / 120, 15, 10)
    const excited = nimbu.energy()
    for (let i = 0; i < 480; i += 1) nimbu.step(1 / 120, 0, 0)
    expect(nimbu.energy()).toBeLessThan(excited * 0.1)
  })
})
