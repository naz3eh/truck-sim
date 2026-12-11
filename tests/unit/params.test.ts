import { describe, expect, it } from "vitest"
import { airBrakeTrigger, engineFilterCutoff, engineFrequency, turboFrequency } from "@/audio/params"

describe("audio parameters", () => {
  it("computes diesel firing frequency", () => {
    expect(engineFrequency(700)).toBeCloseTo(35)
    expect(engineFrequency(2400)).toBeCloseTo(120)
  })

  it("computes filter cutoff from rpm and throttle", () => {
    expect(engineFilterCutoff(700, 0)).toBeCloseTo(180)
    expect(engineFilterCutoff(2400, 0)).toBeCloseTo(900)
    expect(engineFilterCutoff(2400, 1)).toBeCloseTo(1200)
  })

  it("computes turbo frequency", () => {
    expect(turboFrequency(0)).toBe(1400)
    expect(turboFrequency(1)).toBe(4200)
  })

  it("triggers the air brake only after a firm held stop application", () => {
    const history = [
      { time: 0, brake: 0, speedKmh: 40 },
      { time: 0.2, brake: 0.7, speedKmh: 35 },
      { time: 0.9, brake: 0.7, speedKmh: 20 },
      { time: 1.0, brake: 0.1, speedKmh: 15 },
    ]
    expect(airBrakeTrigger(history)).toBe(true)
    expect(airBrakeTrigger(history.slice(0, 3))).toBe(false)
  })
})
