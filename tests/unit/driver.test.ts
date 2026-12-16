import { expect, it } from "vitest"
import { gripPose } from "@/engine/driver"

it("holds the wheel for small corrections and keeps one grip through full lock", () => {
  for (const side of [-1, 1]) {
    for (const turn of [-.31, 0, .31]) {
      expect(gripPose(turn, side)).toEqual({ rotation: turn, lift: 0 })
    }
  }
  for (let degrees = -450; degrees <= 450; degrees++) {
    const angle = degrees * Math.PI / 180
    const left = gripPose(angle, -1)
    const right = gripPose(angle, 1)
    expect(Math.min(left.lift, right.lift)).toBeLessThan(1e-7)
    expect(Math.max(Math.abs(left.rotation), Math.abs(right.rotation))).toBeLessThan(.8)
    expect(left.rotation).toBeCloseTo(-gripPose(-angle, 1).rotation)
  }
})
