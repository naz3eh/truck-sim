import * as THREE from "three"
import type { WorldSnapshot } from "@/sim/world"
import type { RoadPath } from "@/sim/road"

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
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

  constructor(rig: THREE.Group, road: RoadPath, aspect: number) {
    this.rig = rig
    this.road = road
    this.camera = new THREE.PerspectiveCamera(62, aspect, 0.05, 4200)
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
    else this.shakeAmplitude = Math.min(0.015, Math.abs(snapshot.acceleration) * 0.002 + Math.abs(snapshot.lateralAcceleration) * 0.001 + (snapshot.contactPulse ? 0.012 : 0) + (snapshot.scraping ? 0.009 : 0))
    const shake = this.shakeAmplitude
    const t = snapshot.time
    const shakeX = shake * Math.sin(t * 57.1)
    const shakeY = shake * Math.sin(t * 49.7 + 1.3)

    if (this.mode === "driver") {
      this.camera.position.set(0.36 + shakeX, 2.25 + shakeY, 0.26)
      this.camera.rotation.set(-0.075 + snapshot.pitch + this.lookPitch, this.lookYaw, snapshot.roll)
      this.camera.fov = 62 + Math.min(3, snapshot.speedKmh / 100 * 3)
    } else {
      this.camera.position.set(0, 4.5, 12)
      this.camera.rotation.set(-0.27, 0, 0)
      this.camera.fov = 58
    }
    this.camera.updateProjectionMatrix()
  }
}
