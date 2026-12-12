import { hash2, mulberry32 } from "./random"

export type TrafficKind = "slowTruck" | "fastTruck" | "car" | "bus"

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
}

export interface TrafficEvent {
  type: "contact"
  side: number
  speed: number
}

const SAME_COUNT = 14
const ONCOMING_COUNT = 10
const LANE_WIDTH = 3.5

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
  readonly sameDirection: TrafficVehicle[] = []
  readonly oncoming: TrafficVehicle[] = []
  readonly events: TrafficEvent[] = []
  private spawnCounter = 0
  private random = mulberry32(20261211)

  constructor() {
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
    vehicle.length = kind === "car" ? 4.4 : 11.5
    vehicle.width = kind === "car" ? 1.9 : 2.55
    vehicle.seed = this.spawnCounter + salt
    vehicle.contactPrimed = true
    this.spawnCounter += 1
  }

  step(dt: number, playerS: number, playerX: number, playerSpeed: number): number {
    this.events.length = 0
    let cappedSpeed = playerSpeed

    for (const vehicle of this.sameDirection) {
      vehicle.s += vehicle.speed * dt
      const relative = vehicle.s - playerS
      if (relative < -220 || relative > 540) {
        const ahead = relative > 0 ? relative + 180 + this.random() * 180 : 420 + this.random() * 160
        this.spawnSame(vehicle, playerS + ahead, vehicle.seed)
      }
      const gap = vehicle.s - playerS
      const lateral = Math.abs(vehicle.x - playerX)
      if (vehicle.active && lateral < 1.6 && gap > -1.5 && gap < vehicle.length * 0.55 && playerSpeed > vehicle.speed) {
        cappedSpeed = Math.min(cappedSpeed, vehicle.speed)
        if (vehicle.contactPrimed) {
          this.events.push({ type: "contact", side: vehicle.x > playerX ? 1 : -1, speed: playerSpeed - vehicle.speed })
          vehicle.contactPrimed = false
        }
      } else if (gap > vehicle.length || lateral > 2.4) {
        vehicle.contactPrimed = true
      }
    }

    for (const vehicle of this.oncoming) {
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
