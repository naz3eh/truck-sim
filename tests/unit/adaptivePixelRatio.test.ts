import { describe, expect, it } from "vitest"
import { AdaptivePixelRatio } from "@/engine/adaptivePixelRatio"

function run(ratio: AdaptivePixelRatio, frameMs: number, seconds: number, startAt = 0): number {
  let value = ratio.value
  for (let t = startAt; t < startAt + seconds; t += 1 / 60) value = ratio.step(frameMs, 1 / 60)
  return value
}

describe("AdaptivePixelRatio", () => {
  it("drops on slow frames after warmup", () => {
    const ratio = new AdaptivePixelRatio(1, 1.5, 1.5)
    run(ratio, 8, 3.2)
    expect(run(ratio, 24, 1.2, 3.2)).toBeLessThan(1.5)
  })

  it("rises on sustained fast frames", () => {
    const ratio = new AdaptivePixelRatio(1, 1.5, 1)
    run(ratio, 8, 5.5)
    expect(ratio.value).toBeGreaterThan(1)
  })

  it("clamps to min and max", () => {
    const ratio = new AdaptivePixelRatio(1, 1.5, 1)
    run(ratio, 30, 8)
    expect(ratio.value).toBe(1)
    run(ratio, 7, 8)
    expect(ratio.value).toBeLessThanOrEqual(1.5)
  })

  it("does not change while hidden or paused", () => {
    const ratio = new AdaptivePixelRatio(1, 1.5, 1.5)
    run(ratio, 8, 3.2)
    expect(ratio.step(30, 1, false)).toBe(1.5)
  })
})

it("recovers on a 60 Hz screen without oscillating after a slowdown", () => {
  const ratio = new AdaptivePixelRatio(1, 1.5, 1.5)
  run(ratio, 34, 3)
  expect(ratio.atFloor).toBe(true)
  run(ratio, 16.67, 6)
  expect(ratio.atFloor).toBe(true)
  run(ratio, 16.67, 10)
  expect(ratio.value).toBeGreaterThan(1)
})

it("ignores a single long frame among smooth frames", () => {
  const ratio = new AdaptivePixelRatio(1, 1.5, 1.5)
  run(ratio, 16.67, 3)
  ratio.step(500, .05)
  expect(run(ratio, 16.67, 2)).toBe(1.5)
})
