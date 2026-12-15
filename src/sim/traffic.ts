import { hash2, mulberry32 } from "./random"
import { speedLimitForS } from "./speedLimits"

export type TrafficKind = "slowTruck" | "fastTruck" | "car" | "bus" | "auto" | "bike"

export interface TrafficVehicle {
  active: boolean
  oncoming: boolean
  kind: TrafficKind
  lane: number
  x: number
  s: number
  speed: number
  length: number
  width: number
  seed: number
  contactPrimed: boolean
  baseSpeed: number
  braking: boolean
  indicator: -1 | 0 | 1
  targetLane: number
  laneChangeState: "none" | "signalling" | "moving"
  laneChangeTimer: number
  previousSpeed: number
}

export interface TrafficEvent {
  type: "contact"
  side: number
  speed: number
}

const SAME_COUNT = 14
const ONCOMING_COUNT = 10
const LANE_WIDTH = 3.5

export function hornInterval(random: number) {
  return 6 + 14 * random
}

function laneCentre(lane: number): number {
  return -5.25 + (lane + 0.5) * LANE_WIDTH
}

function speedFor(kind: TrafficKind, random: number): number {
  if (kind === "slowTruck") return (45 + random * 17) / 3.6
  if (kind === "fastTruck") return (60 + random * 15) / 3.6
  if (kind === "bus") return (60 + random * 20) / 3.6
  return (70 + random * 25) / 3.6
}

function kindFor(random: number, oncoming: boolean): TrafficKind {
  if (random < 0.34) return "slowTruck"
  if (random < 0.58) return "fastTruck"
  if (random < 0.74 || oncoming) return "bus"
  return "car"
}

export class TrafficSystem {
  private readonly hornSchedule = new WeakMap<TrafficVehicle, { due: number; close: boolean; seed: number }>()
  private readonly hornRandom = mulberry32(380480)

  trafficHorns(time: number, playerS: number, count: number, honk: (v: TrafficVehicle, double: boolean, duration: number) => void) {
    const check = (v: TrafficVehicle) => {
      const gap = v.s - playerS
      if (!v.active || v.kind === "car" || gap < 0 || gap > 80) {
        this.hornSchedule.delete(v)
        return
      }
      let state = this.hornSchedule.get(v)
      if (!state || state.seed !== v.seed) {
        state = { due: time + hornInterval(this.hornRandom()), close: false, seed: v.seed }
        this.hornSchedule.set(v, state)
      }
      const close = gap < 12 && !v.oncoming
      if ((close && !state.close) || time >= state.due) {
        honk(v, close && !state.close, 0.15 + this.hornRandom() * 0.25)
        state.due = time + hornInterval(this.hornRandom())
      }
      if (gap > 16 || close) state.close = close
    }
    for (const v of this.shoulder) check(v)
    for (let i = 0; i < count; i++) check(this.sameDirection[i])
    for (let i = 0; i < Math.max(2, Math.ceil(count * 0.7)); i++) check(this.oncoming[i])
  }
  readonly shoulder: TrafficVehicle[] = []
  readonly sameDirection: TrafficVehicle[] = []
  readonly oncoming: TrafficVehicle[] = []
  readonly events: TrafficEvent[] = []
  private spawnCounter = 0
  private random = mulberry32(20261211)

  constructor() {
    for (let i = 0; i < 4; i++) {
      const auto = i % 2 === 0
      const speed = (auto ? 32 : 42) / 3.6
      this.shoulder.push({ ...this.createVehicle(false, i + 40), active: true, kind: auto ? "auto" : "bike",
        x: auto ? -6.65 : -5.4, s: i * 300 + 13, length: auto ? 2.6 : 1.9, width: auto ? 1.44 : 0.6, baseSpeed: speed, speed })
    }
    for (let i = 0; i < SAME_COUNT; i += 1) {
      this.sameDirection.push(this.createVehicle(false, i))
    }
    for (let i = 0; i < ONCOMING_COUNT; i += 1) {
      this.oncoming.push(this.createVehicle(true, i))
    }
    this.populateInitial()
  }

  private createVehicle(oncoming: boolean, slot: number): TrafficVehicle {
    return {
      active: false,
      oncoming,
      kind: "car",
      lane: 0,
      x: 0,
      s: 0,
      speed: 0,
      length: 5,
      width: 2.2,
      seed: slot,
      contactPrimed: true,
      baseSpeed: 0,
      braking: false,
      indicator: 0,
      targetLane: 0,
      laneChangeState: "none",
      laneChangeTimer: 0,
      previousSpeed: 0,
    }
  }

  private populateInitial(): void {
    for (let i = 0; i < this.sameDirection.length; i += 1) {
      this.spawnSame(this.sameDirection[i], 185 + i * 52 + hash2(i, 12) * 35, i)
    }
    for (let i = 0; i < this.oncoming.length; i += 1) {
      this.spawnOncoming(this.oncoming[i], 40 + i * 74 + hash2(i, 21) * 48, i)
    }
  }

