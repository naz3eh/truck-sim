import { expect, test } from "vitest"
import { Trip, lengthMetres, remaining, routes } from "../../src/engine/routes"
for (const r of routes) {
  test(r.id + " counts down to zero once", () => {
    const end = lengthMetres(r)
    let last: number = r.km
    for (let s = 0; s <= end + 100; s += 15) {
      const km = remaining(r,s)
      expect(km).toBeLessThanOrEqual(last)
      expect(km).toBeGreaterThanOrEqual(0)
      last = km
    }
    expect(remaining(r,end)).toBe(0)
    expect(remaining(r,end/2)).toBeCloseTo(r.km/2)
    const trip = new Trip(r)
    expect(trip.advance(end-1,7)).toBe(false)
    expect(trip.advance(end,1)).toBe(true)
    expect(trip.advance(end+1,1)).toBe(false)
    expect(trip.seconds).toBe(8)
    expect(trip.share()).toBe(`I drove ${r.name} (${r.km === 280 ? "about " : ""}${r.km} km) in Highway 90s: https://highway90s.naz3eh.com/?route=${r.id}`)
  })
}
