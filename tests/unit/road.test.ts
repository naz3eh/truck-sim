import { describe, expect, it } from "vitest"
import { RoadPath } from "@/sim/road"

describe("road path", () => {
  it("is deterministic", () => {
    const a = new RoadPath().sample(1234.5)
    const b = new RoadPath().sample(1234.5)
    expect(a).toEqual(b)
  })

  it("never exceeds curvature and grade caps", () => {
    const road = new RoadPath()
    for (let s = 0; s < 20000; s += 3.7) {
      expect(Math.abs(road.curvatureAt(s))).toBeLessThanOrEqual(1 / 450)
      expect(Math.abs(road.gradeAt(s))).toBeLessThanOrEqual(0.04)
    }
  })

  it("is continuous between neighbouring samples", () => {
    const road = new RoadPath()
    let previous = road.sample(0)
    for (let s = 1; s < 4000; s += 1) {
      const sample = road.sample(s)
      const jump = Math.hypot(sample.x - previous.x, sample.y - previous.y, sample.z - previous.z)
      expect(jump).toBeLessThan(2.2)
      previous = sample
    }
  })
})
