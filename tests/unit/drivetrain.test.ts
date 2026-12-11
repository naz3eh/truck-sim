import { describe, expect, it } from "vitest"
import { Drivetrain, engineDragTorque, FINAL_DRIVE, GEAR_RATIOS, governorFactor, REDLINE_RPM, speedAtRedlineKmh, torqueAtRpm, WHEEL_RADIUS_M } from "@/sim/drivetrain"

function speedForRpm(rpm: number, gear: number): number {
  const wheelRpm = rpm / (GEAR_RATIOS[gear] * FINAL_DRIVE)
  return (wheelRpm * 2 * Math.PI * WHEEL_RADIUS_M) / 60
}

function input(throttle: boolean, manual = false) {
  return { throttle, brake: false, manual, shiftUp: false, shiftDown: false }
}

describe("drivetrain", () => {
  it("interpolates torque at and between curve points", () => {
    expect(torqueAtRpm(700)).toBe(450)
    expect(torqueAtRpm(1300)).toBe(1000)
    expect(torqueAtRpm(1150)).toBeCloseTo(900)
    expect(torqueAtRpm(2200)).toBeCloseTo(765)
  })

  it("computes engine drag", () => {
    expect(engineDragTorque(700)).toBe(120)
    expect(engineDragTorque(1700)).toBe(240)
  })

  it("matches the expected redline speed ballpark in each gear", () => {
    const expected = [12, 20, 32, 50, 74, 103]
    for (let gear = 0; gear < 6; gear += 1) {
      expect(Math.abs(speedAtRedlineKmh(gear) - expected[gear]) / expected[gear]).toBeLessThan(0.05)
    }
  })

  it("upshifts at the automatic threshold and cuts torque for 0.35 seconds", () => {
    const box = new Drivetrain()
    const fast = speedForRpm(2200, 0)
    box.step(1 / 120, input(true), fast, 1)
    expect(box.gear).toBe(1)
    expect(box.shiftTimer).toBeCloseTo(0.35)
    expect(box.torque).toBe(0)
  })

  it("uses the higher upshift threshold at high throttle", () => {
    const low = new Drivetrain()
    low.throttle = 0.5
    const high = new Drivetrain()
    high.throttle = 0.8
    const at2000 = speedForRpm(2000, 0)
    low.step(1 / 120, input(true), at2000, 1)
    high.step(1 / 120, input(true), at2000, 1)
    expect(low.gear).toBe(1)
    expect(high.gear).toBe(0)
  })

  it("observes the minimum shift interval", () => {
    const box = new Drivetrain()
    box.step(1 / 120, input(true), speedForRpm(2200, 0), 1)
    expect(box.gear).toBe(1)
    box.shiftTimer = 0
    box.step(1 / 120, input(true), speedForRpm(2200, 1), 1.5)
    expect(box.gear).toBe(1)
    box.step(1 / 120, input(true), speedForRpm(2200, 1), 2.01)
    expect(box.gear).toBe(2)
  })

  it("refuses a manual downshift that would pass redline", () => {
    const box = new Drivetrain()
    box.gear = 1
    box.step(1 / 120, input(false, true), speedForRpm(1500, 1), 1)
    expect(box.requestShift(-1, 2)).toBe(false)
    expect(box.gear).toBe(1)
    expect(box.flashTimer).toBeGreaterThan(0)
  })

  it("changes gears manually and reports labels", () => {
    const box = new Drivetrain()
    box.step(1 / 120, input(false, true), speedForRpm(1000, 0), 1)
    expect(box.requestShift(1, 2)).toBe(true)
    expect(box.gearLabel).toBe("N")
    box.shiftTimer = 0
    expect(box.gearLabel).toBe("M2")
  })

  it("tapers the governor between 96 and 100 km/h", () => {
    expect(governorFactor(95)).toBe(1)
    expect(governorFactor(98)).toBeCloseTo(0.5)
    expect(governorFactor(101)).toBe(0)
  })

  it("keeps rpm below fuel cut", () => {
    const box = new Drivetrain()
    box.step(1 / 120, input(true), speedForRpm(3000, 0), 1)
    expect(box.rpm).toBeLessThanOrEqual(2500)
    expect(box.rpm).toBeGreaterThanOrEqual(REDLINE_RPM)
  })
})
