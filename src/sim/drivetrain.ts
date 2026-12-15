export const MASS_KG = 28000
export const WHEEL_RADIUS_M = 0.52
export const FINAL_DRIVE = 4.56
export const DRIVETRAIN_EFFICIENCY = 0.9
export const GEAR_RATIOS = [8.2, 5.1, 3.2, 2.05, 1.38, 1.0]
export const IDLE_RPM = 700
export const REDLINE_RPM = 2400
export const FUEL_CUT_RPM = 2500
export const SHIFT_SECONDS = 0.35
export const MIN_SHIFT_INTERVAL = 0.9

const TORQUE_POINTS: Array<[number, number]> = [
  [700, 450],
  [1000, 800],
  [1300, 1000],
  [1700, 1000],
  [2000, 880],
  [2400, 650],
]

export function torqueAtRpm(rpm: number): number {
  if (rpm <= TORQUE_POINTS[0][0]) return TORQUE_POINTS[0][1]
  for (let i = 1; i < TORQUE_POINTS.length; i += 1) {
    const [x1, y1] = TORQUE_POINTS[i - 1]
    const [x2, y2] = TORQUE_POINTS[i]
    if (rpm <= x2) {
      const t = (rpm - x1) / (x2 - x1)
      return y1 + (y2 - y1) * t
    }
  }
  return TORQUE_POINTS[TORQUE_POINTS.length - 1][1]
}

export function engineDragTorque(rpm: number): number {
  return Math.max(0, 120 + 0.12 * (rpm - IDLE_RPM))
}

export function governorFactor(speedKmh: number): number {
  if (speedKmh <= 96) return 1
  if (speedKmh >= 100) return 0
  return 1 - (speedKmh - 96) / 4
}

export function speedAtRedlineKmh(gearIndex: number): number {
  const wheelRpm = REDLINE_RPM / (GEAR_RATIOS[gearIndex] * FINAL_DRIVE)
  return wheelRpm * 2 * Math.PI * WHEEL_RADIUS_M * 0.06
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

export class Drivetrain {
  throttle = 0
  brake = 0
  rpm = IDLE_RPM
  gear = 0
  automatic = true
  torque = 0
  shiftTimer = 0
  lastShiftAt = -10
  flashTimer = 0
  upshiftCount = 0
  downshiftCount = 0

  step(dt: number, input: { throttle: boolean; brake: boolean; manual: boolean; shiftUp: boolean; shiftDown: boolean; throttleAmount?: number; brakeAmount?: number }, speed: number, now: number): number {
    const throttleTarget = clamp(input.throttleAmount ?? (input.throttle ? 1 : 0), 0, 1)
    const brakeTarget = clamp(input.brakeAmount ?? (input.brake ? 1 : 0), 0, 1)
    const throttleRate = throttleTarget > this.throttle ? 1.8 : 4
    const brakeRate = brakeTarget > this.brake ? 3 : 5
    this.throttle += clamp(throttleTarget - this.throttle, -throttleRate * dt, throttleRate * dt)
    this.brake += clamp(brakeTarget - this.brake, -brakeRate * dt, brakeRate * dt)
    this.automatic = !input.manual
    this.flashTimer = Math.max(0, this.flashTimer - dt)

    const ratio = GEAR_RATIOS[this.gear]
    const wheelSideRpm = (speed / (2 * Math.PI * WHEEL_RADIUS_M)) * 60 * ratio * FINAL_DRIVE
    this.rpm = clamp(Math.max(IDLE_RPM, wheelSideRpm), IDLE_RPM, FUEL_CUT_RPM)

    if (this.shiftTimer > 0) {
      this.shiftTimer = Math.max(0, this.shiftTimer - dt)
    } else if (this.automatic) {
      this.updateAutomatic(throttleTarget > 0.05, now)
    }

    if (input.shiftUp) this.requestShift(1, now)
    if (input.shiftDown) this.requestShift(-1, now)

    const fullTorque = torqueAtRpm(this.rpm) * this.throttle
    const drag = engineDragTorque(this.rpm) * (1 - this.throttle)
    const clutchScale = clamp(wheelSideRpm / (1.4 * IDLE_RPM), 0.35, 1)
    const governor = governorFactor(speed * 3.6)
    const fuelCut = this.rpm >= FUEL_CUT_RPM ? 0 : 1
    if (this.shiftTimer > 0 || fuelCut === 0) {
      this.torque = 0
    } else {
      this.torque = Math.max(-engineDragTorque(this.rpm), (fullTorque - drag) * clutchScale * governor)
    }
    return this.torque
  }

  private updateAutomatic(throttleInput: boolean, now: number): void {
    if (now - this.lastShiftAt < MIN_SHIFT_INTERVAL) return
    const upshiftAt = this.throttle > 0.6 ? 2150 : 1950
    const downshiftAt = this.throttle > 0.9 ? 1300 : 1050
    if (this.rpm >= upshiftAt && this.gear < GEAR_RATIOS.length - 1 && throttleInput) {
      this.beginShift(1, now)
    } else if (this.rpm <= downshiftAt && this.gear > 0 && !throttleInput) {
      this.beginShift(-1, now)
    } else if (this.rpm <= downshiftAt && this.gear > 0 && this.throttle > 0.9) {
      this.beginShift(-1, now)
    }
  }

  requestShift(direction: 1 | -1, now: number): boolean {
    if (this.automatic || this.shiftTimer > 0 || now - this.lastShiftAt < MIN_SHIFT_INTERVAL) return false
    const next = this.gear + direction
    if (next < 0 || next >= GEAR_RATIOS.length) return false
    if (direction < 0) {
      const currentWheelRevPerSecond = this.rpm / (GEAR_RATIOS[this.gear] * FINAL_DRIVE)
      const nextRpm = currentWheelRevPerSecond * GEAR_RATIOS[next] * FINAL_DRIVE
      if (nextRpm > REDLINE_RPM) {
        this.flashTimer = 0.6
        return false
      }
    }
    this.beginShift(direction, now)
    return true
  }

  private beginShift(direction: 1 | -1, now: number): void {
    const next = clamp(this.gear + direction, 0, GEAR_RATIOS.length - 1)
    if (next === this.gear) return
    if (next > this.gear) this.upshiftCount += 1
    else this.downshiftCount += 1
    this.gear = next
    this.shiftTimer = SHIFT_SECONDS
    this.lastShiftAt = now
  }

  get gearLabel(): string {
    if (this.shiftTimer > 0) return "N"
    return `${this.automatic ? "A" : "M"}${this.gear + 1}`
  }
}
