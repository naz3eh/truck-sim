import { describe, expect, it } from "vitest"
import { neutralInput } from "@/sim/input"
import { rebaseWorldState, World } from "@/sim/world"

describe("world", () => {
  it("rebases positions by exactly the offset", () => {
    const state = { s: 2500, trafficS: [2400, 2600, 3000], untouched: 7 }
    const rebased = rebaseWorldState(state, 2000)
    expect(rebased.s).toBe(500)
    expect(rebased.trafficS).toEqual([400, 600, 1000])
    expect(rebased.untouched).toBe(7)
    expect(state.s).toBe(2500)
  })

  it("produces finite numbers through a scripted sixty second drive", () => {
    const world = new World()
    const input = neutralInput()
    for (let i = 0; i < 7200; i += 1) {
      const t = i / 120
      input.throttle = t < 20
      input.steerLeft = t >= 20 && t < 22
      input.brake = t >= 30 && t < 35
      input.rainOn = t >= 40
      input.wipersOn = t >= 42
      const snapshot = world.step(1 / 120, input)
      expect(Number.isFinite(snapshot.speed)).toBe(true)
      expect(Number.isFinite(snapshot.rpm)).toBe(true)
      expect(Number.isFinite(snapshot.x)).toBe(true)
      expect(Number.isFinite(snapshot.rainCoverage)).toBe(true)
    }
  })

  it("has the same snapshot hash on a re-run", () => {
    const run = () => {
      const world = new World()
      const input = neutralInput()
      input.throttle = true
      for (let i = 0; i < 1800; i += 1) {
        input.steerRight = i > 600 && i < 680
        world.step(1 / 120, input)
      }
      const snapshot = world.snapshot()
      return JSON.stringify({
        s: snapshot.distance,
        v: snapshot.speed,
        rpm: snapshot.rpm,
        x: snapshot.x,
        gear: snapshot.gear,
        traffic: snapshot.trafficSame.map((vehicle) => [vehicle.s, vehicle.speed, vehicle.x, vehicle.kind]),
      })
    }
    expect(run()).toBe(run())
  })
})
