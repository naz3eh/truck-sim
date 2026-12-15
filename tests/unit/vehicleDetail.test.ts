import { describe, expect, it } from "vitest"
import { REAR_GATE_TEXTS, SERVICE_TEXTS, TEXTURE_STRING_ALLOWLIST } from "@/engine/content"
import { buildLowTrafficVehicle, wheelSpinDelta } from "@/engine/truckModel"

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

  it("low traffic vehicles use two merged meshes and no shadow casting", () => {
    for (const role of ["slowTruck", "fastTruck", "car", "bus"] as const) {
      const vehicle = buildLowTrafficVehicle(role, 0)
      const meshes: Array<{ castShadow: boolean; triangles: number }> = []
      vehicle.traverse((object) => {
        if (!("geometry" in object)) return
        const mesh = object as unknown as { geometry: { index?: { count: number }; attributes: { position?: { count: number } } }; castShadow: boolean }
        const count = mesh.geometry.index?.count ?? mesh.geometry.attributes.position?.count ?? 0
        meshes.push({ castShadow: mesh.castShadow, triangles: Math.floor(count / 3) })
      })
      expect(meshes.length).toBe(2)
      expect(meshes.every((mesh) => !mesh.castShadow)).toBe(true)
      expect(meshes.reduce((sum, mesh) => sum + mesh.triangles, 0)).toBeLessThan(500)
    }
  })
})
