import { describe, expect, it } from "vitest"
import { neutralInput, type InputState } from "@/sim/input"
import { World } from "@/sim/world"
import type { RoadPath } from "@/sim/road"

const flatRoad = {
  curvatureAt: () => 0,
  gradeAt: () => 0,
  sample: (s: number) => ({ x: 0, y: 0, z: -s, tangentX: 0, tangentY: 0, tangentZ: -1, curvature: 0, grade: 0, banking: 0 }),
} as RoadPath

function flatWorld(): World {
  return new World(flatRoad, false)
}

function drive(world: World, seconds: number, update?: (input: InputState, time: number) => void): void {
  const input = neutralInput()
  for (let t = 0; t < seconds; t += 1 / 120) {
    update?.(input, t)
    world.step(1 / 120, input)
  }
}

function accelerationRun(targetKmh: number, maxSeconds: number): number {
  const world = flatWorld()
  const input = neutralInput()
  input.throttle = true
  for (let t = 0; t < maxSeconds; t += 1 / 120) {
    world.step(1 / 120, input)
    if (world.vehicle.v * 3.6 >= targetKmh) return t
  }
  return Number.POSITIVE_INFINITY
}

describe("vehicle", () => {
  it("accelerates from 0 to 40 km/h in the heavy-truck range", () => {
    const time = accelerationRun(40, 30)
    expect(time).toBeGreaterThanOrEqual(8)
    expect(time).toBeLessThanOrEqual(25)
  })

  it("accelerates from 0 to 80 km/h in the heavy-truck range", () => {
    const time = accelerationRun(80, 100)
    expect(time).toBeGreaterThanOrEqual(30)
    expect(time).toBeLessThanOrEqual(90)
  })

  it("reaches a governed top speed near 100 km/h", () => {
    const world = flatWorld()
    const input = neutralInput()
    input.throttle = true
    drive(world, 150, (shared) => {
      shared.throttle = true
    })
    expect(world.vehicle.v * 3.6).toBeGreaterThanOrEqual(95)
    expect(world.vehicle.v * 3.6).toBeLessThanOrEqual(105)
  })

  it("brakes from 80 km/h to zero without going negative", () => {
    const world = flatWorld()
    const input = neutralInput()
    input.throttle = true
    drive(world, 70, (shared) => {
      shared.throttle = true
    })
    expect(world.vehicle.v * 3.6).toBeGreaterThan(75)
    const start = world.time
    input.throttle = false
    input.brake = true
    while (world.vehicle.v > 0 && world.time - start < 8) {
      world.step(1 / 120, input)
    }
    expect(world.time - start).toBeLessThan(7)
    expect(world.vehicle.v).toBe(0)
  })

  it("returns steering to zero after release", () => {
    const world = new World()
    const input = neutralInput()
    input.steerLeft = true
    drive(world, 1, (shared) => {
      shared.steerLeft = true
    })
    expect(world.vehicle.sw).toBeLessThan(0)
    input.steerLeft = false
    drive(world, 1, (shared) => {
      shared.steerLeft = false
    })
    expect(Math.abs(world.vehicle.sw)).toBeLessThan(0.02)
  })

  it("lane assist holds a lane without input and yields to steering", () => {
    const world = new World()
    const input = neutralInput()
    input.throttle = true
    drive(world, 20, (shared) => {
      shared.throttle = true
    })
    input.throttle = false
    const startX = world.vehicle.x
    drive(world, 8, (shared) => {
      shared.laneAssist = true
    })
    expect(Math.abs(world.vehicle.x - startX)).toBeLessThan(1.4)
    input.steerRight = true
    drive(world, 1, (shared) => {
      shared.steerRight = true
    })
    expect(world.vehicle.delta).toBeGreaterThan(0.01)
  })

  it("clamps guard-rail contact and raises scrape state", () => {
    const world = new World()
    world.vehicle.v = 15
    world.vehicle.x = -7.9
    const input = neutralInput()
    world.step(1 / 120, input)
    expect(world.vehicle.x).toBeGreaterThanOrEqual(-7.75)
    expect(world.vehicle.scraping).toBe(true)
  })

  it("slows on a three percent uphill grade and gains speed downhill", () => {
    const makeWorld = (grade: number) => {
      const gradedRoad = {
        curvatureAt: () => 0,
        gradeAt: () => grade,
        sample: flatRoad.sample,
      } as RoadPath
      const world = new World(gradedRoad, false)
      world.vehicle.v = 15
      return world
    }
    const uphill = makeWorld(0.03)
    const downhill = makeWorld(-0.03)
    const input = neutralInput()
    for (let i = 0; i < 240; i += 1) {
      uphill.step(1 / 120, input)
      downhill.step(1 / 120, input)
    }
    expect(uphill.vehicle.v).toBeLessThan(15)
    expect(downhill.vehicle.v).toBeGreaterThan(15)
  })

  it("is deterministic for repeated runs", () => {
    const run = () => {
      const world = new World()
      const input = neutralInput()
      input.throttle = true
      for (let i = 0; i < 1200; i += 1) {
        input.steerLeft = i > 500 && i < 560
        world.step(1 / 120, input)
      }
      return [world.vehicle.s, world.vehicle.v, world.vehicle.x, world.drivetrain.gear]
    }
    expect(run()).toEqual(run())
  })
})
