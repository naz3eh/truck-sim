import { describe, expect, it } from "vitest"
import { neutralInput } from "@/sim/input"
import { World } from "@/sim/world"

function prepare(): { world: World; input: ReturnType<typeof neutralInput> } {
  const world = new World(undefined, false)
  world.vehicle.v = 60 / 3.6
  return { world, input: neutralInput() }
}

function step(world: World, input: ReturnType<typeof neutralInput>, seconds: number): void {
  for (let i = 0; i < seconds * 120; i += 1) world.step(1 / 120, input)
}

describe("steering signs and cab roll", () => {
  it("right input increases lateral offset and heading, left input decreases them", () => {
    const right = prepare()
    right.input.steerRight = true
    step(right.world, right.input, 1.2)
    expect(right.world.vehicle.x).toBeGreaterThan(-3.5)
    expect(right.world.vehicle.psi).toBeGreaterThan(0)

    const left = prepare()
    left.input.steerLeft = true
    step(left.world, left.input, 1.2)
    expect(left.world.vehicle.x).toBeLessThan(-3.5)
    expect(left.world.vehicle.psi).toBeLessThan(0)
  })

  it("self centres without returning to lane centre when lane assist is off", () => {
    const { world, input } = prepare()
    input.steerRight = true
    step(world, input, 1)
    input.steerRight = false
    const xAfterTurn = world.vehicle.x
    step(world, input, 3)
    expect(Math.abs(world.vehicle.sw)).toBeLessThan(0.025)
    expect(Math.abs(world.vehicle.x - -3.5)).toBeGreaterThan(0.15)
    expect(world.vehicle.x).toBeGreaterThan(xAfterTurn - 0.1)
  })

  it("rolls the cab outward in right and left turns", () => {
    const right = prepare()
    right.input.steerRight = true
    step(right.world, right.input, 1.2)
    expect(right.world.vehicle.lateralAcceleration).toBeGreaterThan(0)
    expect(right.world.vehicle.roll).toBeLessThan(0)

    const left = prepare()
    left.input.steerLeft = true
    step(left.world, left.input, 1.2)
    expect(left.world.vehicle.lateralAcceleration).toBeLessThan(0)
    expect(left.world.vehicle.roll).toBeGreaterThan(0)
  })
})

it("unwinds steering promptly when correcting a highway turn", () => {
  const { world, input } = prepare()
  input.steerRight = true
  step(world, input, 0.35)
  expect(world.vehicle.delta).toBeGreaterThan(0)
  expect(world.vehicle.delta).toBeLessThan(0.035)
  input.steerRight = false
  input.steerLeft = true
  step(world, input, 0.2)
  expect(world.vehicle.delta).toBeLessThan(0)
})
