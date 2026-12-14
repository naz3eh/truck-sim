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
