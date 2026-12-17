import { expect, it } from "vitest"
import { angleFor } from "@/engine/gauges"

it.each([120, 3000])("aligns the dial with its scale up to %i", max => {
  expect(angleFor(-1, max)).toBeCloseTo(.78 * Math.PI)
  expect(angleFor(max / 2, max)).toBeCloseTo(1.5 * Math.PI)
  expect(angleFor(max + 1, max)).toBeCloseTo(2.22 * Math.PI)
})
