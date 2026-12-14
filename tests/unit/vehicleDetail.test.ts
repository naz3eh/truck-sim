import { describe, expect, it } from "vitest"
import { REAR_GATE_TEXTS, SERVICE_TEXTS, TEXTURE_STRING_ALLOWLIST } from "@/engine/content"
import { wheelSpinDelta } from "@/engine/truckModel"

describe("vehicle detail helpers", () => {
  it("wheel spin rate follows distance divided by radius", () => {
    expect(wheelSpinDelta(10, 0.5, 0.5)).toBeCloseTo(10)
    expect(wheelSpinDelta(10, 0.5, 0.25)).toBeCloseTo(20)
    expect(Math.sign(wheelSpinDelta(10, 1, 0.5))).toBe(1)
  })

  it("livery and service strings are allowlisted", () => {
    for (const text of REAR_GATE_TEXTS) expect(TEXTURE_STRING_ALLOWLIST).toContain(text)
    for (const text of SERVICE_TEXTS) expect(TEXTURE_STRING_ALLOWLIST).toContain(text)
  })
})
