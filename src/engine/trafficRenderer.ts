import * as THREE from "three"
import type { RoadPath } from "@/sim/road"
import type { TrafficVehicle } from "@/sim/traffic"
import { shoulderVehicle } from "./roadsideModels"
import { buildLowTrafficVehicle, buildTruck, setVehicleLamps, updateVehicleWheels, type TruckRole } from "./truckModel"


function makePoolTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas")
  canvas.width = 64
  canvas.height = 64
  const ctx = canvas.getContext("2d")
  if (ctx) {
    const gradient = ctx.createRadialGradient(32, 32, 2, 32, 32, 32)
    gradient.addColorStop(0, "rgba(255,210,140,0.4)")
    gradient.addColorStop(1, "rgba(255,210,140,0)")
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, 64, 64)
  }
  return new THREE.CanvasTexture(canvas)
}

const headlightPoolTexture = makePoolTexture()

function addHeadlightPool(object: THREE.Group): void {
  const pool = new THREE.Mesh(
    new THREE.PlaneGeometry(6, 16),
    new THREE.MeshBasicMaterial({ map: headlightPoolTexture, color: 0xffd08a, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })
  )
  pool.rotation.x = -Math.PI / 2
  pool.position.set(0, 0.035, -7)
  pool.userData.headlightPool = true
  object.add(pool)
}

function roleFor(vehicle: TrafficVehicle): TruckRole {
  if (vehicle.kind === "car") return "car"
  if (vehicle.kind === "bus") return "bus"
  if (vehicle.kind === "slowTruck") return "slowTruck"
  return "fastTruck"
}

export class TrafficRenderer {
  detailRange = 1
  private readonly auto = shoulderVehicle(true)
  private readonly bike = shoulderVehicle(false)
  private readonly pose = new THREE.Object3D()
  readonly group = new THREE.Group()
  readonly sameObjects: THREE.Group[] = []
  readonly oncomingObjects: THREE.Group[] = []
  readonly sameRoots: THREE.Group[] = []
  readonly oncomingRoots: THREE.Group[] = []
  private readonly sameLowObjects: THREE.Group[] = []
  private readonly oncomingLowObjects: THREE.Group[] = []
  private readonly road: RoadPath

  constructor(road: RoadPath, sameCount: number, oncomingCount: number) {
    this.road = road
    this.group.add(this.auto, this.bike)
    for (let i = 0; i < sameCount; i += 1) {
      const role = i % 3 === 0 ? "slowTruck" : i % 3 === 1 ? "fastTruck" : i % 3 === 2 ? "car" : "bus"
      const object = buildTruck(role, i)
      addHeadlightPool(object)
      const low = buildLowTrafficVehicle(role, i)
      low.visible = false
      const root = new THREE.Group()
      root.add(object, low)
      root.userData.trafficPair = true
      this.sameObjects.push(object)
      this.sameLowObjects.push(low)
      this.sameRoots.push(root)
      this.group.add(root)
    }
    for (let i = 0; i < oncomingCount; i += 1) {
      const role = i % 2 === 0 ? "bus" : "car"
      const object = buildTruck(role, i + 4)
      addHeadlightPool(object)
      const low = buildLowTrafficVehicle(role, i + 4)
      low.visible = false
      const root = new THREE.Group()
      root.add(object, low)
      root.userData.trafficPair = true
      this.oncomingObjects.push(object)
      this.oncomingLowObjects.push(low)
      this.oncomingRoots.push(root)
      this.group.add(root)
    }
  }

  roots(): THREE.Group[] {
    return [...this.sameRoots, ...this.oncomingRoots]
  }

  updateShoulder(vehicles: TrafficVehicle[], playerS: number) {
    this.auto.count = this.bike.count = 0
    for (const v of vehicles) {
      if (Math.abs(v.s - playerS) > 320) continue
      const r = this.road.sample(v.s)
      const mesh = v.kind === "auto" ? this.auto : this.bike
      this.pose.position.set(r.x - r.tangentZ * v.x, r.y + Math.sin(r.banking) * v.x, r.z + r.tangentX * v.x)
      this.pose.rotation.set(0, Math.atan2(-r.tangentX, -r.tangentZ), r.banking)
      this.pose.updateMatrix()
      mesh.setMatrixAt(mesh.count++, this.pose.matrix)
      mesh.instanceMatrix.needsUpdate = true
    }
  }

  update(same: readonly TrafficVehicle[], oncoming: readonly TrafficVehicle[], maxSame: number, dt = 0, night = false, time = 0, playerS = 0): void {
    this.updateList(this.sameRoots, this.sameObjects, this.sameLowObjects, same, maxSame, false, dt, night, time, playerS)
    this.updateList(this.oncomingRoots, this.oncomingObjects, this.oncomingLowObjects, oncoming, Math.max(2, Math.ceil(maxSame * 0.7)), true, dt, night, time, playerS)
  }

  private updateList(roots: THREE.Group[], objects: THREE.Group[], lowObjects: THREE.Group[], vehicles: readonly TrafficVehicle[], maxCount: number, opposite: boolean, dt: number, night: boolean, time: number, playerS: number): void {
    for (let i = 0; i < roots.length; i += 1) {
      const root = roots[i]
      const object = objects[i]
      const low = lowObjects[i]
      const vehicle = vehicles[i]
      if (!vehicle || !vehicle.active || i >= maxCount) {
        root.visible = false
        continue
      }
      const relative = vehicle.s - playerS
      const aheadLimit = opposite ? 340 : 320
      const behindLimit = opposite ? -80 : -120
      if (relative > aheadLimit || relative < behindLimit) {
        root.visible = false
        continue
      }
      root.visible = true
      const detailed = Math.abs(relative) < this.detailRange * (opposite ? 105 : 85)
      object.visible = detailed
      low.visible = !detailed
      root.userData.mirrorHidden = !detailed
      root.userData.skipGtao = !detailed
      const sample = this.road.sample(vehicle.s)
      const normalX = -sample.tangentZ
      const normalZ = sample.tangentX
      root.position.set(sample.x + normalX * vehicle.x, sample.y, sample.z + normalZ * vehicle.x)
      root.rotation.set(0, Math.atan2(-sample.tangentX, -sample.tangentZ) + (opposite ? Math.PI : 0), sample.banking * 0.4)
      root.scale.setScalar(vehicle.kind === "car" ? 0.9 : 1)
      object.userData.kind = roleFor(vehicle)
      if (detailed) {
        updateVehicleWheels(object, vehicle.speed, dt)
        setVehicleLamps(object, {
          night,
          braking: vehicle.braking,
          indicator: vehicle.indicator,
          blinkOn: time % 0.66 < 0.33,
          headlights: true,
        })
        object.traverse((child) => {
          if (child.userData.headlightPool) (child as THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>).material.opacity = night ? 0.12 : 0
        })
      }
    }
  }
}
