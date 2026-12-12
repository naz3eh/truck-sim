import { describe, expect, it } from "vitest"
import { HORN_ORDER, HORNS, nextHornId } from "@/audio/horns"

describe("horn definitions", () => {
  it("defines the four selectable horns", () => {
    expect(HORN_ORDER).toEqual(["windtone", "megasonic", "air", "musical"])
    expect(HORNS.windtone.label).toBe("Windtone")
    expect(HORNS.megasonic.label).toBe("Megasonic")
    expect(HORNS.air.label).toBe("Air Trumpet")
    expect(HORNS.musical.label).toBe("6-Pipe Musical")
  })

  it("uses the specified tone frequencies", () => {
    expect(HORNS.windtone.frequencies).toEqual([420, 500])
    expect(HORNS.megasonic.frequencies).toEqual([315, 395])
    expect(HORNS.air.frequencies).toEqual([366, 415])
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
    expect(nextHornId("musical")).toBe("windtone")
  })
})