  private spawnSame(vehicle: TrafficVehicle, s: number, salt: number): void {
    const r1 = hash2(this.spawnCounter + salt, 101)
    const r2 = hash2(this.spawnCounter + salt, 103)
    const r3 = hash2(this.spawnCounter + salt, 107)
    const kind = kindFor(r1, false)
    const lane = kind === "slowTruck" ? (r2 < 0.78 ? 0 : 1) : kind === "fastTruck" || kind === "bus" ? (r2 < 0.72 ? 1 : 0) : r2 < 0.5 ? 1 : 2
    const openingTrafficLane = s > -30 && s < 180 && lane === 0 ? 1 : lane
    vehicle.active = true
    vehicle.kind = kind
    vehicle.lane = openingTrafficLane
    vehicle.x = laneCentre(openingTrafficLane) + (r3 - 0.5) * 0.45
    vehicle.s = s
    vehicle.speed = speedFor(kind, r3)
    vehicle.baseSpeed = vehicle.speed
    vehicle.braking = false
    vehicle.indicator = 0
    vehicle.targetLane = openingTrafficLane
    vehicle.laneChangeState = "none"
    vehicle.laneChangeTimer = 0
    vehicle.previousSpeed = vehicle.speed
    vehicle.length = kind === "car" ? 4.4 : kind === "bus" ? 11 : 12.5
    vehicle.width = kind === "car" ? 1.9 : 2.55
    vehicle.seed = this.spawnCounter + salt
    vehicle.contactPrimed = true
    this.spawnCounter += 1
  }

  private spawnOncoming(vehicle: TrafficVehicle, s: number, salt: number): void {
    const r1 = hash2(this.spawnCounter + salt, 211)
    const r2 = hash2(this.spawnCounter + salt, 223)
    const kind = kindFor(r1, true)
    vehicle.active = true
    vehicle.kind = kind
    vehicle.lane = r2 < 0.75 ? 0 : 1
    vehicle.x = 11.25 + vehicle.lane * LANE_WIDTH + (r1 - 0.5) * 0.5
    vehicle.s = s
    vehicle.speed = speedFor(kind, r2)
    vehicle.baseSpeed = vehicle.speed
    vehicle.braking = false
    vehicle.indicator = 0
    vehicle.targetLane = vehicle.lane
    vehicle.laneChangeState = "none"
    vehicle.laneChangeTimer = 0
    vehicle.previousSpeed = vehicle.speed
    vehicle.length = kind === "car" ? 4.4 : 11.5
    vehicle.width = kind === "car" ? 1.9 : 2.55
    vehicle.seed = this.spawnCounter + salt
    vehicle.contactPrimed = true
    this.spawnCounter += 1
  }

  private leaderFor(candidate: TrafficVehicle): TrafficVehicle | null {
    let leader: TrafficVehicle | null = null
    let bestGap = Number.POSITIVE_INFINITY
    for (const other of this.sameDirection) {
      if (other === candidate || !other.active) continue
      const gap = other.s - candidate.s
      if (gap <= 0 || gap > 55 || Math.abs(other.x - candidate.x) > 2.1 || gap >= bestGap) continue
      leader = other
      bestGap = gap
    }
    return leader
  }

  private laneIsClear(vehicle: TrafficVehicle, lane: number): boolean {
    const centre = laneCentre(lane)
    for (const other of this.sameDirection) {
      if (other === vehicle || !other.active) continue
      if (Math.abs(other.x - centre) < 2.2 && Math.abs(other.s - vehicle.s) < 26) return false
    }
    return true
  }

  private updateLaneChange(vehicle: TrafficVehicle, dt: number, leader: TrafficVehicle | null): void {
    if (vehicle.laneChangeState === "none") {
      const centre = laneCentre(vehicle.lane)
      vehicle.x += Math.max(-dt * 0.8, Math.min(dt * 0.8, centre - vehicle.x))
      if (leader && vehicle.baseSpeed > leader.baseSpeed + 1.5 && leader.s - vehicle.s < 32) {
        const direction = vehicle.lane < 2 ? 1 : -1
        const targetLane = vehicle.lane + direction
        if (targetLane >= 0 && targetLane <= 2 && this.laneIsClear(vehicle, targetLane)) {
          vehicle.targetLane = targetLane
          vehicle.indicator = direction as -1 | 1
          vehicle.laneChangeState = "signalling"
          vehicle.laneChangeTimer = 0
        }
      }
      return
    }
    vehicle.laneChangeTimer += dt
    if (vehicle.laneChangeState === "signalling") {
      if (vehicle.laneChangeTimer >= 1.5) {
        vehicle.laneChangeState = "moving"
        vehicle.laneChangeTimer = 0
      }
      return
    }
    const target = laneCentre(vehicle.targetLane)
    const lateralRate = LANE_WIDTH / 2
    vehicle.x += Math.max(-lateralRate * dt, Math.min(lateralRate * dt, target - vehicle.x))
    if (Math.abs(vehicle.x - target) < 0.04 && vehicle.laneChangeTimer >= 2) {
      vehicle.x = target
      vehicle.lane = vehicle.targetLane
      vehicle.indicator = 0
      vehicle.laneChangeState = "none"
      vehicle.laneChangeTimer = 0
    }
  }

