import * as THREE from "three"
import { hash2 } from "@/sim/random"
import type { RoadPath } from "@/sim/road"
import { BILLBOARD_TEXTS, DHABA_NAMES } from "./content"

interface Pose {
  x: number
  y: number
  z: number
  yaw: number
}

function poseOnRoad(road: RoadPath, s: number, lateral: number): Pose {
  const sample = road.sample(s)
  const normalX = -sample.tangentZ
  const normalZ = sample.tangentX
  return {
    x: sample.x + normalX * lateral,
    y: sample.y,
    z: sample.z + normalZ * lateral,
    yaw: Math.atan2(-sample.tangentX, -sample.tangentZ),
  }
}

function makeLightPoolTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas")
  canvas.width = 128
  canvas.height = 128
  const ctx = canvas.getContext("2d")
  if (ctx) {
    const gradient = ctx.createRadialGradient(64, 64, 4, 64, 64, 64)
    gradient.addColorStop(0, "rgba(255, 179, 71, 0.5)")
    gradient.addColorStop(0.55, "rgba(255, 145, 55, 0.14)")
    gradient.addColorStop(1, "rgba(255, 145, 55, 0)")
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, 128, 128)
  }
  return new THREE.CanvasTexture(canvas)
}

function makeDhabaSignTexture(name: string): THREE.CanvasTexture {
  const canvas = document.createElement("canvas")
  canvas.width = 512
  canvas.height = 128
  const ctx = canvas.getContext("2d")
  if (ctx) {
    ctx.fillStyle = "#160b08"
    ctx.fillRect(0, 0, 512, 128)
    ctx.strokeStyle = "#ffb347"
    ctx.lineWidth = 5
    ctx.strokeRect(8, 8, 496, 112)
    ctx.shadowColor = "#ff8c2f"
    ctx.shadowBlur = 18
    ctx.fillStyle = "#ffd083"
    ctx.font = '700 42px "Geist Variable", sans-serif'
    ctx.textAlign = "center"
    ctx.fillText(name, 256, 78)
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

function makeBillboardTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas")
  canvas.width = 512
  canvas.height = 256
  const ctx = canvas.getContext("2d")
  if (ctx) {
    ctx.fillStyle = "#101827"
    ctx.fillRect(0, 0, 512, 256)
    ctx.fillStyle = "#e7eefc"
    ctx.font = '700 44px "Geist Variable", sans-serif'
    ctx.textAlign = "center"
    ctx.fillText(BILLBOARD_TEXTS[0], 256, 118)
    ctx.fillStyle = "#f4ad4f"
    ctx.fillRect(96, 156, 320, 10)
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

interface DhabaRecord {
  group: THREE.Group
  signMaterial: THREE.MeshStandardMaterial
  index: number
}

interface TollRecord {
  group: THREE.Group
  barriers: THREE.Mesh[]
  index: number
}

export class RoadsideProps {
  readonly group = new THREE.Group()
  readonly lampPositions: Array<{ x: number; y: number; z: number; intensity: number }> = []
  private readonly road: RoadPath
  private readonly dummy = new THREE.Object3D()
  private readonly poleMesh: THREE.InstancedMesh
  private readonly armMesh: THREE.InstancedMesh
  private readonly lampMesh: THREE.InstancedMesh
  private readonly poolMesh: THREE.InstancedMesh
  private readonly treeTrunks: THREE.InstancedMesh
  private readonly treeCrowns: THREE.InstancedMesh
  private readonly guardPosts: THREE.InstancedMesh
  private readonly guardRails: THREE.InstancedMesh
  private readonly medianBushes: THREE.InstancedMesh
  private readonly dhabas: DhabaRecord[] = []
  private readonly tolls: TollRecord[] = []
  private readonly billboards: THREE.Group[] = []
  private lastPropBase = Number.NaN

  constructor(road: RoadPath) {
    this.road = road
    const poleMaterial = new THREE.MeshStandardMaterial({ color: 0x27313a, roughness: 0.5, metalness: 0.55 })
    const lampMaterial = new THREE.MeshStandardMaterial({ color: 0xffb347, emissive: 0xffb347, emissiveIntensity: 2.4 })
    this.poleMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.09, 0.13, 8.5, 8), poleMaterial, 32)
    this.armMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(11.5, 0.1, 0.1), poleMaterial, 32)
    this.lampMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.85, 0.16, 0.32), lampMaterial, 64)
    const poolGeometry = new THREE.PlaneGeometry(13, 18)
    poolGeometry.rotateX(-Math.PI / 2)
    this.poolMesh = new THREE.InstancedMesh(
      poolGeometry,
      new THREE.MeshBasicMaterial({ map: makeLightPoolTexture(), transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending }),
      64
    )
    this.treeTrunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.16, 0.24, 2.7, 6), new THREE.MeshStandardMaterial({ color: 0x15100a, roughness: 0.9 }), 150)
    this.treeCrowns = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1.7, 0), new THREE.MeshStandardMaterial({ color: 0x071407, roughness: 0.95 }), 150)
    this.guardPosts = new THREE.InstancedMesh(new THREE.BoxGeometry(0.12, 0.72, 0.12), new THREE.MeshStandardMaterial({ color: 0x8d9396, roughness: 0.38, metalness: 0.5 }), 320)
    this.guardRails = new THREE.InstancedMesh(new THREE.BoxGeometry(0.08, 0.2, 4.1), new THREE.MeshStandardMaterial({ color: 0x6f777c, roughness: 0.32, metalness: 0.65 }), 320)
    this.medianBushes = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.75, 0), new THREE.MeshStandardMaterial({ color: 0x0b220d, roughness: 0.95 }), 100)
    for (const mesh of [this.poleMesh, this.armMesh, this.lampMesh, this.poolMesh, this.treeTrunks, this.treeCrowns, this.guardPosts, this.guardRails, this.medianBushes]) {
      mesh.frustumCulled = false
      this.group.add(mesh)
    }
    for (let i = 0; i < 32; i += 1) this.lampPositions.push({ x: 0, y: -1000, z: 0, intensity: 900 })

    for (let i = 0; i < 3; i += 1) this.dhabas.push(this.buildDhaba(i))
    for (let i = 0; i < 2; i += 1) this.tolls.push(this.buildToll(i))
    for (let i = 0; i < 2; i += 1) this.billboards.push(this.buildBillboard())
    this.update(0)
  }

  private buildDhaba(index: number): DhabaRecord {
    const name = DHABA_NAMES[index % DHABA_NAMES.length]
    const group = new THREE.Group()
    const wallMaterial = new THREE.MeshStandardMaterial({ color: 0x4a3930, roughness: 0.86 })
    const roofMaterial = new THREE.MeshStandardMaterial({ color: 0x293038, roughness: 0.55, metalness: 0.3 })
    const building = new THREE.Mesh(new THREE.BoxGeometry(13, 3.2, 6), wallMaterial)
    building.position.set(0, 1.6, 0)
    const roof = new THREE.Mesh(new THREE.BoxGeometry(13.8, 0.28, 6.8), roofMaterial)
    roof.position.set(0, 3.35, 0)
    const frontGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(10.5, 2.1),
      new THREE.MeshBasicMaterial({ color: 0xffb56a, transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false })
    )
    frontGlow.position.set(0, 1.5, 3.04)
    const signTexture = makeDhabaSignTexture(name)
    const signMaterial = new THREE.MeshStandardMaterial({ map: signTexture, emissive: 0xffffff, emissiveMap: signTexture, emissiveIntensity: 1.4, roughness: 0.35 })
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(7.4, 1.85), signMaterial)
    sign.position.set(0, 4.2, 3.1)
    const apron = new THREE.Mesh(new THREE.PlaneGeometry(22, 15), new THREE.MeshStandardMaterial({ color: 0x24211c, roughness: 0.95 }))
    apron.rotation.x = -Math.PI / 2
    apron.position.set(0, 0.02, 5.5)
    group.add(building, roof, frontGlow, sign, apron)

    const bulbMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.09, 8, 6), new THREE.MeshStandardMaterial({ color: 0xffc36b, emissive: 0xffb347, emissiveIntensity: 2.5 }), 24)
    for (let i = 0; i < 24; i += 1) {
      const t = i / 23
      const x = -9 + t * 18
      const y = 3.2 - Math.sin(t * Math.PI) * 0.7
      const z = 4.1 + Math.sin(t * Math.PI * 2) * 0.4
      this.dummy.position.set(x, y, z)
      this.dummy.rotation.set(0, 0, 0)
      this.dummy.scale.setScalar(1)
      this.dummy.updateMatrix()
      bulbMesh.setMatrixAt(i, this.dummy.matrix)
    }
    group.add(bulbMesh)

    const truckMaterial = new THREE.MeshStandardMaterial({ color: 0x263b32, roughness: 0.72 })
    for (let i = 0; i < 3; i += 1) {
      const parked = new THREE.Mesh(new THREE.BoxGeometry(2.5, 2.5, 7), truckMaterial)
      parked.position.set(-7 + i * 6.5, 1.25, 9)
      parked.rotation.y = 0.15 * (i - 1)
      group.add(parked)
    }
    const cotMaterial = new THREE.MeshStandardMaterial({ color: 0x6b4b2d, roughness: 0.9 })
    for (let i = 0; i < 3; i += 1) {
      const cot = new THREE.Mesh(new THREE.BoxGeometry(2, 0.25, 1), cotMaterial)
      cot.position.set(-5 + i * 5, 0.45, 4.8)
      group.add(cot)
    }
    this.group.add(group)
    return { group, signMaterial, index }
  }

  private buildToll(index: number): TollRecord {
    const group = new THREE.Group()
    const canopyMaterial = new THREE.MeshStandardMaterial({ color: 0x1e2937, roughness: 0.5, metalness: 0.25 })
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(42, 0.55, 7), canopyMaterial)
    canopy.position.set(0, 6.4, 0)
    const strip = new THREE.Mesh(new THREE.BoxGeometry(40, 0.12, 0.18), new THREE.MeshStandardMaterial({ color: 0xffc36b, emissive: 0xffb347, emissiveIntensity: 1.7 }))
    strip.position.set(0, 6.05, -3.45)
    group.add(canopy, strip)
    const boothMaterial = new THREE.MeshStandardMaterial({ color: 0x32404a, roughness: 0.7 })
    const signMaterial = new THREE.MeshStandardMaterial({ color: 0x0b54a0, emissive: 0x0b54a0, emissiveIntensity: 0.75 })
    const barriers: THREE.Mesh[] = []
    for (let lane = 0; lane < 8; lane += 1) {
      const x = -17.5 + lane * 5
      const booth = new THREE.Mesh(new THREE.BoxGeometry(1.35, 2.5, 2.6), boothMaterial)
      booth.position.set(x + 1.9, 1.25, 0)
      const laneSign = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.7, 0.1), signMaterial)
      laneSign.position.set(x, 5.3, -3.55)
      const barrier = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.12, 0.12), new THREE.MeshStandardMaterial({ color: 0xd8d8d8, emissive: 0x442200, emissiveIntensity: 0.15 }))
      barrier.position.set(x, 1.05, -1.8)
      barriers.push(barrier)
      group.add(booth, laneSign, barrier)
    }
    this.group.add(group)
    return { group, barriers, index }
  }

  private buildBillboard(): THREE.Group {
    const group = new THREE.Group()
    const texture = makeBillboardTexture()
    const board = new THREE.Mesh(
      new THREE.PlaneGeometry(8, 4),
      new THREE.MeshStandardMaterial({ map: texture, emissive: 0xffffff, emissiveMap: texture, emissiveIntensity: 0.35, roughness: 0.5 })
    )
    board.position.y = 5
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.28, 5, 0.28), new THREE.MeshStandardMaterial({ color: 0x272c31, roughness: 0.6, metalness: 0.4 }))
    post.position.y = 2.5
    group.add(board, post)
    this.group.add(group)
    return group
  }

  update(playerS: number): void {
    const base = Math.floor((playerS - 96) / 48) * 48
    if (this.lastPropBase !== base) {
      this.lastPropBase = base
      this.updateStreetlights(base)
      this.updateTrees(base)
      this.updateGuardRails(base)
      this.updateMedianBushes(base)
    }
    this.updateDhabas(playerS)
    this.updateTolls(playerS)
    this.updateBillboards(playerS)
  }

  private setInstance(mesh: THREE.InstancedMesh, index: number, x: number, y: number, z: number, yaw: number, scale = 1): void {
    this.dummy.position.set(x, y, z)
    this.dummy.rotation.set(0, yaw, 0)
    this.dummy.scale.setScalar(scale)
    this.dummy.updateMatrix()
    mesh.setMatrixAt(index, this.dummy.matrix)
  }

  private updateStreetlights(base: number): void {
    for (let i = 0; i < 32; i += 1) {
      const s = base + i * 48
      const pose = poseOnRoad(this.road, s, 6.75)
      this.setInstance(this.poleMesh, i, pose.x, pose.y + 4.25, pose.z, pose.yaw)
      this.setInstance(this.armMesh, i, pose.x, pose.y + 8.05, pose.z, pose.yaw)
      const rightX = -Math.sin(pose.yaw + Math.PI / 2)
      const rightZ = -Math.cos(pose.yaw + Math.PI / 2)
      for (let side = 0; side < 2; side += 1) {
        const sign = side === 0 ? -1 : 1
        const lampIndex = i * 2 + side
        const lx = pose.x + rightX * sign * 5.2
        const lz = pose.z + rightZ * sign * 5.2
        this.setInstance(this.lampMesh, lampIndex, lx, pose.y + 7.9, lz, pose.yaw)
        this.setInstance(this.poolMesh, lampIndex, lx, pose.y + 0.045, lz, pose.yaw)
        const light = this.lampPositions[i]
        if (side === 0) {
          light.x = lx
          light.y = pose.y + 7.8
          light.z = lz
          light.intensity = 900
        }
      }
    }
    for (const mesh of [this.poleMesh, this.armMesh, this.lampMesh, this.poolMesh]) mesh.instanceMatrix.needsUpdate = true
  }

  private updateTrees(base: number): void {
    for (let i = 0; i < 150; i += 1) {
      const slot = Math.floor(base / 12) + i
      const s = slot * 12 + hash2(slot, 5) * 8
      const side = hash2(slot, 6) < 0.5 ? -1 : 1
      const distance = 13 + hash2(slot, 7) * 44
      const pose = poseOnRoad(this.road, s, side * distance)
      const scale = 0.7 + hash2(slot, 8) * 1.25
      this.setInstance(this.treeTrunks, i, pose.x, pose.y + 1.2 * scale, pose.z, pose.yaw, scale)
      this.setInstance(this.treeCrowns, i, pose.x, pose.y + (2.5 + hash2(slot, 9)) * scale, pose.z, pose.yaw, scale)
    }
    this.treeTrunks.instanceMatrix.needsUpdate = true
    this.treeCrowns.instanceMatrix.needsUpdate = true
  }

  private updateGuardRails(base: number): void {
    for (let i = 0; i < 160; i += 1) {
      const s = base + i * 4
      for (let side = 0; side < 2; side += 1) {
        const lateral = side === 0 ? -7.95 : 20.7
        const pose = poseOnRoad(this.road, s, lateral)
        const index = i * 2 + side
        this.setInstance(this.guardPosts, index, pose.x, pose.y + 0.36, pose.z, pose.yaw)
        this.setInstance(this.guardRails, index, pose.x, pose.y + 0.62, pose.z, pose.yaw)
      }
    }
    this.guardPosts.instanceMatrix.needsUpdate = true
    this.guardRails.instanceMatrix.needsUpdate = true
  }

  private updateMedianBushes(base: number): void {
    for (let i = 0; i < 100; i += 1) {
      const slot = Math.floor(base / 10) + i
      const s = slot * 10 + hash2(slot, 14) * 6
      const pose = poseOnRoad(this.road, s, 6.7 + (hash2(slot, 15) - 0.5) * 1.2)
      this.setInstance(this.medianBushes, i, pose.x, pose.y + 0.35, pose.z, pose.yaw, 0.8 + hash2(slot, 16) * 0.7)
    }
    this.medianBushes.instanceMatrix.needsUpdate = true
  }

  private updateDhabas(playerS: number): void {
    const firstIndex = Math.floor((playerS - 250) / 1200)
    for (let i = 0; i < this.dhabas.length; i += 1) {
      const record = this.dhabas[i]
      const index = firstIndex + i
      const s = index * 1200 + 520 + hash2(index, 77) * 520
      if (record.index !== index) {
        record.index = index
        const lateral = -(20 + hash2(index, 78) * 7)
        const pose = poseOnRoad(this.road, s, lateral)
        record.group.position.set(pose.x, pose.y, pose.z)
        record.group.rotation.y = pose.yaw + Math.PI * 0.06
      }
      const flicker = hash2(Math.floor(playerS * 3), index) < 0.04 ? 0.35 : 1
      record.signMaterial.emissiveIntensity = 1.4 * flicker
    }
  }

  private updateTolls(playerS: number): void {
    const firstIndex = Math.floor((playerS - 1600) / 4200)
    for (let i = 0; i < this.tolls.length; i += 1) {
      const record = this.tolls[i]
      const index = firstIndex + i
      const s = 1600 + index * 4200
      if (record.index !== index) {
        record.index = index
        const pose = poseOnRoad(this.road, s, 0)
        record.group.position.set(pose.x, pose.y, pose.z)
        record.group.rotation.y = pose.yaw
      }
      const distance = Math.abs(s - playerS)
      const lift = distance < 60 ? -1.05 : 0
      for (const barrier of record.barriers) barrier.rotation.z += (lift - barrier.rotation.z) * 0.08
    }
  }

  private updateBillboards(playerS: number): void {
    const firstIndex = Math.floor((playerS - 200) / 1800)
    for (let i = 0; i < this.billboards.length; i += 1) {
      const index = firstIndex + i
      const s = index * 1800 + 760
      const lateral = index % 2 === 0 ? -17 : 24
      const pose = poseOnRoad(this.road, s, lateral)
      this.billboards[i].position.set(pose.x, pose.y, pose.z)
      this.billboards[i].rotation.y = pose.yaw + (lateral < 0 ? 0.18 : -0.18)
    }
  }
}
