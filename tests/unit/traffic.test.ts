import { describe, expect, it } from "vitest"
import { TrafficSystem } from "@/sim/traffic"

describe("traffic", () => {
  it("spawns deterministically", () => {
    const a = new TrafficSystem()
    const b = new TrafficSystem()
    expect(a.sameDirection.map((v) => [v.s, v.speed, v.kind, v.lane])).toEqual(b.sameDirection.map((v) => [v.s, v.speed, v.kind, v.lane]))
  })

  it("respects population caps", () => {
    const traffic = new TrafficSystem()
    for (let i = 0; i < 5000; i += 1) traffic.step(1 / 120, i * 0.4, -3.5, 20)
    const counts = traffic.activeCounts()
    expect(counts.same).toBeLessThanOrEqual(14)
    expect(counts.oncoming).toBeLessThanOrEqual(10)
  })

  it("caps player speed at contact and fires once per contact", () => {
    const traffic = new TrafficSystem()
    const vehicle = traffic.sameDirection[0]
    vehicle.active = true
    vehicle.s = 12
    vehicle.x = -3.5
    vehicle.speed = 10
    const first = traffic.step(1 / 120, 10, -3.5, 20)
    const second = traffic.step(1 / 120, 10, -3.5, 20)
    expect(first).toBe(10)
    expect(second).toBe(10)
    expect(vehicle.contactPrimed).toBe(false)
  })

  it("recycles fixed objects without growing pools", () => {
    const traffic = new TrafficSystem()
    const sameBefore = traffic.sameDirection.length
    const oncomingBefore = traffic.oncoming.length
    const firstObject = traffic.sameDirection[0]
    for (let i = 0; i < 5000; i += 1) traffic.step(1 / 120, i * 0.5, -3.5, 25)
    expect(traffic.sameDirection.length).toBe(sameBefore)
    expect(traffic.oncoming.length).toBe(oncomingBefore)
    expect(traffic.sameDirection[0]).toBe(firstObject)
  })
})
