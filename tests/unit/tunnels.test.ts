import { expect, test } from "vitest"
import { insideTunnel, tunnels } from "../../src/engine/routes"
import { neutralInput } from "../../src/sim/input"
import { World } from "../../src/sim/world"

for (const [entry, exit] of tunnels) {
  test(`rain clears under cover and resumes beyond ${exit} m`, () => {
    const world = new World(undefined, false)
    const input = { ...neutralInput(), rainOn: true, wipersOn: true }
    const run = (metres: number) => {
      world.vehicle.s = metres
      for (let i = 0; i < 480; i++) world.step(1 / 120, input)
      return world.rain.activeCount()
    }
    expect(insideTunnel(entry-1)).toBe(false)
    expect(insideTunnel(entry)).toBe(true)
    expect(run(entry-10)).toBeGreaterThan(0)
    expect(run(entry+10)).toBe(0)
    expect(input.rainOn).toBe(true)
    expect(run(exit+10)).toBeGreaterThan(0)
  })
}

test("both bores constrain a drifting cab without changing open highway limits", () => {
  const world = new World(undefined, false)
  const input = neutralInput()
  for (const [entry, exit] of tunnels) {
    for (const side of [-1, 1]) {
      for (const station of [entry-60, entry-30, entry, exit, exit+60]) {
        world.vehicle.s = station
        world.vehicle.x = 7.75 * side
        world.step(1/120,input)
        const x = world.vehicle.x
        if (station === entry || station === exit) {
          expect(x-1.3).toBeGreaterThan(-8.6)
          expect(x+1.3).toBeLessThan(5.2)
        } else if (station === entry-30) {
          expect(Math.abs(x)).toBeLessThan(7.75)
          expect(Math.abs(x)).toBeGreaterThan(side>0 ? 3.85 : 7.25)
        } else expect(x).toBeCloseTo(7.75*side)
      }
    }
  }
})
