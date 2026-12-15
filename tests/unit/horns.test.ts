import { describe, expect, it } from "vitest"
import { canHonk, digitHorn, DIRECT_HORNS, hornDuration, HORN_ORDER, HORNS, nextHornId } from "@/audio/horns"
import { hornInterval, TrafficSystem } from "@/sim/traffic"

describe("horn definitions", () => {
  it("preserves the original labels and supports direct selection", () => {
    expect(DIRECT_HORNS.map((_, i) => digitHorn(`Digit${i + 1}`))).toEqual(["air", "bus", "musical", "city", "bulb", "deep"])
    expect(digitHorn("Digit7")).toBeUndefined()
    expect(HORNS.windtone.label).toBe("Windtone")
    expect(HORNS.megasonic.label).toBe("Megasonic")
    expect(HORNS.air.label).toBe("Air Trumpet")
    expect(HORNS.musical.label).toBe("6-Pipe Musical")
  })

  it("uses the specified tone frequencies", () => {
    expect(HORNS.windtone.frequencies).toEqual([420, 500])
    expect(HORNS.megasonic.frequencies).toEqual([315, 395])
    expect(HORNS.air.frequencies).toEqual([366, 415, 466])
    expect(HORNS.musical.frequencies).toEqual([220, 247, 277, 330, 370, 440])
  })

  it("keeps musical pipes in the air horn range", () => {
    for (const frequency of HORNS.musical.frequencies) {
      expect(frequency).toBeGreaterThanOrEqual(200)
      expect(frequency).toBeLessThanOrEqual(450)
    }
  })

  it("cycles through all horns and wraps", () => {
    expect(nextHornId("windtone")).toBe("megasonic")
    expect(nextHornId("megasonic")).toBe("air")
    expect(nextHornId("air")).toBe("musical")
    const cycle = new Set()
    let id = HORN_ORDER[0]
    for (let i = 0; i < 8; i++) {
      cycle.add(id)
      id = nextHornId(id)
    }
    expect(cycle).toEqual(new Set(HORN_ORDER))
    expect(id).toBe("windtone")
  })

  it("keeps taps audible and fixed shapes intact", () => {
    expect(hornDuration("air", 0.01)).toBeCloseTo(0.4)
    expect(hornDuration("bus", 1)).toBeGreaterThan(1)
    expect(hornDuration("bulb", 0.025)).toBe(0.24)
    expect(hornDuration("city", 3)).toBe(0.12)
    expect(hornDuration("deep", 0.03)).toBe(0.76)
  })

  it("bounds traffic voices and triggers a double tap once per approach", () => {
    expect(canHonk(true, 0, 10)).toBe(false)
    expect(canHonk(false, 2, 10)).toBe(false)
    expect(hornInterval(0)).toBe(6)
    expect(hornInterval(1)).toBe(20)
    const traffic = new TrafficSystem()
    for (const vehicle of traffic.oncoming) vehicle.s = 500
    const events: boolean[] = []
    const run = (t: number, s: number) => traffic.trafficHorns(t, s, 2, (_, double) => events.push(double))
    run(0, 0)
    run(5, 0)
    expect(events).toEqual([])
    run(20, 0)
    run(21, 3)
    run(22, 4)
    expect(events).toEqual([false, true])
  })
})