  step(dt: number, playerS: number, playerX: number, playerSpeed: number): number {
    this.events.length = 0
    let cappedSpeed = playerSpeed
    for (const v of this.shoulder) {
      v.s += dt * v.speed
      v.s -= 1200 * Math.floor((v.s - playerS + 160) / 1200)
      v.x = (v.kind === "auto" ? -6.65 : -5.4) + 0.15 * Math.sin(v.s / 17)
    }

    for (const vehicle of this.sameDirection) {
      const contactSpeed = vehicle.speed
      const leader = this.leaderFor(vehicle)
      let desiredSpeed = vehicle.baseSpeed
      const speedLimit = speedLimitForS(vehicle.s)
      if (speedLimit !== null) desiredSpeed = Math.min(desiredSpeed, speedLimit / 3.6)
      if (leader) {
        const gap = leader.s - vehicle.s - leader.length * 0.5
        if (gap < 34) desiredSpeed = Math.min(desiredSpeed, Math.max(0, leader.speed - (34 - gap) * 0.08))
      }
      const playerGap = vehicle.s - playerS
      const playerLateral = Math.abs(vehicle.x - playerX)
      if (playerLateral < 1.6 && playerGap > -1.5 && playerGap < vehicle.length * 0.55 && playerSpeed > contactSpeed) {
        desiredSpeed = Math.min(desiredSpeed, contactSpeed)
      }
      const speedDelta = desiredSpeed - vehicle.speed
      const accelerationLimit = speedDelta < 0 ? 2.4 : 0.75
      vehicle.speed += Math.max(-accelerationLimit * dt, Math.min(accelerationLimit * dt, speedDelta))
      vehicle.braking = dt > 0 && (vehicle.speed - vehicle.previousSpeed) / dt < -0.8
      vehicle.previousSpeed = vehicle.speed
      this.updateLaneChange(vehicle, dt, leader)
      vehicle.s += vehicle.speed * dt
      const relative = vehicle.s - playerS
      if (relative < -220 || relative > 540) {
        const ahead = relative > 0 ? relative + 180 + this.random() * 180 : 420 + this.random() * 160
        this.spawnSame(vehicle, playerS + ahead, vehicle.seed)
      }
      const gap = vehicle.s - playerS
      const lateral = Math.abs(vehicle.x - playerX)
      if (vehicle.active && lateral < 1.6 && gap > -1.5 && gap < vehicle.length * 0.55 && playerSpeed > vehicle.speed) {
        cappedSpeed = Math.min(cappedSpeed, contactSpeed)
        if (vehicle.contactPrimed) {
          this.events.push({ type: "contact", side: vehicle.x > playerX ? 1 : -1, speed: playerSpeed - contactSpeed })
          vehicle.contactPrimed = false
        }
      } else if (gap > vehicle.length || lateral > 2.4) {
        vehicle.contactPrimed = true
      }
    }

    for (const vehicle of this.oncoming) {
      const speedLimit = speedLimitForS(vehicle.s)
      const desiredSpeed = speedLimit === null ? vehicle.baseSpeed : Math.min(vehicle.baseSpeed, speedLimit / 3.6)
      const speedDelta = desiredSpeed - vehicle.speed
      const accelerationLimit = speedDelta < 0 ? 2.4 : 0.75
      vehicle.speed += Math.max(-accelerationLimit * dt, Math.min(accelerationLimit * dt, speedDelta))
      vehicle.braking = dt > 0 && (vehicle.speed - vehicle.previousSpeed) / dt < -0.8
      vehicle.previousSpeed = vehicle.speed
      vehicle.s -= vehicle.speed * dt
      const relative = vehicle.s - playerS
      if (relative < -180 || relative > 620) {
        this.spawnOncoming(vehicle, playerS + 500 + this.random() * 240, vehicle.seed)
      }
    }

    return cappedSpeed
  }

  activeCounts(): { same: number; oncoming: number } {
    let same = 0
    let oncoming = 0
    for (const vehicle of this.sameDirection) if (vehicle.active) same += 1
    for (const vehicle of this.oncoming) if (vehicle.active) oncoming += 1
    return { same, oncoming }
  }
}
