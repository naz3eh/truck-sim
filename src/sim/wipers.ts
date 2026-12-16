export interface WiperArmSnapshot {
  pivotX: number
  pivotY: number
  angle: number
  minAngle: number
  maxAngle: number
  length: number
  bladeWidth: number
}

export interface WiperSnapshot {
  on: boolean
  phase: number
  angle: number
  arms: WiperArmSnapshot[]
  thump: boolean
}

const PARK_ANGLE = -0.1
const SWEEP_ANGLE = 1.36
const CYCLE_SECONDS = 1.1

function angleAtPhase(phase: number): number {
  const t = phase < 0.5 ? phase * 2 : (1 - phase) * 2
  return PARK_ANGLE + SWEEP_ANGLE * (.5 - .5 * Math.cos(Math.PI * t))
}

export class Wipers {
  on = false
  phase = 0
  angle = PARK_ANGLE
  thump = false
  private wasParked = true
  private readonly snapshot: WiperSnapshot = {
    on: false,
    phase: 0,
    angle: PARK_ANGLE,
    arms: [
      { pivotX: 0.12, pivotY: .72, angle: PARK_ANGLE, minAngle: PARK_ANGLE, maxAngle: PARK_ANGLE, length: 0.62, bladeWidth: 0.035 },
      { pivotX: 0.56, pivotY: .72, angle: PARK_ANGLE, minAngle: PARK_ANGLE, maxAngle: PARK_ANGLE, length: 0.62, bladeWidth: 0.035 },
    ],
    thump: false,
  }

  step(dt: number, on: boolean): WiperSnapshot {
    if (dt === 0) return this.snapshot
    this.thump = false
    const previousAngle = this.angle
    this.on = on
    if (on) {
      const previousPhase = this.phase
      this.phase = (this.phase + dt / CYCLE_SECONDS) % 1
      if (previousPhase < 0.5 && this.phase >= 0.5) this.thump = true
      if (this.phase < previousPhase) this.thump = true
    } else if (!this.wasParked) {
      const previousPhase = this.phase
      this.phase += dt / CYCLE_SECONDS
      if (this.phase >= 1) {
        this.phase = 0
        this.thump = true
      } else if (previousPhase < 0.5 && this.phase >= 0.5) {
        this.thump = true
      }
    }
    this.angle = angleAtPhase(this.phase)
    this.wasParked = !on && this.phase === 0

    this.snapshot.on = this.on
    this.snapshot.phase = this.phase
    this.snapshot.angle = this.angle
    this.snapshot.thump = this.thump
    for (const arm of this.snapshot.arms) {
      arm.angle = this.angle
      arm.minAngle = Math.min(previousAngle, this.angle)
      arm.maxAngle = Math.max(previousAngle, this.angle)
    }
    return this.snapshot
  }
}
