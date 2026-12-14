import * as THREE from "three"
import type { RoadPath } from "@/sim/road"
import type { TrafficVehicle } from "@/sim/traffic"
import { buildTruck, setVehicleLamps, updateVehicleWheels, type TruckRole } from "./truckModel"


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
  readonly group = new THREE.Group()
  readonly sameObjects: THREE.Group[] = []
  readonly oncomingObjects: THREE.Group[] = []
  private readonly road: RoadPath

  constructor(road: RoadPath, sameCount: number, oncomingCount: number) {
    this.road = road
    for (let i = 0; i < sameCount; i += 1) {
      const object = buildTruck(i % 3 === 0 ? "slowTruck" : i % 3 === 1 ? "fastTruck" : i % 3 === 2 ? "car" : "bus", i)
      addHeadlightPool(object)
      this.sameObjects.push(object)
      this.group.add(object)
    }
    for (let i = 0; i < oncomingCount; i += 1) {
      const object = buildTruck(i % 2 === 0 ? "bus" : "car", i + 4)
      addHeadlightPool(object)
      this.oncomingObjects.push(object)
      this.group.add(object)
    }
  }

  update(same: readonly TrafficVehicle[], oncoming: readonly TrafficVehicle[], maxSame: number, dt = 0, night = false, time = 0): void {
    this.updateList(this.sameObjects, same, maxSame, false, dt, night, time)
    this.updateList(this.oncomingObjects, oncoming, Math.max(2, Math.ceil(maxSame * 0.7)), true, dt, night, time)
  }

  private updateList(objects: THREE.Group[], vehicles: readonly TrafficVehicle[], maxCount: number, opposite: boolean, dt: number, night: boolean, time: number): void {
    for (let i = 0; i < objects.length; i += 1) {
      const object = objects[i]
      const vehicle = vehicles[i]
      if (!vehicle || !vehicle.active || i >= maxCount) {
        object.visible = false
        continue
      }
      object.visible = true
      const sample = this.road.sample(vehicle.s)
      const normalX = -sample.tangentZ
      const normalZ = sample.tangentX
      object.position.set(sample.x + normalX * vehicle.x, sample.y, sample.z + normalZ * vehicle.x)
      object.rotation.set(0, Math.atan2(-sample.tangentX, -sample.tangentZ) + (opposite ? Math.PI : 0), sample.banking * 0.4)
      object.scale.setScalar(vehicle.kind === "car" ? 0.9 : 1)
      object.userData.kind = roleFor(vehicle)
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
