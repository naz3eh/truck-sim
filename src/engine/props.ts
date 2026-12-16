import { insideTunnel, route, lengthMetres, remaining, destination } from "./routes"
import * as THREE from "three"
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js"
import { hash2 } from "@/sim/random"
import type { RoadPath } from "@/sim/road"
import { BILLBOARD_TEXTS, DHABA_NAMES } from "./content"
import { buildInstances, extractNodesByPrefix, findNode, type InstancedPropSet } from "./gltfProps"
import { terrainOffset } from "./terrainHeight"
import { RoadTrees } from "./trees"
import { chaiStall, PaintedParts } from "./roadsideModels"
import { buildLowTrafficVehicle } from "./truckModel"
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

function makeBillboardTexture(text: string): THREE.CanvasTexture {
  const canvas = document.createElement("canvas")
  canvas.width = 512
  canvas.height = 256
  const ctx = canvas.getContext("2d")
  if (ctx) {
    ctx.fillStyle = "#101827"
    ctx.fillRect(0, 0, 512, 256)
    ctx.fillStyle = "#e7eefc"
    ctx.font = '900 108px "Geist Variable", sans-serif'
    ctx.textAlign = "center"
    ctx.fillText(text, 256, 138)
    ctx.fillStyle = "#f4ad4f"
    ctx.fillRect(96, 156, 320, 10)
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

interface DhabaRecord {
  parked: THREE.Group
  group: THREE.Group
  signMaterial: THREE.MeshStandardMaterial
  index: number
}

interface TollRecord {
  group: THREE.Group
  barriers: THREE.Mesh[]
  index: number
}

interface LodPropSet {
  near: InstancedPropSet
  mid: InstancedPropSet | null
  far: InstancedPropSet | null
}

interface LodCounts {
  near: number
  mid: number
  far: number
}

const LOD_NEAR_DISTANCE = 60
const SMALL_LOD_NEAR_DISTANCE = 25

function makeUtilityImpostorGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = []
  const pole = new THREE.CylinderGeometry(0.07, 0.11, 7.2, 6)
  pole.translate(0, 3.6, 0)
  parts.push(pole)
  const crossarm = new THREE.BoxGeometry(2.4, 0.1, 0.1)
  crossarm.translate(0, 6.65, 0)
  parts.push(crossarm)
  const upper = new THREE.BoxGeometry(1.55, 0.08, 0.08)
  upper.translate(0, 7.05, 0)
  parts.push(upper)
  const merged = mergeGeometries(parts, false)
  for (const part of parts) part.dispose()
  return merged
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
  private readonly guardPosts: THREE.InstancedMesh
  private readonly guardRails: THREE.InstancedMesh
  private readonly medianBushes: THREE.InstancedMesh
  private readonly dhabas: DhabaRecord[] = []
  private readonly tolls: TollRecord[] = []
  private readonly billboards: THREE.Group[] = []
  private readonly milestones: Array<{ group: THREE.Group; canvas: HTMLCanvasElement; texture: THREE.CanvasTexture; s: number }> = []
  private readonly glbSets = new Map<string, LodPropSet>()
  private readonly glbFade = new Map<string, number>()
  readonly mirrorExclusions: THREE.Object3D[] = []

  private readonly catEyesWhite: THREE.InstancedMesh
  private readonly catEyesAmber: THREE.InstancedMesh
  private readonly wireMesh: THREE.InstancedMesh
  private readonly utilityImpostors: THREE.InstancedMesh
  private readonly lampMaterial: THREE.MeshStandardMaterial
  private readonly poolMaterial: THREE.MeshBasicMaterial
  private readonly barrierSlots = 96
  private lastPropBase = Number.NaN
  private playerS = 0
  private playerX = 0
  private playerZ = 0

  readonly trees = new RoadTrees()
  private readonly stalls = chaiStall()
  private readonly transformers: THREE.InstancedMesh
  private readonly warning = new THREE.Group()
  private readonly hump: THREE.InstancedMesh

  constructor(road: RoadPath) {
    this.group.add(...this.trees.meshes)
    const transformer = new PaintedParts()
    transformer.box(0x4d5961, 1.3, 1.1, 0.9, 0, 3.9, 0)
    for (let i = -1; i <= 1; i++) transformer.box(0x342824, 0.12, 0.36, 0.12, i * 0.41, 4.55, 0)
    this.transformers = transformer.instances(2)
    const stripes = new PaintedParts()
    for (let i = 0; i < 24; i++) stripes.box(i % 2 ? 0xf4eee0 : 0x252525, 0.52, 0.13, 0.86, -6.98 + i * 0.52, 0.03, 0)
    this.hump = stripes.instances(1)
    const face = document.createElement("canvas")
    face.width = face.height = 256
    const ctx = face.getContext("2d")!
    ctx.fillStyle = "#ffc52c"
    ctx.fillRect(0, 0, 256, 256)
    ctx.strokeStyle = "#151515"
    ctx.lineWidth = 9
    ctx.strokeRect(7, 7, 242, 242)
    ctx.translate(128, 128)
    ctx.rotate(-Math.PI / 4)
    ctx.font = "900 34px sans-serif"
    ctx.fillStyle = "#141414"
    ctx.textAlign = "center"
    for (const [i, line] of ["SPEED", "BREAKER", "AHEAD"].entries()) ctx.fillText(line, 0, i * 40 - 28)
    const signMap = new THREE.CanvasTexture(face)
    signMap.colorSpace = THREE.SRGBColorSpace
    const diamond = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.7), new THREE.MeshStandardMaterial({ map: signMap, emissiveMap: signMap, emissive: 0x555555 }))
    diamond.rotation.z = Math.PI / 4
    diamond.position.y = 2.5
    this.warning.add(diamond, new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.5, 0.1).translate(0, 1.25, -0.1), new THREE.MeshStandardMaterial()))
    this.group.add(this.warning, this.stalls, this.transformers, this.hump)
    this.mirrorExclusions.push(this.stalls, this.transformers, this.hump)
    this.mirrorExclusions.push(...this.trees.meshes)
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
    const medianBushGeometry = new THREE.IcosahedronGeometry(0.75, 0)
    medianBushGeometry.scale(1.1, 0.52, 0.9)
    this.medianBushes = new THREE.InstancedMesh(medianBushGeometry, new THREE.MeshStandardMaterial({ color: 0x244d28, roughness: 0.94 }), 100)
    const catEyeGeometry = new THREE.BoxGeometry(0.12, 0.055, 0.18)
    this.catEyesWhite = new THREE.InstancedMesh(catEyeGeometry, new THREE.MeshStandardMaterial({ color: 0xdde3df, emissive: 0xffffff, emissiveIntensity: 0.12, roughness: 0.28, metalness: 0.2 }), 160)
    this.catEyesAmber = new THREE.InstancedMesh(catEyeGeometry, new THREE.MeshStandardMaterial({ color: 0xd99b28, emissive: 0xffb32d, emissiveIntensity: 0.16, roughness: 0.3, metalness: 0.2 }), 80)
    this.wireMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.017, 0.017, 1, 5), new THREE.MeshStandardMaterial({ color: 0x17191b, roughness: 0.55, metalness: 0.4 }), 84)
    this.utilityImpostors = new THREE.InstancedMesh(makeUtilityImpostorGeometry(), poleMaterial, 8)
    applySway(this.medianBushes.material)
    const smallMeshes = new Set<THREE.Object3D>([this.lampMesh, this.poolMesh, this.medianBushes, this.catEyesWhite, this.catEyesAmber, this.wireMesh, this.utilityImpostors])
    for (const mesh of [this.poleMesh, this.armMesh, this.lampMesh, this.poolMesh, this.guardPosts, this.guardRails, this.medianBushes, this.catEyesWhite, this.catEyesAmber, this.wireMesh, this.utilityImpostors]) {
      mesh.frustumCulled = false
      mesh.castShadow = !smallMeshes.has(mesh)
      mesh.receiveShadow = mesh !== this.poolMesh
      mesh.userData.skipGtao = smallMeshes.has(mesh)
      mesh.userData.mirrorHidden = smallMeshes.has(mesh)
      this.group.add(mesh)
    }
    this.mirrorExclusions.push(this.lampMesh, this.poolMesh, this.medianBushes, this.catEyesWhite, this.catEyesAmber, this.wireMesh, this.utilityImpostors)
    for (let i = 0; i < 32; i += 1) this.lampPositions.push({ x: 0, y: -1000, z: 0, intensity: 900 })

    for (let i = 0; i < 3; i += 1) this.dhabas.push(this.buildDhaba(i))
    for (let i = 0; i < 2; i += 1) this.tolls.push(this.buildToll(i))
    for (const text of BILLBOARD_TEXTS) this.billboards.push(this.buildBillboard(text))
    for (let i = 0; i < 8; i += 1) {
      const group = new THREE.Group()
      const canvas = document.createElement("canvas")
      canvas.width = 128
      canvas.height = 128
      const texture = new THREE.CanvasTexture(canvas)
      texture.colorSpace = THREE.SRGBColorSpace
      const label = new THREE.Mesh(new THREE.BoxGeometry(0.98, 1.26, 0.21), new THREE.MeshStandardMaterial({ color: 0x999999, roughness: 1, map: texture, emissiveMap: texture, emissive: 0x666666 }))
      label.position.y = 0.63
      group.scale.setScalar(1.6)
      group.add(label)
      group.userData.skipGtao = true
      group.userData.mirrorHidden = true
      this.mirrorExclusions.push(group)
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

    const parked = buildLowTrafficVehicle("slowTruck", index)
    parked.position.set(0, 0, 9)
    parked.rotation.y = Math.PI / 2
    group.add(parked)
    const cotMaterial = new THREE.MeshStandardMaterial({ color: 0x6b4b2d, roughness: 0.9 })
    const cotParts: THREE.BufferGeometry[] = []
    for (let i = 0; i < 3; i += 1) {
      const part = new THREE.BoxGeometry(2, 0.25, 1)
      part.translate(-5 + i * 5, 0.45, 4.8)
      cotParts.push(part)
    }
    const cotMerged = mergeGeometries(cotParts, false)
    const cotMesh = new THREE.Mesh(cotMerged, cotMaterial)
    group.add(cotMesh)
    for (const part of cotParts) part.dispose()
    this.group.add(group)
    group.userData.mirrorHidden = true
    this.mirrorExclusions.push(group)
    return { group, parked, signMaterial, index: NaN }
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
    const boothParts: THREE.BufferGeometry[] = []
    const laneSignParts: THREE.BufferGeometry[] = []
    for (let lane = 0; lane < 8; lane += 1) {
      const x = -17.5 + lane * 5
      const boothPart = new THREE.BoxGeometry(1.35, 2.5, 2.6)
      boothPart.translate(x + 1.9, 1.25, 0)
      boothParts.push(boothPart)
      const laneSignPart = new THREE.BoxGeometry(2.2, 0.7, 0.1)
      laneSignPart.translate(x, 5.3, -3.55)
      laneSignParts.push(laneSignPart)
      const barrier = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.12, 0.12), new THREE.MeshStandardMaterial({ color: 0xd8d8d8, emissive: 0x442200, emissiveIntensity: 0.15 }))
      barrier.position.set(x, 1.05, -1.8)
      barriers.push(barrier)
      group.add(barrier)
    }
    const booths = new THREE.Mesh(mergeGeometries(boothParts, false), boothMaterial)
    booths.castShadow = true
    const laneSigns = new THREE.Mesh(mergeGeometries(laneSignParts, false), signMaterial)
    group.add(booths, laneSigns)
    for (const part of [...boothParts, ...laneSignParts]) part.dispose()
    this.group.add(group)
    group.userData.mirrorHidden = true
    this.mirrorExclusions.push(group)
    return { group, barriers, index }
  }

  private buildBillboard(text: string): THREE.Group {
    const group = new THREE.Group()
    const texture = makeBillboardTexture(text)
    const board = new THREE.Mesh(
      new THREE.PlaneGeometry(8, 4),
      new THREE.MeshStandardMaterial({ map: texture, emissive: 0xffffff, emissiveMap: texture, emissiveIntensity: 0.35, roughness: 0.5 })
    )
    board.position.y = 5
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.28, 5, 0.28), new THREE.MeshStandardMaterial({ color: 0x272c31, roughness: 0.6, metalness: 0.4 }))
    post.position.y = 2.5
    group.add(board, post)
    this.group.add(group)
    group.userData.mirrorHidden = true
    this.mirrorExclusions.push(group)
    return group
  }

  installGlbSet(id: string, scene: THREE.Group, lodScene: THREE.Group | null = null, midScene: THREE.Group | null = null): void {
    const makeLodSet = (source: THREE.Group, lowSource: THREE.Group | null, count: number, origin = new THREE.Vector3(), midSource: THREE.Group | null = null): LodPropSet => {
      const near = buildInstances(source, count, origin)
      const mid = midSource ? buildInstances(midSource, count, origin) : null
      const far = lowSource ? buildInstances(lowSource, count, origin) : null
      for (const lod of [mid, far]) {
        if (!lod) continue
        lod.group.traverse((object) => {
          object.userData.skipGtao = true
          object.userData.mirrorHidden = true
          if (object instanceof THREE.Mesh) object.castShadow = false
        })
        lod.group.userData.mirrorHidden = true
        this.mirrorExclusions.push(lod.group)
      }
      const small = id === "shrub_sorrel_01" || id === "grass_medium_02" || id === "rock_09" || id === "old_tyre" || id === "barrel_03"
      if (small) {
        near.group.traverse((object) => {
          object.userData.skipGtao = true
          object.userData.mirrorHidden = true
          if (object instanceof THREE.Mesh) object.castShadow = false
        })
        near.group.userData.mirrorHidden = true
        this.mirrorExclusions.push(near.group)
      }
      if (!small) {
        near.group.traverse((object) => {
          object.userData.mirrorHidden = true
        })
        near.group.userData.mirrorHidden = true
        this.mirrorExclusions.push(near.group)
      }
      near.group.traverse((object) => {
        object.userData.propId = id
      })
      if (mid) mid.group.traverse((object) => {
        object.userData.propId = `${id}_mid`
      })
      if (far) far.group.traverse((object) => {
        object.userData.propId = `${id}_lod`
      })
      this.group.add(near.group)
      if (mid) this.group.add(mid.group)
      if (far) this.group.add(far.group)
      return { near, mid, far }
    }

    if (id === "modular_electricity_poles") {
      for (const preset of ["preset_01", "preset_02", "preset_03"]) {
        const pole = findNode(scene, `${preset}_pole`)
        const subset = extractNodesByPrefix(scene, preset)
        const origin = pole ? new THREE.Vector3(pole.position.x, 0, 0) : new THREE.Vector3()
        const set = makeLodSet(subset, null, 8, origin)
        this.glbSets.set(`${id}_${preset}`, set)
        this.glbFade.set(`${id}_${preset}`, 0)
      }
      return
    }
    const count = id === "street_lamp_02" ? 32 : id === "concrete_road_barrier_02" ? this.barrierSlots : id === "old_tyre" || id === "barrel_03" ? 24 : id === "shrub_sorrel_01" || id === "grass_medium_02" ? 240 : 80
    const instances = makeLodSet(scene, lodScene, count, new THREE.Vector3(), midScene)
    this.glbSets.set(id, instances)
    this.glbFade.set(id, 0)
  }

  private detailScale = 1

  setDetailScale(scale: number): void {
    this.detailScale = Math.max(0.2, Math.min(1, scale))
  }

  private highDetailDistance(id: string): number {
    if (id.startsWith("modular_electricity_poles")) return 24 * this.detailScale
    return id === "concrete_road_barrier_02" || id === "shrub_sorrel_01" || id === "grass_medium_02" || id === "rock_09" || id === "old_tyre" || id === "barrel_03" ? SMALL_LOD_NEAR_DISTANCE * this.detailScale : LOD_NEAR_DISTANCE
  }

  private newLodCounts(): LodCounts {
    return { near: 0, mid: 0, far: 0 }
  }

  private setLodInstance(set: LodPropSet, counts: LodCounts, id: string, distance: number, x: number, y: number, z: number, yaw: number, scale: number): void {
    const absolute = Math.abs(distance)
    if (absolute <= this.highDetailDistance(id) || (!set.mid && !set.far)) {
      set.near.setInstance(counts.near, x, y, z, yaw, scale)
      counts.near += 1
      return
    }
    if (set.mid && absolute <= LOD_NEAR_DISTANCE) {
      set.mid.setInstance(counts.mid, x, y, z, yaw, scale)
      counts.mid += 1
      return
    }
    if (set.far) {
      set.far.setInstance(counts.far, x, y, z, yaw, scale)
      counts.far += 1
      return
    }
    set.near.setInstance(counts.near, x, y, z, yaw, scale)
    counts.near += 1
  }

  private finishLodSet(set: LodPropSet | undefined, counts: LodCounts): void {
    if (!set) return
    set.near.setCount(counts.near)
    set.mid?.setCount(counts.mid)
    set.far?.setCount(counts.far)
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
    this.updateBarriers(base)
    this.updateGroundScatter()
    this.updateUtilityPoles(base)
  }

  update(playerS: number, dt = 0, darkness = 1): void {
    this.playerS = playerS
    const playerPose = poseOnRoad(this.road, playerS, 0)
    this.playerX = playerPose.x
    this.playerZ = playerPose.z
    this.lampMaterial.emissiveIntensity = 0.18 + darkness * 2.2
    this.poolMaterial.opacity = 0.025 + darkness * 0.36
    const base = Math.floor((playerS - 96) / 12) * 12
    if (this.lastPropBase !== base) {
      this.lastPropBase = base
      this.updateStreetlights(base)
      this.trees.update(this.road, playerS)
      this.updateGuardRails(base)
      this.updateMedianBushes(base)
      this.updateCatEyes(base)
      this.updateBarriers(base)
      this.updateGroundScatter()
      this.updateUtilityPoles(base)
      this.updateMilestones(base)
      this.updateStops(playerS)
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
    const counts = this.newLodCounts()
    let poleCount = 0
    let lampCount = 0
    for (let i = 0; i < 16; i += 1) {
      const s = base + i * 48
      const relative = s - this.playerS
      if (relative < -70 || relative > 430 || insideTunnel(s)) continue
      const pose = poseOnRoad(this.road, s, 6.75)
      const poleIndex = poleCount
      poleCount += 1
      this.setInstance(this.poleMesh, poleIndex, pose.x, pose.y + 4.25, pose.z, pose.yaw, Math.max(0.0001, 1 - fade))
      this.setInstance(this.armMesh, poleIndex, pose.x, pose.y + 8.05, pose.z, pose.yaw, Math.max(0.0001, 1 - fade))
      if (lamps) this.setLodInstance(lamps, counts, "street_lamp_02", Math.hypot(pose.x - this.playerX, pose.z - this.playerZ), pose.x, pose.y, pose.z, pose.yaw + Math.PI / 2, Math.max(0.0001, fade * 5.0))
      const rightX = Math.cos(pose.yaw)
      const rightZ = -Math.sin(pose.yaw)
      for (let side = 0; side < 2; side += 1) {
        const sign = side === 0 ? -1 : 1
        const lampIndex = lampCount
        lampCount += 1
        const lx = pose.x + rightX * sign * 5.2
        const lz = pose.z + rightZ * sign * 5.2
        this.setInstance(this.lampMesh, lampIndex, lx, pose.y + 7.9, lz, pose.yaw, Math.max(0.0001, 1 - fade))
        this.setInstance(this.poolMesh, lampIndex, lx, pose.y + 0.045, lz, pose.yaw)
        const light = this.lampPositions[poleIndex]
        if (side === 0 && light) {
          light.x = lx
          light.y = pose.y + 7.8
          light.z = lz
          light.intensity = 900
        }
      }
    }
    for (let i = poleCount; i < this.lampPositions.length; i += 1) {
      this.lampPositions[i].x = 0
      this.lampPositions[i].y = -1000
      this.lampPositions[i].z = 0
      this.lampPositions[i].intensity = 0
    }
    this.poleMesh.count = poleCount
    this.armMesh.count = poleCount
    this.lampMesh.count = lampCount
    this.poolMesh.count = lampCount
    for (const mesh of [this.poleMesh, this.armMesh, this.lampMesh, this.poolMesh]) mesh.instanceMatrix.needsUpdate = true
    this.finishLodSet(lamps, counts)
  }

  scatterStats(): { shrub: number; grass: number; rock: number; near200: number } {
    return { ...this.scatterNear200, shrub: this.lastScatterCounts.shrub, grass: this.lastScatterCounts.grass, rock: this.lastScatterCounts.rock }
  }

  private readonly scatterNear200 = { shrub: 0, grass: 0, rock: 0, near200: 0 }
  private readonly lastScatterCounts = { shrub: 0, grass: 0, rock: 0 }

  private updateGuardRails(base: number): void {
    let write = 0
    for (let i = 0; i < 120; i += 1) {
      const s = base + i * 4
      const relative = s - this.playerS
      if (relative < -80 || relative > 300) continue
      for (let side = 0; side < 2; side += 1) {
        if (side === 0 && Math.abs(s % 200 - 25) < 4) continue
        const lateral = side === 0 ? -7.95 : 20.7
        const pose = poseOnRoad(this.road, s, lateral)
        const index = write
        write += 1
        this.setInstance(this.guardPosts, index, pose.x, pose.y + 0.36, pose.z, pose.yaw)
        this.setInstance(this.guardRails, index, pose.x, pose.y + 0.62, pose.z, pose.yaw)
      }
    }
    this.guardPosts.count = write
    this.guardRails.count = write
    this.guardPosts.instanceMatrix.needsUpdate = true
    this.guardRails.instanceMatrix.needsUpdate = true
  }
  private updateMedianBushes(base: number): void {
    let write = 0
    for (let i = 0; i < 45; i += 1) {
      const slot = Math.floor(base / 10) + i
      const s = slot * 10 + hash2(slot, 14) * 6
      const relative = s - this.playerS
      if (relative < -50 || relative > 180) continue
      const pose = poseOnRoad(this.road, s, 6.7 + (hash2(slot, 15) - 0.5) * 1.2)
      this.setInstance(this.medianBushes, write, pose.x, pose.y + 0.35, pose.z, pose.yaw, 0.8 + hash2(slot, 16) * 0.7)
      write += 1
    }
    this.medianBushes.count = write
    this.medianBushes.instanceMatrix.needsUpdate = true
  }
  private updateCatEyes(base: number): void {
    let white = 0
    for (let i = 0; i < 90; i += 1) {
      const laneLine = i % 4
      const slot = Math.floor(i / 4)
      const s = base + slot * 12
      const relative = s - this.playerS
      if (relative < -50 || relative > 180) continue
      const lateral = [-1.75, 1.75, 11.5, 15.1][laneLine]
      const pose = poseOnRoad(this.road, s, lateral)
      this.setInstance(this.catEyesWhite, white, pose.x, pose.y + 0.045, pose.z, pose.yaw, 1)
      white += 1
    }
    let amber = 0
    for (let i = 0; i < 30; i += 1) {
      const s = base + i * 12 + 6
      const relative = s - this.playerS
      if (relative < -50 || relative > 180) continue
      const pose = poseOnRoad(this.road, s, 5.28)
      this.setInstance(this.catEyesAmber, amber, pose.x, pose.y + 0.045, pose.z, pose.yaw, 1)
      amber += 1
    }
    this.catEyesWhite.count = white
    this.catEyesAmber.count = amber
    this.catEyesWhite.instanceMatrix.needsUpdate = true
    this.catEyesAmber.instanceMatrix.needsUpdate = true
  }
  private updateBarriers(base: number): void {
    const barriers = this.glbSets.get("concrete_road_barrier_02")
    if (!barriers) return
    const fade = this.glbScale("concrete_road_barrier_02")
    const counts = this.newLodCounts()
    const start = Math.floor((this.playerS - 48) / 1.55) * 1.55
    for (let i = 0; i < this.barrierSlots; i += 1) {
      const s = start + i * 1.55
      const relative = s - this.playerS
      if (relative < -55 || relative > 105) continue
      const construction = Math.floor((s + 500) / 2600) !== Math.floor((base + 500) / 2600)
      const lateral = construction && i > 52 && i < 68 ? -7.2 : 6.55
      const pose = poseOnRoad(this.road, s, lateral)
      this.setLodInstance(barriers, counts, "concrete_road_barrier_02", relative, pose.x, pose.y, pose.z, pose.yaw + Math.PI / 2, Math.max(0.0001, fade))
    }
    this.finishLodSet(barriers, counts)
  }
  private updateGroundScatter(): void {
    const shrub = this.glbSets.get("shrub_sorrel_01")
    const grass = this.glbSets.get("grass_medium_02")
    const rock = this.glbSets.get("rock_09")
    const shrubCounts = this.newLodCounts()
    const grassCounts = this.newLodCounts()
    const rockCounts = this.newLodCounts()
    const shrubFade = Math.max(0.0001, this.glbScale("shrub_sorrel_01"))
    const grassFade = Math.max(0.0001, this.glbScale("grass_medium_02"))
    const rockFade = Math.max(0.0001, this.glbScale("rock_09"))
    this.scatterNear200.shrub = 0
    this.scatterNear200.grass = 0
    this.scatterNear200.rock = 0
    this.scatterNear200.near200 = 0
    const firstSlot = Math.floor((this.playerS - 60) / 5)
    for (let i = 0; i < 120; i += 1) {
      const slot = firstSlot + i
      const s = slot * 5 + hash2(slot, 50) * 3.5
      const relative = s - this.playerS
      if (relative < -60 || relative > 540) continue
      const presence = relative < 220 ? 1 : relative < 0 ? 0.9 : Math.min(0.85, 1.05 - Math.max(0, relative) / 650)
      if (hash2(slot, 51) > presence) continue
      const clumpPlants = relative < 220 ? 2 + Math.floor(hash2(slot, 52) * 2) : relative < 420 ? 1 + Math.floor(hash2(slot, 52) * 2) : 1
      const rockSlot = hash2(slot, 54) < 0.07
      for (let p = 0; p < clumpPlants; p += 1) {
        const pick = hash2(slot * 7 + p, 55)
        const kind = rockSlot && p === 0 ? "rock" : pick < 0.58 ? "grass" : pick < 0.9 ? "shrub" : "grass"
        const set = kind === "rock" ? rock : kind === "shrub" ? shrub : grass
        if (!set) continue
        const counts = kind === "rock" ? rockCounts : kind === "shrub" ? shrubCounts : grassCounts
        const fade = kind === "rock" ? rockFade : kind === "shrub" ? shrubFade : grassFade
        const id = kind === "rock" ? "rock_09" : kind === "shrub" ? "shrub_sorrel_01" : "grass_medium_02"
        const median = !rockSlot && hash2(slot * 7 + p, 56) < 0.14
        const side = hash2(slot * 7 + p, 57) < 0.5 ? -1 : 1
        const edgeGap = 4 + hash2(slot * 7 + p, 58) * 26
        const lateral = median ? 5.7 + hash2(slot * 7 + p, 59) * 1.6 : side < 0 ? -(7.75 + edgeGap) : 18.75 + edgeGap
        const clusterJitter = p === 0 ? 0 : (hash2(slot * 7 + p, 60) - 0.5) * 7
        const pose = poseOnRoad(this.road, s + clusterJitter, lateral)
        const groundY = pose.y + terrainOffset(s + clusterJitter, lateral)
        const yaw = hash2(slot * 7 + p, 61) * Math.PI * 2
        const lodDistance = Math.hypot(pose.x - this.playerX, pose.z - this.playerZ)
        const scaleBase = kind === "rock" ? 2.4 + hash2(slot * 7 + p, 62) * 3.8 : kind === "shrub" ? 1.8 + hash2(slot * 7 + p, 62) * 2.2 : 1.1 + hash2(slot * 7 + p, 62) * 1.6
        this.setLodInstance(set, counts, id, lodDistance, pose.x, groundY, pose.z, yaw, Math.max(0.0001, fade * scaleBase))
        if (kind === "rock") this.scatterNear200.rock += 1
        else if (kind === "shrub") this.scatterNear200.shrub += 1
        else this.scatterNear200.grass += 1
        if (lodDistance < 200 && relative > -30) this.scatterNear200.near200 += 1
      }
    }
    this.lastScatterCounts.shrub = shrubCounts.near + shrubCounts.mid + shrubCounts.far
    this.lastScatterCounts.grass = grassCounts.near + grassCounts.mid + grassCounts.far
    this.lastScatterCounts.rock = rockCounts.near + rockCounts.mid + rockCounts.far
    this.finishLodSet(shrub, shrubCounts)
    this.finishLodSet(grass, grassCounts)
    this.finishLodSet(rock, rockCounts)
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
    const tyreCounts = this.newLodCounts()
    const barrelCounts = this.newLodCounts()
    const tyreFade = Math.max(0.0001, this.glbScale("old_tyre"))
    const barrelFade = Math.max(0.0001, this.glbScale("barrel_03"))
    const addCluster = (group: THREE.Group) => {
      for (let i = 0; i < 3; i += 1) {
        const point = this.localPoint(group, -6.3 + i * 0.62, 0.14 + (i === 1 ? 0.16 : 0), 4.7)
        const distance = Math.hypot(point.x - this.playerX, point.z - this.playerZ)
        if (distance < 170 && tyres) this.setLodInstance(tyres, tyreCounts, "old_tyre", distance, point.x, point.y, point.z, point.yaw + i * 0.35, tyreFade)
      }
      for (let i = 0; i < 3; i += 1) {
        const point = this.localPoint(group, 5.4 + i * 0.72, 0, 4.4 + (i % 2) * 0.42)
        const distance = Math.hypot(point.x - this.playerX, point.z - this.playerZ)
        if (distance < 170 && barrels) this.setLodInstance(barrels, barrelCounts, "barrel_03", distance, point.x, point.y, point.z, point.yaw + i, barrelFade)
      }
    }
    for (const dhaba of this.dhabas) addCluster(dhaba.group)
    for (const toll of this.tolls) addCluster(toll.group)
    this.finishLodSet(tyres, tyreCounts)
    this.finishLodSet(barrels, barrelCounts)
  }
  private updateUtilityPoles(base: number): void {
    const one = this.glbSets.get("modular_electricity_poles_preset_01")
    const two = this.glbSets.get("modular_electricity_poles_preset_02")
    const three = this.glbSets.get("modular_electricity_poles_preset_03")
    const countsOne = this.newLodCounts()
    const countsTwo = this.newLodCounts()
    const countsThree = this.newLodCounts()
    const positions: Array<{ x: number; y: number; z: number; normalX: number; normalZ: number }> = []
    let impostorCount = 0
    this.transformers.count = 0
    for (let i = 0; i < 8; i += 1) {
      const slot = Math.floor(base / 72) + i
      const s = slot * 72 + 35
      const relative = s - this.playerS
      if (relative < -70 || relative > 430 || insideTunnel(s)) continue
      const pose = poseOnRoad(this.road, s, -13.8)
      const groundY = pose.y + terrainOffset(s, -13.8)
      if (slot % 6 === 0) this.setInstance(this.transformers, this.transformers.count++, pose.x, groundY, pose.z, pose.yaw)
      positions.push({ x: pose.x, y: groundY, z: pose.z, normalX: Math.cos(pose.yaw), normalZ: -Math.sin(pose.yaw) })
      const variant = slot % 6 === 0 ? one : slot % 6 === 3 ? three : two
      const counts = slot % 6 === 0 ? countsOne : slot % 6 === 3 ? countsThree : countsTwo
      const id = slot % 6 === 0 ? "modular_electricity_poles_preset_01" : slot % 6 === 3 ? "modular_electricity_poles_preset_03" : "modular_electricity_poles_preset_02"
      const lodDistance = Math.hypot(pose.x - this.playerX, pose.z - this.playerZ)
      if (variant && lodDistance <= LOD_NEAR_DISTANCE) {
        this.setLodInstance(variant, counts, id, lodDistance, pose.x, groundY, pose.z, pose.yaw + Math.PI / 2, Math.max(0.0001, this.glbScale(id) * 1.35))
      } else {
        this.setInstance(this.utilityImpostors, impostorCount, pose.x, groundY, pose.z, pose.yaw + Math.PI / 2)
        impostorCount += 1
      }
    }
    this.transformers.instanceMatrix.needsUpdate = true
    this.finishLodSet(one, countsOne)
    this.finishLodSet(two, countsTwo)
    this.finishLodSet(three, countsThree)
    this.utilityImpostors.count = impostorCount
    this.utilityImpostors.instanceMatrix.needsUpdate = true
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
        const height = (t: number) => ay + (by - ay) * t - 3.2 * t * (1 - t)
        for (let j = 0; j < 4; j++) {
          const t = j / 4, u = (j + 1) / 4
          this.setCylinderBetween(wireIndex++, ax + (bx - ax) * t, height(t), az + (bz - az) * t,
            ax + (bx - ax) * u, height(u), az + (bz - az) * u)
        }
      }
    }
    this.wireMesh.count = wireIndex
    this.wireMesh.instanceMatrix.needsUpdate = true
  }
  private drawMilestone(index: number, s: number): void {
    const milestone = this.milestones[index]
    const ctx = milestone.canvas.getContext("2d")
    if (!ctx) return
    ctx.fillStyle = "#fffef0"
    ctx.fillRect(0, 0, 128, 128)
    ctx.fillStyle = "#ffbe00"
    ctx.fillRect(0, 0, 128, 34)
    ctx.fillStyle = "#1d2428"
    ctx.font = "700 28px sans-serif"
    ctx.textAlign = "center"
    ctx.fillText(route.rain ? "EXP" : route.script==="hi" ? "NH 48" : "NH 275", 64, 27,118)
    ctx.font = "900 29px sans-serif"
    ctx.fillText(destination()[1].toUpperCase(), 64, 64, 118)
    ctx.font = "900 58px sans-serif"
    ctx.fillText(String(Math.ceil(remaining(route,s))), 64, 118)
    milestone.texture.needsUpdate = true
  }

  private updateMilestones(base: number): void {
    const first = Math.floor((base - 100) / 200) * 200
    for (let i = 0; i < this.milestones.length; i += 1) {
      const right = i >= 6
      const lateral = right ? 19.65 : -8.65
      const s = right ? Math.floor(base / 1000) * 1000 + (i - 6) * 1000 + 100 : first + i * 200 + 25
      const milestone = this.milestones[i]
      if (milestone.s !== s) {
        milestone.s = s
        this.drawMilestone(i, s)
      }
      const pose = poseOnRoad(this.road, s, lateral)
      milestone.group.visible = !insideTunnel(s) && s <= lengthMetres(route) && s > this.playerS - 60 && s < this.playerS + 360
      milestone.group.position.set(pose.x, pose.y + terrainOffset(s, lateral), pose.z)
      milestone.group.rotation.y = pose.yaw + (right ? -0.35 : 0.25)
    }
  }

  private updateStops(playerS: number) {
    this.stalls.count = 0
    for (let i = Math.floor((playerS - 140) / 500); i * 500 < playerS + 440; i++) {
      const seed = route.terrain==="ridge" ? 17 : route.terrain==="fields" ? 53 : 91
      const s = i * 500 + 37 + hash2(i,seed)*102
      if (insideTunnel(s) || hash2(i,seed+1)<.24) continue
      if (s < playerS - 75 || s > playerS + 400) continue
      const p = poseOnRoad(this.road, s, -18)
      this.setInstance(this.stalls, this.stalls.count++, p.x, p.y + terrainOffset(s, -18), p.z, p.yaw + .32 + hash2(i,seed+2)*.65)
    }
    this.stalls.instanceMatrix.needsUpdate = true
    const s = Math.ceil((playerS - 240) / 4000) * 4000 + 164
    const p = poseOnRoad(this.road, s, 0)
    this.hump.count = Number(s < playerS + 300)
    this.setInstance(this.hump, 0, p.x, p.y, p.z, p.yaw)
    this.hump.instanceMatrix.needsUpdate = true
    const sign = poseOnRoad(this.road, s - 90, -9)
    this.warning.visible = s < playerS + 400 && s > playerS + 15
    this.warning.position.set(sign.x, sign.y, sign.z)
    this.warning.rotation.y = sign.yaw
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
        record.parked.visible = index % 2 === 0
        const pose = poseOnRoad(this.road, s, lateral)
        record.group.position.set(pose.x, pose.y + terrainOffset(s, lateral), pose.z)
        record.group.rotation.y = pose.yaw + Math.PI * 0.06
      }
      record.group.visible = s > playerS - 180 && s < playerS + 560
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
      record.group.visible = s > playerS - 180 && s < playerS + 620
      const distance = Math.abs(s - playerS)
      const lift = distance < 60 ? -1.05 : 0
      for (const barrier of record.barriers) barrier.rotation.z += (lift - barrier.rotation.z) * 0.08
    }
  }

  private updateBillboards(playerS: number): void {
    const firstIndex = Math.floor((playerS - 200) / 2000)
    for (let i = 0; i < this.billboards.length; i += 1) {
      const index = firstIndex + i
      const s = index * 2000 + 760
      const lateral = index % 2 === 0 ? -17 : 24
      const pose = poseOnRoad(this.road, s, lateral)
      const board = this.billboards[Math.abs(index % 2)]
      board.visible = s > playerS - 160 && s < playerS + 540
      board.position.set(pose.x, pose.y + terrainOffset(s, lateral), pose.z)
      board.rotation.y = pose.yaw + (lateral < 0 ? 0.18 : -0.18)
    }
  }
}
