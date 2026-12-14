import { describe, expect, it } from "vitest"
import { indicatorAfterPress, indicatorBlinkOn, indicatorSelfCancel } from "@/sim/indicators"

describe("indicator logic", () => {
  it("blinks at 1.5 Hz with a balanced on and off period", () => {
    expect(indicatorBlinkOn(0.1)).toBe(true)
    expect(indicatorBlinkOn(0.32)).toBe(true)
    expect(indicatorBlinkOn(0.34)).toBe(false)
    expect(indicatorBlinkOn(0.65)).toBe(false)
    expect(indicatorBlinkOn(0.67)).toBe(true)
  })

  it("toggles the same side off and opposite presses within 0.4 s hazard", () => {
    expect(indicatorAfterPress("off", "left", null, 1)).toBe("left")
    expect(indicatorAfterPress("left", "left", { side: "left", at: 0.8 }, 1.1)).toBe("off")
    expect(indicatorAfterPress("left", "right", { side: "left", at: 1 }, 1.3)).toBe("hazard")
    expect(indicatorAfterPress("hazard", "right", null, 2)).toBe("off")
  })

  it("self cancels after steering passes the arm threshold and returns", () => {
    let result = indicatorSelfCancel("right", false, 0.4)
    expect(result.armed).toBe(true)
    expect(result.state).toBe("right")
    result = indicatorSelfCancel(result.state, result.armed, 0.05)
    expect(result.state).toBe("off")
    expect(result.armed).toBe(false)
  })
})
