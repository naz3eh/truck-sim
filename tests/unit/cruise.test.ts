import { describe, expect, it } from "vitest"
import { createCruiseState, stepCruise } from "@/sim/cruise"
import { neutralInput } from "@/sim/input"
import { World } from "@/sim/world"
import type { RoadPath } from "@/sim/road"

const flatRoad = {
  curvatureAt: () => 0,
  gradeAt: () => 0,
  sample: (s: number) => ({ x: 0, y: 0, z: -s, tangentX: 0, tangentY: 0, tangentZ: -1, curvature: 0, grade: 0, banking: 0 }),
} as RoadPath

describe("cruise control", () => {
  it("PI output stays bounded and pushes toward target", () => {
    const state = createCruiseState()
    const low = stepCruise(state, 10, 15, 1 / 120)
    const high = stepCruise(state, 16, 15, 1 / 120)
    expect(low).toBeGreaterThan(0)
    expect(high).toBeLessThan(low)
    for (let i = 0; i < 1000; i += 1) expect(stepCruise(state, 10, 15, 1 / 120)).toBeLessThanOrEqual(1)
  })

  it("holds target within 2 km/h on a flat road", () => {
    const world = new World(flatRoad, false)
    const input = neutralInput()
    world.vehicle.v = 50 / 3.6
    input.cruiseTarget = 50 / 3.6
    for (let i = 0; i < 20 * 120; i += 1) world.step(1 / 120, input)
    expect(Math.abs(world.vehicle.v * 3.6 - 50)).toBeLessThan(2)
  })

  it("cancels on brake and below the minimum speed", () => {
    const world = new World(flatRoad, false)
    const input = neutralInput()
    world.vehicle.v = 50 / 3.6
    input.cruiseTarget = 50 / 3.6
    input.brake = true
    world.step(1 / 120, input)
    expect(input.cruiseTarget).toBe(0)
    input.brake = false
    input.cruiseTarget = 50 / 3.6
    world.vehicle.v = 20 / 3.6
    world.step(1 / 120, input)
    expect(input.cruiseTarget).toBe(0)
  })
})
