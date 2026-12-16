import * as THREE from "three"
import type { WorldSnapshot } from "@/sim/world"
import type { RoadPath } from "@/sim/road"

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function shortestAngle(angle: number): number {
  return Math.atan2(Math.sin(angle), Math.cos(angle))
}

export function chaseBank(curvature: number, speed: number): number {
  return clamp(curvature * speed * 0.9, -0.05, 0.05)
}

export function chaseFov(speed: number, acceleration: number): number {
  const speedT = clamp(speed / 27.8, 0, 1)
  const accelT = clamp(acceleration / 2, -1, 1)
  return 56 + 11 * Math.pow(speedT, 1.4) + 4 * Math.max(0, accelT)
}

export class CameraController {
  private readonly rig: THREE.Group
  private readonly road: RoadPath
  readonly camera: THREE.PerspectiveCamera
  mode: "driver" | "chase" = "driver"
  lookYaw = 0
  lookPitch = 0
  private targetYaw = 0
  private targetPitch = 0
  private dragging = false
  shakeAmplitude = 0
  reducedMotion = false
  private readonly chasePosition = new THREE.Vector3(0, 4.2, 11.5)
  private readonly chaseLook = new THREE.Vector3(0, 1.8, -18)
  private readonly chaseUp = new THREE.Vector3(0, 1, 0)
  private chaseWorldYaw = 0
  private chaseFovValue = 56
  private readonly chasePositionTarget = new THREE.Vector3()
  private readonly chaseLookTarget = new THREE.Vector3()
  private headLean = 0
  private headPitch = 0
  private chaseBankValue = 0

  constructor(rig: THREE.Group, road: RoadPath, aspect: number) {
    this.rig = rig
    this.road = road
    this.camera = new THREE.PerspectiveCamera(62, aspect, 0.05, 4800)
    this.camera.rotation.order = "YXZ"
    this.rig.add(this.camera)
  }

  setReducedMotion(reduced: boolean): void {
    this.reducedMotion = reduced
  }

  beginLook(): void {
    this.dragging = true
  }

  endLook(): void {
    this.dragging = false
  }

  drag(deltaX: number, deltaY: number): void {
    this.targetYaw = clamp(this.targetYaw - deltaX * 0.003, -Math.PI / 3, Math.PI / 3)
    this.targetPitch = clamp(this.targetPitch - deltaY * 0.0022, -Math.PI / 9, Math.PI / 9)
  }

  rigYaw(): number {
    return this.rig.rotation.y
  }

