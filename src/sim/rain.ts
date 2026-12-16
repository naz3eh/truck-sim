import { mulberry32 } from "./random"
import type { WiperSnapshot } from "./wipers"

export interface RainDrop {
  active: boolean
  x: number
  y: number
  radius: number
  vx: number
  vy: number
  sliding: boolean
  trail: number
}

const MAX_DROPS = 220
const SLIDE_RADIUS = 0.012

export class RainField {
  readonly drops: RainDrop[] = []
  intensity = 0
  private spawnAccumulator = 0
  private random = mulberry32(9041990)

  constructor() {
    for (let i = 0; i < MAX_DROPS; i += 1) {
      this.drops.push({ active: false, x: 0, y: 0, radius: 0, vx: 0, vy: 0, sliding: false, trail: 0 })
    }
  }

  step(dt: number, rainOn: boolean, vehicleSpeed: number, wiperSnapshot?: WiperSnapshot): void {
    const target = rainOn ? 1 : 0
    const rate = rainOn ? 0.5 : 1.8
    this.intensity += Math.max(-rate * dt, Math.min(rate * dt, target - this.intensity))
    if (rainOn) {
      this.spawnAccumulator += 145 * this.intensity * dt
      while (this.spawnAccumulator >= 1) {
        this.spawnAccumulator -= 1
        if (this.coverage() < 0.35) this.spawnDrop()
      }
    } else {
      this.spawnAccumulator = 0
    }

    const wind = Math.min(0.09, vehicleSpeed * 0.0018)
    for (const drop of this.drops) {
      if (!drop.active) continue
      if (!rainOn) drop.radius -= dt * 0.006
      else drop.radius = Math.min(0.018, drop.radius + dt * 0.0016)
      if (drop.radius >= SLIDE_RADIUS) drop.sliding = true
      if (drop.sliding) {
        drop.vy = 0.11 + drop.radius * 7.5 - wind
        drop.vx += (this.random() - 0.5) * 0.025 * dt
        drop.x += drop.vx * dt
        drop.y += drop.vy * dt
        drop.trail = Math.min(0.08, drop.trail + dt * 0.085)
      }
      if (drop.y > 1.08 || drop.x < -0.08 || drop.x > 1.08 || drop.radius <= 0.0015) {
        drop.active = false
      }
    }
    this.mergeDrops()
    if (wiperSnapshot && wiperSnapshot.phase !== 0) this.clear(wiperSnapshot)
  }

  private spawnDrop(): void {
    for (const drop of this.drops) {
      if (drop.active) continue
      drop.active = true
      drop.x = this.random()
      drop.y = this.random() ** 1.45 * 0.68
      drop.radius = 0.004 + this.random() * 0.008
      drop.vx = (this.random() - 0.5) * 0.015
      drop.vy = 0
      drop.sliding = false
      drop.trail = 0
      return
    }
  }

  private mergeDrops(): void {
    for (let i = 0; i < this.drops.length; i += 1) {
      const a = this.drops[i]
      if (!a.active) continue
      for (let j = i + 1; j < this.drops.length; j += 1) {
        const b = this.drops[j]
        if (!b.active) continue
        const dx = a.x - b.x
        const dy = a.y - b.y
        const limit = Math.max(a.radius, b.radius) * .72
        if (dx * dx + dy * dy < limit * limit) {
          const big = a.radius >= b.radius ? a : b
          const small = big === a ? b : a
          const area = big.radius * big.radius + small.radius * small.radius
          big.radius = Math.min(0.018, Math.sqrt(area))
          big.sliding = big.sliding || small.sliding || big.radius >= SLIDE_RADIUS
          small.active = false
          if (small === a) break
        }
      }
    }
  }

  clear(wipers: WiperSnapshot): void {
    for (const drop of this.drops) {
      if (!drop.active) continue
      for (const arm of wipers.arms) {
        const dx = (drop.x - arm.pivotX) * 1.78
        const dy = arm.pivotY - drop.y
        const radial = Math.hypot(dx, dy)
        if (radial < .1 || radial > arm.length + drop.radius) continue
        const angle = (1.39 - Math.atan2(dx, dy)) / 1.22
        const blade = arm.bladeWidth + drop.radius * 0.5
        if (angle >= arm.minAngle - blade && angle <= arm.maxAngle + blade) {
          drop.active = false
          break
        }
      }
    }
  }

  coverage(): number {
    let area = 0
    for (const drop of this.drops) {
      if (drop.active) area += Math.PI * drop.radius * drop.radius
    }
    return area
  }

  activeCount(): number {
    let count = 0
    for (const drop of this.drops) if (drop.active) count += 1
    return count
  }
}
