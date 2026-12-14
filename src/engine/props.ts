import * as THREE from "three"
import { hash2 } from "@/sim/random"
import type { RoadPath } from "@/sim/road"
import { BILLBOARD_TEXTS, DHABA_NAMES } from "./content"
import { buildInstances, extractNodesByPrefix, findNode, type InstancedPropSet } from "./gltfProps"
import { applySway } from "./wind"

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
  private readonly treeCrownsB: THREE.InstancedMesh
  private readonly guardPosts: THREE.InstancedMesh
  private readonly guardRails: THREE.InstancedMesh
  private readonly medianBushes: THREE.InstancedMesh
  private readonly dhabas: DhabaRecord[] = []
  private readonly tolls: TollRecord[] = []
  private readonly billboards: THREE.Group[] = []
  private readonly milestones: Array<{ group: THREE.Group; canvas: HTMLCanvasElement; texture: THREE.CanvasTexture; s: number }> = []
  private readonly glbSets = new Map<string, InstancedPropSet>()
  private readonly glbFade = new Map<string, number>()
  private glbTreeBudget = 0
  private readonly catEyesWhite: THREE.InstancedMesh
  private readonly catEyesAmber: THREE.InstancedMesh
  private readonly wireMesh: THREE.InstancedMesh
  private readonly lampMaterial: THREE.MeshStandardMaterial
  private readonly poolMaterial: THREE.MeshBasicMaterial
  private readonly barrierSlots = 96
  private lastPropBase = Number.NaN

  constructor(road: RoadPath) {
    this.road = road
    const poleMaterial = new THREE.MeshStandardMaterial({ color: 0x27313a, roughness: 0.5, metalness: 0.55 })
    const lampMaterial = new THREE.MeshStandardMaterial({ color: 0xffb347, emissive: 0xffb347, emissiveIntensity: 0.25 })
    this.lampMaterial = lampMaterial
    this.poleMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.09, 0.13, 8.5, 8), poleMaterial, 32)
    this.armMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(11.5, 0.1, 0.1), poleMaterial, 32)
    this.lampMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.85, 0.16, 0.32), lampMaterial, 64)
    const poolGeometry = new THREE.PlaneGeometry(13, 18)
    poolGeometry.rotateX(-Math.PI / 2)
    this.poolMaterial = new THREE.MeshBasicMaterial({ map: makeLightPoolTexture(), transparent: true, opacity: 0.04, depthWrite: false, blending: THREE.AdditiveBlending })
    this.poolMesh = new THREE.InstancedMesh(
      poolGeometry,
      this.poolMaterial,
      64
    )
    this.treeTrunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.16, 0.24, 2.7, 6), new THREE.MeshStandardMaterial({ color: 0x4a3020, roughness: 0.88 }), 150)
    this.treeCrowns = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1.7, 1), new THREE.MeshStandardMaterial({ color: 0x245028, roughness: 0.92 }), 150)
    this.treeCrownsB = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1.15, 1), new THREE.MeshStandardMaterial({ color: 0x356b34, roughness: 0.92 }), 150)
    this.guardPosts = new THREE.InstancedMesh(new THREE.BoxGeometry(0.12, 0.72, 0.12), new THREE.MeshStandardMaterial({ color: 0x8d9396, roughness: 0.38, metalness: 0.5 }), 320)
    const railShape = new THREE.Shape()
    railShape.moveTo(-0.055, -0.14)
    railShape.lineTo(0.055, -0.1)
    railShape.lineTo(-0.055, -0.045)
    railShape.lineTo(0.055, 0)
    railShape.lineTo(-0.055, 0.045)
    railShape.lineTo(0.055, 0.1)
    railShape.lineTo(-0.055, 0.14)
    railShape.lineTo(-0.055, -0.14)
    const railGeometry = new THREE.ExtrudeGeometry(railShape, { depth: 4.1, bevelEnabled: false })
    railGeometry.translate(0, 0, -2.05)
    this.guardRails = new THREE.InstancedMesh(railGeometry, new THREE.MeshStandardMaterial({ color: 0x8f979c, roughness: 0.35, metalness: 0.7 }), 320)
    this.medianBushes = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.75, 0), new THREE.MeshStandardMaterial({ color: 0x2d6031, roughness: 0.92 }), 100)
    const catEyeGeometry = new THREE.BoxGeometry(0.12, 0.055, 0.18)
    this.catEyesWhite = new THREE.InstancedMesh(catEyeGeometry, new THREE.MeshStandardMaterial({ color: 0xdde3df, emissive: 0xffffff, emissiveIntensity: 0.12, roughness: 0.28, metalness: 0.2 }), 160)
    this.catEyesAmber = new THREE.InstancedMesh(catEyeGeometry, new THREE.MeshStandardMaterial({ color: 0xd99b28, emissive: 0xffb32d, emissiveIntensity: 0.16, roughness: 0.3, metalness: 0.2 }), 80)
    this.wireMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.025, 0.025, 1, 5), new THREE.MeshStandardMaterial({ color: 0x17191b, roughness: 0.55, metalness: 0.4 }), 48)
    applySway(this.treeCrowns.material)
    applySway(this.treeCrownsB.material)
    applySway(this.medianBushes.material)
    for (const mesh of [this.poleMesh, this.armMesh, this.lampMesh, this.poolMesh, this.treeTrunks, this.treeCrowns, this.treeCrownsB, this.guardPosts, this.guardRails, this.medianBushes, this.catEyesWhite, this.catEyesAmber, this.wireMesh]) {
      mesh.frustumCulled = false
      mesh.castShadow = mesh !== this.poolMesh
      mesh.receiveShadow = mesh !== this.poolMesh
      this.group.add(mesh)
    }
    for (let i = 0; i < 32; i += 1) this.lampPositions.push({ x: 0, y: -1000, z: 0, intensity: 900 })

    for (let i = 0; i < 3; i += 1) this.dhabas.push(this.buildDhaba(i))
    for (let i = 0; i < 2; i += 1) this.tolls.push(this.buildToll(i))
    for (let i = 0; i < 2; i += 1) this.billboards.push(this.buildBillboard())
    for (let i = 0; i < 8; i += 1) {
      const group = new THREE.Group()
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.82, 0.18), new THREE.MeshStandardMaterial({ color: 0xe8e1ce, roughness: 0.68 }))
      body.position.y = 0.41
      body.castShadow = true
      const top = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.18, 0.2), new THREE.MeshStandardMaterial({ color: 0xe4b62e, roughness: 0.58 }))
      top.position.y = 0.9
      top.castShadow = true
      const canvas = document.createElement("canvas")
      canvas.width = 128
      canvas.height = 128
      const texture = new THREE.CanvasTexture(canvas)
      texture.colorSpace = THREE.SRGBColorSpace
      const label = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.36), new THREE.MeshBasicMaterial({ map: texture, transparent: true }))
      label.position.set(0, 0.48, 0.095)
      group.add(body, top, label)
      this.group.add(group)
      this.milestones.push({ group, canvas, texture, s: 0 })
    }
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

  installGlbSet(id: string, scene: THREE.Group): void {
    if (id === "modular_electricity_poles") {
      for (const preset of ["preset_01", "preset_02", "preset_03"]) {
        const pole = findNode(scene, `${preset}_pole`)
        const subset = extractNodesByPrefix(scene, preset)
        const origin = pole ? new THREE.Vector3(pole.position.x, 0, 0) : new THREE.Vector3()
        const set = buildInstances(subset, 8, origin)
        this.glbSets.set(`${id}_${preset}`, set)
        this.glbFade.set(`${id}_${preset}`, 0)
        this.group.add(set.group)
      }
      return
    }
    const count = id.startsWith("island_tree") ? 10 : id === "street_lamp_02" ? 32 : id === "concrete_road_barrier_02" ? this.barrierSlots : id === "old_tyre" || id === "barrel_03" ? 24 : 80
    const instances = buildInstances(scene, count)
    this.glbSets.set(id, instances)
    this.glbFade.set(id, 0)
    this.group.add(instances.group)
  }

  setGlbTreeBudget(count: number): void {
    this.glbTreeBudget = Math.max(0, Math.min(10, Math.floor(count)))
  }

  private glbScale(id: string): number {
    return Math.min(1, this.glbFade.get(id) ?? 0)
  }

  private updateGlbFades(dt: number, base: number): void {
    let changed = false
    for (const [id, fade] of this.glbFade) {
      if (fade < 1) {
        this.glbFade.set(id, Math.min(1, fade + dt / 0.6))
        changed = true
      }
    }
    if (!changed) return
    this.updateStreetlights(base)
    this.updateTrees(base)
    this.updateBarriers(base)
    this.updateGroundScatter(base)
    this.updateUtilityPoles(base)
  }

  update(playerS: number, dt = 0, darkness = 1): void {
    this.lampMaterial.emissiveIntensity = 0.18 + darkness * 2.2
    this.poolMaterial.opacity = 0.025 + darkness * 0.36
    const base = Math.floor((playerS - 96) / 48) * 48
    if (this.lastPropBase !== base) {
      this.lastPropBase = base
      this.updateStreetlights(base)
      this.updateTrees(base)
      this.updateGuardRails(base)
      this.updateMedianBushes(base)
      this.updateCatEyes(base)
      this.updateBarriers(base)
      this.updateGroundScatter(base)
      this.updateUtilityPoles(base)
      this.updateMilestones(base)
    }
    this.updateGlbFades(dt, base)
    this.updateDhabas(playerS)
    this.updateTolls(playerS)
    this.updateBillboards(playerS)
    this.updateAccessories()
  }

  private setInstance(mesh: THREE.InstancedMesh, index: number, x: number, y: number, z: number, yaw: number, scale = 1): void {
    this.dummy.position.set(x, y, z)
    this.dummy.rotation.set(0, yaw, 0)
    this.dummy.scale.setScalar(scale)
    this.dummy.updateMatrix()
    mesh.setMatrixAt(index, this.dummy.matrix)
  }

  private updateStreetlights(base: number): void {
    const lamps = this.glbSets.get("street_lamp_02")
    const fade = this.glbScale("street_lamp_02")
    for (let i = 0; i < 32; i += 1) {
      const s = base + i * 48
      const pose = poseOnRoad(this.road, s, 6.75)
      this.setInstance(this.poleMesh, i, pose.x, pose.y + 4.25, pose.z, pose.yaw, Math.max(0.0001, 1 - fade))
      this.setInstance(this.armMesh, i, pose.x, pose.y + 8.05, pose.z, pose.yaw, Math.max(0.0001, 1 - fade))
      lamps?.setInstance(i, pose.x, pose.y, pose.z, pose.yaw + Math.PI / 2, Math.max(0.0001, fade * 5.0))
      const rightX = Math.cos(pose.yaw)
      const rightZ = -Math.sin(pose.yaw)
      for (let side = 0; side < 2; side += 1) {
        const sign = side === 0 ? -1 : 1
        const lampIndex = i * 2 + side
        const lx = pose.x + rightX * sign * 5.2
        const lz = pose.z + rightZ * sign * 5.2
        this.setInstance(this.lampMesh, lampIndex, lx, pose.y + 7.9, lz, pose.yaw, Math.max(0.0001, 1 - fade))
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
    const treeOne = this.glbSets.get("island_tree_01")
    const treeTwo = this.glbSets.get("island_tree_02")
    const fadeOne = this.glbScale("island_tree_01")
    const fadeTwo = this.glbScale("island_tree_02")
    const budget = this.glbTreeBudget
    let oneIndex = 0
    let twoIndex = 0
    for (let i = 0; i < 150; i += 1) {
      const slot = Math.floor(base / 12) + i
      const s = slot * 12 + hash2(slot, 5) * 8
      const side = hash2(slot, 6) < 0.5 ? -1 : 1
      const distance = 13 + hash2(slot, 7) * 44
      const pose = poseOnRoad(this.road, s, side * distance)
      const cluster = hash2(Math.floor(slot / 5), 41)
      const present = cluster > 0.22 || hash2(slot, 42) > 0.72
      const scale = present ? 0.7 + hash2(slot, 8) * 1.25 : 0.0001
      const hero = i >= 10 && i < 10 + budget && distance < 45
      const useOne = i % 2 === 0
      const activeSet = useOne ? treeOne : treeTwo
      const fade = useOne ? fadeOne : fadeTwo
      const proceduralScale = hero && activeSet ? Math.max(0.0001, scale * (1 - fade)) : scale
      this.setInstance(this.treeTrunks, i, pose.x, pose.y + 1.2 * scale, pose.z, pose.yaw, proceduralScale)
      this.setInstance(this.treeCrowns, i, pose.x, pose.y + (2.5 + hash2(slot, 9)) * scale, pose.z, pose.yaw, proceduralScale)
      const crownOffset = 0.5 + hash2(slot, 43) * 0.55
      this.setInstance(this.treeCrownsB, i, pose.x + Math.sin(pose.yaw) * crownOffset, pose.y + (3.05 + hash2(slot, 44)) * scale, pose.z + Math.cos(pose.yaw) * crownOffset, pose.yaw + 0.7, proceduralScale * 0.82)
      if (hero && activeSet) {
        const heroScale = (useOne ? 1.85 : 2.45) * Math.max(0.0001, fade)
        if (useOne) activeSet.setInstance(oneIndex++, pose.x, pose.y, pose.z, hash2(slot, 17) * Math.PI * 2, heroScale)
        else activeSet.setInstance(twoIndex++, pose.x, pose.y, pose.z, hash2(slot, 17) * Math.PI * 2, heroScale)
      }
    }
    if (treeOne) for (let i = oneIndex; i < treeOne.maxCount; i += 1) treeOne.setInstance(i, 0, -1000, 0, 0, 0.0001)
    if (treeTwo) for (let i = twoIndex; i < treeTwo.maxCount; i += 1) treeTwo.setInstance(i, 0, -1000, 0, 0, 0.0001)
    this.treeTrunks.instanceMatrix.needsUpdate = true
    this.treeCrowns.instanceMatrix.needsUpdate = true
    this.treeCrownsB.instanceMatrix.needsUpdate = true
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

  private updateCatEyes(base: number): void {
    for (let i = 0; i < 160; i += 1) {
      const laneLine = i % 4
      const slot = Math.floor(i / 4)
      const s = base + slot * 12
      const lateral = [-1.75, 1.75, 11.5, 15.1][laneLine]
      const pose = poseOnRoad(this.road, s, lateral)
      this.setInstance(this.catEyesWhite, i, pose.x, pose.y + 0.045, pose.z, pose.yaw, 1)
    }
    for (let i = 0; i < 80; i += 1) {
      const s = base + i * 12 + 6
      const pose = poseOnRoad(this.road, s, 5.28)
      this.setInstance(this.catEyesAmber, i, pose.x, pose.y + 0.045, pose.z, pose.yaw, 1)
    }
    this.catEyesWhite.instanceMatrix.needsUpdate = true
    this.catEyesAmber.instanceMatrix.needsUpdate = true
  }

  private updateBarriers(base: number): void {
    const barriers = this.glbSets.get("concrete_road_barrier_02")
    if (!barriers) return
    const fade = this.glbScale("concrete_road_barrier_02")
    for (let i = 0; i < this.barrierSlots; i += 1) {
      const s = base + i * 1.55
      const construction = Math.floor((s + 500) / 2600) !== Math.floor((base + 500) / 2600)
      const lateral = construction && i > 52 && i < 68 ? -7.2 : 6.55
      const pose = poseOnRoad(this.road, s, lateral)
      barriers.setInstance(i, pose.x, pose.y, pose.z, pose.yaw + Math.PI / 2, Math.max(0.0001, fade * 1.0))
    }
  }

  private updateGroundScatter(base: number): void {
    const shrub = this.glbSets.get("shrub_sorrel_01")
    const grass = this.glbSets.get("grass_medium_02")
    const rock = this.glbSets.get("rock_09")
    for (let i = 0; i < 80; i += 1) {
      const slot = Math.floor(base / 11) + i
      const s = slot * 11 + hash2(slot, 31) * 9
      const side = hash2(slot, 32) < 0.62 ? -1 : 1
      const median = hash2(slot, 33) < 0.24
      const lateral = median ? 5.8 + hash2(slot, 34) * 1.1 : side < 0 ? side * (9.2 + hash2(slot, 35) * 17) : 20.8 + hash2(slot, 35) * 7
      const pose = poseOnRoad(this.road, s, lateral)
      const yaw = hash2(slot, 36) * Math.PI * 2
      shrub?.setInstance(i, pose.x, pose.y, pose.z, yaw, Math.max(0.0001, this.glbScale("shrub_sorrel_01") * (1.8 + hash2(slot, 37) * 2.2)))
      grass?.setInstance(i, pose.x, pose.y, pose.z, yaw, Math.max(0.0001, this.glbScale("grass_medium_02") * (1.1 + hash2(slot, 38) * 1.6)))
      rock?.setInstance(i, pose.x, pose.y, pose.z, yaw, Math.max(0.0001, this.glbScale("rock_09") * (2.4 + hash2(slot, 39) * 3.8)))
    }
  }

  private setCylinderBetween(index: number, ax: number, ay: number, az: number, bx: number, by: number, bz: number): void {
    const dx = bx - ax
    const dy = by - ay
    const dz = bz - az
    const length = Math.max(0.001, Math.hypot(dx, dy, dz))
    this.dummy.position.set((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2)
    this.dummy.scale.set(1, length, 1)
    this.dummy.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(dx / length, dy / length, dz / length))
    this.dummy.updateMatrix()
    this.wireMesh.setMatrixAt(index, this.dummy.matrix)
  }

  private localPoint(group: THREE.Group, x: number, y: number, z: number): { x: number; y: number; z: number; yaw: number } {
    const yaw = group.rotation.y
    const cos = Math.cos(yaw)
    const sin = Math.sin(yaw)
    return {
      x: group.position.x + x * cos + z * sin,
      y: group.position.y + y,
      z: group.position.z - x * sin + z * cos,
      yaw,
    }
  }

  private updateAccessories(): void {
    const tyres = this.glbSets.get("old_tyre")
    const barrels = this.glbSets.get("barrel_03")
    if (!tyres && !barrels) return
    let tyreIndex = 0
    let barrelIndex = 0
    const tyreFade = Math.max(0.0001, this.glbScale("old_tyre"))
    const barrelFade = Math.max(0.0001, this.glbScale("barrel_03"))
    const addCluster = (group: THREE.Group) => {
      for (let i = 0; i < 3; i += 1) {
        const point = this.localPoint(group, -6.3 + i * 0.62, 0.14 + (i === 1 ? 0.16 : 0), 4.7)
        tyres?.setInstance(tyreIndex++, point.x, point.y, point.z, point.yaw + i * 0.35, tyreFade)
      }
      for (let i = 0; i < 3; i += 1) {
        const point = this.localPoint(group, 5.4 + i * 0.72, 0, 4.4 + (i % 2) * 0.42)
        barrels?.setInstance(barrelIndex++, point.x, point.y, point.z, point.yaw + i, barrelFade)
      }
    }
    for (const dhaba of this.dhabas) addCluster(dhaba.group)
    for (const toll of this.tolls) addCluster(toll.group)
    if (tyres) for (let i = tyreIndex; i < tyres.maxCount; i += 1) tyres.setInstance(i, 0, -1000, 0, 0, 0.0001)
    if (barrels) for (let i = barrelIndex; i < barrels.maxCount; i += 1) barrels.setInstance(i, 0, -1000, 0, 0, 0.0001)
  }

  private updateUtilityPoles(base: number): void {
    const one = this.glbSets.get("modular_electricity_poles_preset_01")
    const two = this.glbSets.get("modular_electricity_poles_preset_02")
    const three = this.glbSets.get("modular_electricity_poles_preset_03")
    if (!one || !two || !three) return
    const positions: Array<{ x: number; y: number; z: number; normalX: number; normalZ: number }> = []
    for (let i = 0; i < 8; i += 1) {
      const slot = Math.floor(base / 72) + i
      const s = slot * 72 + 35
      const pose = poseOnRoad(this.road, s, -13.8)
      positions.push({ x: pose.x, y: pose.y, z: pose.z, normalX: Math.cos(pose.yaw), normalZ: -Math.sin(pose.yaw) })
      const variant = slot % 6 === 0 ? one : slot % 6 === 3 ? three : two
      const id = slot % 6 === 0 ? "modular_electricity_poles_preset_01" : slot % 6 === 3 ? "modular_electricity_poles_preset_03" : "modular_electricity_poles_preset_02"
      variant.setInstance(i, pose.x, pose.y, pose.z, pose.yaw + Math.PI / 2, Math.max(0.0001, this.glbScale(id) * 1.35))
      for (const other of [one, two, three]) {
        if (other !== variant) other.setInstance(i, 0, -1000, 0, 0, 0.0001)
      }
    }
    let wireIndex = 0
    for (let i = 0; i < positions.length - 1; i += 1) {
      for (let wire = 0; wire < 3; wire += 1) {
        const offset = (wire - 1) * 0.42
        const a = positions[i]
        const b = positions[i + 1]
        const ax = a.x + a.normalX * offset
        const az = a.z + a.normalZ * offset
        const bx = b.x + b.normalX * offset
        const bz = b.z + b.normalZ * offset
        const ay = a.y + 6.9
        const by = b.y + 6.9
        const mx = (ax + bx) / 2
        const my = (ay + by) / 2 - 0.75
        const mz = (az + bz) / 2
        this.setCylinderBetween(wireIndex++, ax, ay, az, mx, my, mz)
        this.setCylinderBetween(wireIndex++, mx, my, mz, bx, by, bz)
      }
    }
    while (wireIndex < 48) this.setCylinderBetween(wireIndex++, 0, -1000, 0, 0, -1000, 0.001)
    this.wireMesh.instanceMatrix.needsUpdate = true
  }

  private drawMilestone(index: number, s: number): void {
    const milestone = this.milestones[index]
    const ctx = milestone.canvas.getContext("2d")
    if (!ctx) return
    ctx.clearRect(0, 0, 128, 128)
    ctx.fillStyle = "#1d2428"
    ctx.font = "700 28px sans-serif"
    ctx.textAlign = "center"
    ctx.fillText("NH", 64, 40)
    ctx.fillText("48", 64, 72)
    ctx.font = "700 24px sans-serif"
    ctx.fillText(`${Math.max(1, Math.round(s / 1000))} km`, 64, 108)
    milestone.texture.needsUpdate = true
  }

  private updateMilestones(base: number): void {
    const first = Math.floor((base - 100) / 1000) * 1000
    for (let i = 0; i < this.milestones.length; i += 1) {
      const s = first + i * 1000 + 20
      const milestone = this.milestones[i]
      if (milestone.s !== s) {
        milestone.s = s
        this.drawMilestone(i, s)
      }
      const pose = poseOnRoad(this.road, s, -8.65)
      milestone.group.position.set(pose.x, pose.y, pose.z)
      milestone.group.rotation.y = pose.yaw + Math.PI / 2
    }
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
