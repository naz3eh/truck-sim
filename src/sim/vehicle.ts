import { boreCentre, boreRadius, tunnelClearance } from "../engine/routes"
import { hash2 } from "./random"
import type { RoadPath } from "./road"
import { DRIVETRAIN_EFFICIENCY, FINAL_DRIVE, GEAR_RATIOS, MASS_KG, WHEEL_RADIUS_M, type Drivetrain } from "./drivetrain"

const G = 9.81
const WHEELBASE = 5.2
const LANE_WIDTH = 3.5
const GUARD_RAIL_X = 7.75

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t
}

export interface VehicleStepResult {
  scrape: boolean
  acceleration: number
  lateralAcceleration: number
}

export class Vehicle {
  s = 0
  x = -LANE_WIDTH
  psi = 0
  v = 0
  sw = 0
  delta = 0
  yawRate = 0
  acceleration = 0
  lateralAcceleration = 0
  private jointAge = 10
  bumpVertical = 0
  bumpPitch = 0
  pitch = 0
  roll = 0
  pitchVelocity = 0
  rollVelocity = 0
  scraping = false

  step(dt: number, input: { steerLeft: boolean; steerRight: boolean; laneAssist: boolean }, road: RoadPath, drivetrain: Drivetrain): VehicleStepResult {
    const steerTarget = (input.steerLeft ? -1 : 0) + (input.steerRight ? 1 : 0)
    const speedT = clamp(this.v / 27.8, 0, 1)
    if (steerTarget === 0) {
      const casterRate = lerp(0.8, 2.6, speedT)
      this.sw += clamp(-this.sw, -casterRate * dt, casterRate * dt)
      this.sw *= Math.exp(-(0.55 + speedT * 1.15) * dt)
    } else {
      // Unwind the old lock promptly before applying the opposite input.
      const rate = this.sw * steerTarget < 0 ? 2.4 : lerp(1.25, 0.72, speedT)
      this.sw += clamp(steerTarget - this.sw, -rate * dt, rate * dt)
    }

    // Limit lateral acceleration progressively without a sensitivity cliff at 100 km/h.
    const steerRange = 0.5 / (1 + 0.014 * this.v * this.v)
    let delta = this.sw * (0.72 + 0.28 * Math.abs(this.sw)) * steerRange
    if (input.laneAssist && steerTarget === 0) {
      const laneIndex = clamp(Math.round((this.x + 5.25) / LANE_WIDTH - 0.5), 0, 2)
      const laneCentreX = -5.25 + (laneIndex + 0.5) * LANE_WIDTH
      const correction = clamp(-(0.9 * this.psi + 0.06 * (this.x - laneCentreX)), -0.03, 0.03)
      delta += correction
    }
    this.delta = delta

    const curvature = road.curvatureAt(this.s)
    const understeer = 1 / (1 + 0.012 * this.v * this.v / 100)
    this.yawRate = (this.v / WHEELBASE) * Math.tan(delta) * understeer
    this.psi += (this.yawRate - curvature * this.v) * dt
    this.psi = clamp(this.psi, -0.8, 0.8)
    this.x += this.v * Math.sin(this.psi) * dt
    this.s = Math.max(0, this.s + this.v * Math.cos(this.psi) * dt)

    const ratio = GEAR_RATIOS[drivetrain.gear]
    const driveForce = (drivetrain.torque * ratio * FINAL_DRIVE * DRIVETRAIN_EFFICIENCY) / WHEEL_RADIUS_M
    const rolling = 0.007 * MASS_KG * G
    const drag = 0.5 * 1.2 * 5.4 * this.v * this.v
    const gradeForce = MASS_KG * G * Math.sin(Math.atan(road.gradeAt(this.s)))
    const brakeDecel = 5.5 * drivetrain.brake
    let acceleration = (driveForce - rolling - drag - gradeForce) / MASS_KG
    if (this.v > 0.01) acceleration -= brakeDecel
    else if (drivetrain.brake > 0.1 && driveForce < rolling + gradeForce) acceleration = Math.min(0, acceleration)

    const oldV = this.v
    this.v = Math.max(0, this.v + acceleration * dt)
    if (oldV > 0 && this.v === 0) this.psi *= 0.98
    this.acceleration = this.v > 0 || acceleration > 0 ? (this.v - oldV) / Math.max(dt, 0.0001) : acceleration

    let scrape = false
    const clearance = tunnelClearance(this.s)
    const halfWidth = boreRadius - 1.35
    const left = lerp(-GUARD_RAIL_X, boreCentre - halfWidth, clearance)
    const right = lerp(GUARD_RAIL_X, boreCentre + halfWidth, clearance)
    if (this.x < left || this.x > right) {
      this.x = clamp(this.x, left, right)
      this.psi *= 0.5
      this.v *= Math.max(0, 1 - 0.4 * dt)
      scrape = this.v > 0.4
    }
    this.scraping = scrape

    this.lateralAcceleration = this.v * this.yawRate
    const bumpStep = Math.floor(this.s / 2)
    const bump = hash2(bumpStep, 91) * 2 - 1
    const speedFactor = clamp(this.v / 28, 0, 1)
    const phase = (this.s + 128) % 192
    this.jointAge = phase < this.v * dt ? 0 : this.jointAge + dt
    const rebound = Math.sin(17 * this.jointAge) * Math.exp(-4 * this.jointAge)
    this.bumpVertical = (bump * 0.008 + rebound * 0.12 + Math.sin(this.s * 0.31) * 0.009) * speedFactor
    this.bumpPitch = (bump * 0.0035 + rebound * 0.04) * speedFactor
    const omega = Math.PI * 2 * 1.4
    const damping = 2 * 0.45 * omega
    const stiffness = omega * omega
    const pitchTarget = clamp(-this.acceleration * 0.004 + this.bumpPitch, -0.03, 0.03)
    const rollTarget = clamp(-this.lateralAcceleration * 0.006, -0.045, 0.045)
    this.pitchVelocity += ((pitchTarget - this.pitch) * stiffness - this.pitchVelocity * damping) * dt
    this.rollVelocity += ((rollTarget - this.roll) * stiffness - this.rollVelocity * damping) * dt
    this.pitch += this.pitchVelocity * dt
    this.roll += this.rollVelocity * dt

    return { scrape, acceleration: this.acceleration, lateralAcceleration: this.lateralAcceleration }
  }
}