  update(dt: number, snapshot: WorldSnapshot, visualS: number): void {
    if (!this.dragging) {
      this.targetYaw += (0 - this.targetYaw) * Math.min(1, dt / 0.6)
      this.targetPitch += (0 - this.targetPitch) * Math.min(1, dt / 0.6)
    }
    this.lookYaw += (this.targetYaw - this.lookYaw) * Math.min(1, dt * 10)
    this.lookPitch += (this.targetPitch - this.lookPitch) * Math.min(1, dt * 10)

    const sample = this.road.sample(visualS)
    const normalX = -sample.tangentZ
    const normalZ = sample.tangentX
    this.rig.position.set(normalX * snapshot.x, snapshot.bumpVertical, normalZ * snapshot.x)
    const baseYaw = Math.atan2(-sample.tangentX, -sample.tangentZ)
    this.rig.rotation.set(0, baseYaw - snapshot.psi, sample.banking * 0.35)

    if (this.reducedMotion) this.shakeAmplitude = 0
    else {
      const roughness = snapshot.scraping || Math.abs(snapshot.x) > 7.3 ? 1 : 0.25
      const micro = Math.min(0.004, snapshot.speedKmh / 100 * 0.0022) * roughness
      this.shakeAmplitude = Math.min(0.02, micro + Math.abs(snapshot.acceleration) * 0.002 + Math.abs(snapshot.lateralAcceleration) * 0.001 + (snapshot.contactPulse ? 0.012 : 0) + (snapshot.scraping ? 0.012 : 0))
    }
    const shake = this.shakeAmplitude
    const t = snapshot.time
    const shakeX = shake * Math.sin(t * 57.1)
    const shakeY = shake * Math.sin(t * 49.7 + 1.3)

    if (this.mode === "driver") {
      const follow = 1 - Math.exp(-dt * 6)
      this.headLean += (clamp(snapshot.lateralAcceleration * 0.013, -0.06, 0.06) - this.headLean) * follow
      this.headPitch += (clamp(snapshot.acceleration * 0.007, -0.05, 0.02) - this.headPitch) * follow
      const lean = this.reducedMotion ? 0 : this.headLean
      this.camera.position.set(0.36 + shakeX - lean, 2.25 + shakeY, 0.26)
      this.camera.rotation.set(-0.105 + snapshot.pitch + this.lookPitch + (this.reducedMotion ? 0 : this.headPitch), this.lookYaw + lean * 0.45, snapshot.roll)
      this.camera.fov = 62 + Math.min(3, snapshot.speedKmh / 100 * 3)
    } else {
      const speedT = clamp(snapshot.speed / 27.8, 0, 1)
      const accelT = clamp(snapshot.acceleration / 2, -1, 1)
      this.chasePositionTarget.set(
        0,
        4.2 + 0.4 * speedT,
        11.5 + 2.5 * speedT + 0.6 * Math.max(0, accelT) - 0.8 * Math.max(0, -accelT)
      )
      this.chaseLookTarget.set(0, 1.8, -(18 + 10 * speedT))
      const positionRate = 9 - 3 * speedT
      const lookRate = 14
      const upRate = 5
      this.chasePosition.lerp(this.chasePositionTarget, Math.min(1, dt * positionRate))
      this.chaseLook.lerp(this.chaseLookTarget, Math.min(1, dt * lookRate))
      this.chaseUp.y += (1 - this.chaseUp.y) * Math.min(1, dt * upRate)
      const rigYaw = this.rig.rotation.y
      this.chaseWorldYaw += shortestAngle(rigYaw - this.chaseWorldYaw) * Math.min(1, dt * 3.2)
      const chaseYawSwing = clamp(shortestAngle(rigYaw - this.chaseWorldYaw), -0.35, 0.35)
      const cos = Math.cos(chaseYawSwing)
      const sin = Math.sin(chaseYawSwing)
      const px = this.chasePosition.x * cos + this.chasePosition.z * sin
      const pz = -this.chasePosition.x * sin + this.chasePosition.z * cos
      const terrainAmp = this.reducedMotion ? 0 : (0.0008 + 0.0012 * speedT) * (snapshot.scraping || Math.abs(snapshot.x) > 7.3 ? 3 : 1)
      const lowShakeX = terrainAmp * Math.sin(t * 9.7 + 0.4)
      const lowShakeY = terrainAmp * Math.sin(t * 7.9)
      this.camera.position.set(px + lowShakeX, this.chasePosition.y + lowShakeY, pz)
      const dx = this.chaseLook.x - px
      const dy = this.chaseLook.y - this.chasePosition.y
      const dz = this.chaseLook.z - pz
      const pitch = Math.atan2(dy, Math.hypot(dx, dz))
      const yaw = Math.atan2(dx, -dz)
      const bankTarget = chaseBank(sample.curvature, snapshot.speed)
      this.chaseBankValue += (bankTarget - this.chaseBankValue) * Math.min(1, dt * 4)
      this.camera.up.copy(this.chaseUp)
      this.camera.rotation.set(pitch, yaw, this.chaseBankValue)
      const fovTarget = chaseFov(snapshot.speed, snapshot.acceleration)
      this.chaseFovValue += (fovTarget - this.chaseFovValue) * Math.min(1, dt * 5)
      this.camera.fov = this.chaseFovValue
    }
    this.camera.updateProjectionMatrix()
  }
}
