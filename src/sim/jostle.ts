function clampMagnitude(x: number, z: number, max: number): [number, number] {
  const length = Math.hypot(x, z)
  if (length <= max || length === 0) return [x, z]
  return [(x / length) * max, (z / length) * max]
}

interface Bead {
  x: number
  y: number
  z: number
  px: number
  py: number
  pz: number
}

export class Garland {
  readonly beads: Bead[] = []
  readonly restLength: number
  private readonly hookLeft = { x: -0.55, y: 0, z: 0 }
  private readonly hookRight = { x: 0.55, y: 0, z: 0 }

  constructor(count = 14) {
    this.restLength = 1.1 / (count - 1)
    for (let i = 0; i < count; i += 1) {
      const t = i / (count - 1)
      const x = -0.55 + 1.1 * t
      const y = -0.17 * Math.sin(Math.PI * t)
      this.beads.push({ x, y, z: 0, px: x, py: y, pz: 0 })
    }
  }

  step(dt: number, longitudinal: number, lateral: number, vertical: number, idleShake: number, time: number): void {
    const scale = Math.min(dt, 1 / 30)
    const tremor = idleShake * Math.sin(time * Math.PI * 40) * 0.001
    for (let i = 1; i < this.beads.length - 1; i += 1) {
      const bead = this.beads[i]
      const vx = (bead.x - bead.px) * 0.985
      const vy = (bead.y - bead.py) * 0.985
      const vz = (bead.z - bead.pz) * 0.985
      bead.px = bead.x
      bead.py = bead.y
      bead.pz = bead.z
      bead.x += vx + lateral * scale * scale + tremor
      bead.y += vy + (-9.81 + vertical) * scale * scale * 0.08
      bead.z += vz + longitudinal * scale * scale
    }
    this.pinEnds()
    for (let iteration = 0; iteration < 4; iteration += 1) {
      for (let i = 0; i < this.beads.length - 1; i += 1) {
        this.solvePair(this.beads[i], this.beads[i + 1], i === 0, i + 1 === this.beads.length - 1)
      }
      this.pinEnds()
    }
  }

  private pinEnds(): void {
    const first = this.beads[0]
    const last = this.beads[this.beads.length - 1]
    first.x = this.hookLeft.x
    first.y = this.hookLeft.y
    first.z = this.hookLeft.z
    first.px = first.x
    first.py = first.y
    first.pz = first.z
    last.x = this.hookRight.x
    last.y = this.hookRight.y
    last.z = this.hookRight.z
    last.px = last.x
    last.py = last.y
    last.pz = last.z
  }

  private solvePair(a: Bead, b: Bead, aFixed: boolean, bFixed: boolean): void {
    const dx = b.x - a.x
    const dy = b.y - a.y
    const dz = b.z - a.z
    const distance = Math.max(0.00001, Math.hypot(dx, dy, dz))
    const diff = (distance - this.restLength) / distance
    const aWeight = aFixed ? 0 : bFixed ? 1 : 0.5
    const bWeight = bFixed ? 0 : aFixed ? 1 : 0.5
    a.x += dx * diff * aWeight
    a.y += dy * diff * aWeight
    a.z += dz * diff * aWeight
    b.x -= dx * diff * bWeight
    b.y -= dy * diff * bWeight
    b.z -= dz * diff * bWeight
  }

  spacingError(): number {
    let worst = 0
    for (let i = 0; i < this.beads.length - 1; i += 1) {
      const a = this.beads[i]
      const b = this.beads[i + 1]
      const distance = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z)
      worst = Math.max(worst, Math.abs(distance - this.restLength) / this.restLength)
    }
    return worst
  }

  kineticEnergy(): number {
    let total = 0
    for (let i = 1; i < this.beads.length - 1; i += 1) {
      const bead = this.beads[i]
      total += (bead.x - bead.px) ** 2 + (bead.y - bead.py) ** 2 + (bead.z - bead.pz) ** 2
    }
    return total
  }

  finite(): boolean {
    return this.beads.every((bead) => Number.isFinite(bead.x) && Number.isFinite(bead.y) && Number.isFinite(bead.z))
  }
}

export class NimbuMirchi {
  thetaX = 0
  thetaZ = 0
  velocityX = 0
  velocityZ = 0
  readonly length = 0.28

  step(dt: number, longitudinal: number, lateral: number): void {
    const damping = 1.55
    const ax = -(9.81 / this.length) * Math.sin(this.thetaX) - damping * this.velocityX + lateral / this.length
    const az = -(9.81 / this.length) * Math.sin(this.thetaZ) - damping * this.velocityZ + longitudinal / this.length
    this.velocityX += ax * dt
    this.velocityZ += az * dt
    ;[this.velocityX, this.velocityZ] = clampMagnitude(this.velocityX, this.velocityZ, 25)
    this.thetaX += this.velocityX * dt
    this.thetaZ += this.velocityZ * dt
    ;[this.thetaX, this.thetaZ] = clampMagnitude(this.thetaX, this.thetaZ, 1.35)
  }

  energy(): number {
    return this.velocityX * this.velocityX + this.velocityZ * this.velocityZ
  }

  finite(): boolean {
    return Number.isFinite(this.thetaX) && Number.isFinite(this.thetaZ) && Number.isFinite(this.velocityX) && Number.isFinite(this.velocityZ)
  }
}
