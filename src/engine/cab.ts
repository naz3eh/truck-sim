import { sceneryRandom } from "./preset"
import * as THREE from "three"
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js"
import type { WorldSnapshot } from "@/sim/world"
import { DeckDisplay, type DeckDisplayState } from "./deckDisplay"
import { GaugeCluster } from "./gauges"

function makeTrimTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas")
  canvas.width = 512
  canvas.height = 64
  const ctx = canvas.getContext("2d")
  if (ctx) {
    ctx.fillStyle = "#35251e"
    ctx.fillRect(0, 0, 512, 64)
    const colors = ["#d44c35", "#e6ad3d", "#2f8272", "#e8dfbd"]
    for (let x = 0; x < 512; x += 32) {
      ctx.fillStyle = colors[(x / 32) % colors.length]
      ctx.beginPath()
      ctx.moveTo(x, 32)
      ctx.lineTo(x + 16, 8)
      ctx.lineTo(x + 32, 32)
      ctx.lineTo(x + 16, 56)
      ctx.closePath()
      ctx.fill()
    }
    // Bake the warp, weft and stitched piping into the existing trim atlas.
    for (let y=0;y<64;y+=2) {
      ctx.fillStyle = y%4 ? "rgba(24,10,4,.19)" : "rgba(255,241,189,.12)"
      ctx.fillRect(0,y,512,1)
    }
    for (let x=0;x<512;x+=3) {
      ctx.fillStyle = "rgba(25,11,6,.15)"
      ctx.fillRect(x,0,1,64)
    }
    for (const y of [2,59]) {
      ctx.fillStyle = "#9b6034"
      ctx.fillRect(0,y,512,3)
      ctx.fillStyle = "#ecc68d"
      for (let x=0;x<512;x+=8) ctx.fillRect(x,y,5,1)
    }
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.wrapS = THREE.RepeatWrapping
  texture.repeat.x = 3
  return texture
}

function makeGrainTexture(kind: "vinyl" | "brushed" | "rubber"): THREE.CanvasTexture {
  const canvas = document.createElement("canvas")
  canvas.width = 256
  canvas.height = 256
  const ctx = canvas.getContext("2d")
  if (ctx) {
    ctx.fillStyle = kind === "brushed" ? "#777777" : "#4a4a4a"
    ctx.fillRect(0, 0, 256, 256)
    for (let i = 0; i < 1800; i += 1) {
      const shade = 55 + sceneryRandom() * 80
      ctx.fillStyle = `rgba(${shade},${shade},${shade},${kind === "brushed" ? 0.18 : 0.12})`
      if (kind === "brushed") ctx.fillRect(0, sceneryRandom() * 256, 256, 0.6 + sceneryRandom() * 1.4)
      else if (kind === "rubber") ctx.fillRect(sceneryRandom() * 256, sceneryRandom() * 256, 1.5, 1.5)
      else ctx.fillRect(sceneryRandom() * 256, sceneryRandom() * 256, 1 + sceneryRandom() * 2, 0.7)
    }
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.wrapS = THREE.RepeatWrapping
  texture.wrapT = THREE.RepeatWrapping
  texture.repeat.set(kind === "brushed" ? 1 : 3, kind === "brushed" ? 3 : 3)
  return texture
}

function makeSunStripTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas")
  canvas.width = 256
  canvas.height = 64
  const ctx = canvas.getContext("2d")
  if (ctx) {
    const gradient = ctx.createLinearGradient(0, 0, 0, 64)
    gradient.addColorStop(0, "rgba(48, 116, 130, 0.42)")
    gradient.addColorStop(0.65, "rgba(48, 116, 130, 0.18)")
    gradient.addColorStop(1, "rgba(48, 116, 130, 0)")
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, 256, 64)
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

function makeGlowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas")
  canvas.width = 64
  canvas.height = 64
  const ctx = canvas.getContext("2d")
  if (ctx) {
    const gradient = ctx.createRadialGradient(32, 32, 4, 32, 32, 32)
    gradient.addColorStop(0, "rgba(255, 190, 110, 0.85)")
    gradient.addColorStop(0.55, "rgba(255, 170, 90, 0.38)")
    gradient.addColorStop(1, "rgba(255, 160, 80, 0)")
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, 64, 64)
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

function makeDirtTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas")
  canvas.width = 512
  canvas.height = 256
  const ctx = canvas.getContext("2d")
  if (ctx) {
    ctx.clearRect(0, 0, 512, 256)
    for (let i = 0; i < 170; i += 1) {
      const x = sceneryRandom() * 512
      const y = sceneryRandom() * 256
      const radius = 1 + sceneryRandom() * 5
      const alpha = 0.018 + sceneryRandom() * 0.045
      const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius)
      gradient.addColorStop(0, `rgba(210, 196, 165, ${alpha})`)
      gradient.addColorStop(1, "rgba(210, 196, 165, 0)")
      ctx.fillStyle = gradient
      ctx.beginPath()
      ctx.arc(x, y, radius, 0, Math.PI * 2)
      ctx.fill()
    }
    for (let i = 0; i < 18; i += 1) {
      ctx.strokeStyle = `rgba(215, 210, 190, ${0.012 + sceneryRandom() * 0.018})`
      ctx.lineWidth = 1 + sceneryRandom() * 2
      ctx.beginPath()
      const x = sceneryRandom() * 512
      const y = sceneryRandom() * 256
      ctx.moveTo(x, y)
      ctx.quadraticCurveTo(x + 30 + sceneryRandom() * 80, y + sceneryRandom() * 18 - 9, x + 80 + sceneryRandom() * 100, y + sceneryRandom() * 26 - 13)
      ctx.stroke()
    }
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

function box(width: number, height: number, depth: number, material: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material)
  mesh.position.set(x, y, z)
  return mesh
}

function boxPart(width: number, height: number, depth: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): THREE.BoxGeometry {
  const geometry = new THREE.BoxGeometry(width, height, depth)
  geometry.rotateX(rx)
  geometry.rotateY(ry)
  geometry.rotateZ(rz)
  geometry.translate(x, y, z)
  return geometry
}

function mergedMesh(parts: THREE.BufferGeometry[], material: THREE.Material): THREE.Mesh {
  const merged = mergeGeometries(parts, false)
  for (const part of parts) part.dispose()
  return new THREE.Mesh(merged, material)
}

export class CabInterior {
  readonly group = new THREE.Group()
  readonly gauges = new GaugeCluster()
  readonly deckDisplay = new DeckDisplay()
  readonly buttons: THREE.Mesh[] = []
  readonly mirrorLeft: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>
  readonly mirrorRight: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>
  readonly wheelGroup = new THREE.Group()
  updateHands?: () => void
  private readonly garlandMesh: THREE.InstancedMesh
  private readonly nimbuGroup = new THREE.Group()
  private readonly reelLeft: THREE.Mesh
  private readonly reelRight: THREE.Mesh
  private readonly fringeMesh: THREE.InstancedMesh
  private readonly fringeCount = 43
  private readonly blades: THREE.InstancedMesh
  private readonly dummy = new THREE.Object3D()
  private readonly dashGlow: THREE.Mesh
  private readonly dirtMaterial: THREE.MeshBasicMaterial

  constructor() {
    const vinylGrain = makeGrainTexture("vinyl")
    const rubberGrain = makeGrainTexture("rubber")
    const brushedGrain = makeGrainTexture("brushed")
    const dashMaterial = new THREE.MeshStandardMaterial({ color: 0x443d36, emissive: 0x170c06, emissiveIntensity: 0.2, roughness: 0.78, metalness: 0.02, bumpMap: vinylGrain, bumpScale: 0.025 })
    const lowerMaterial = new THREE.MeshStandardMaterial({ color: 0x343338, emissive: 0x090b10, emissiveIntensity: 0.16, roughness: 0.84, bumpMap: vinylGrain, bumpScale: 0.018 })
    const metalMaterial = new THREE.MeshStandardMaterial({ color: 0x5a5954, roughness: 0.32, metalness: 0.72, roughnessMap: brushedGrain, bumpMap: brushedGrain, bumpScale: 0.01 })
    const blackMaterial = new THREE.MeshStandardMaterial({ color: 0x111318, roughness: 0.82, bumpMap: rubberGrain, bumpScale: 0.02 })
    const amberMaterial = new THREE.MeshStandardMaterial({ color: 0xffb347, emissive: 0xff9d30, emissiveIntensity: 0.7 })

    const dash = box(2.45, 0.46, 0.38, dashMaterial, 0, 1.36, -1.02)
    const trim = new THREE.Mesh(new THREE.PlaneGeometry(2.25, 0.12), new THREE.MeshStandardMaterial({ map: makeTrimTexture(), roughness: 0.8 }))
    trim.position.set(0, 1.58, -0.829)
    const padParts = [
      boxPart(2.35, .48, .32, 0, .9, -.96),
      boxPart(2.5, 0.09, 0.32, 0, 1.65, -1.05),
      new THREE.CylinderGeometry(0.045, 0.045, 2.5, 16).rotateZ(Math.PI / 2).translate(0, 1.65, -0.89),
      ...Array.from({ length: 16 }, (_, i) => boxPart(0.012, 0.018, 0.14, -0.65 + i * 0.026, 1.699, -1.04)),
    ]
    this.group.add(dash, trim)

    const cluster = new THREE.Mesh(
      new THREE.PlaneGeometry(0.78, 0.39),
      new THREE.MeshStandardMaterial({ map: this.gauges.texture, emissive: 0xffffff, emissiveMap: this.gauges.texture, emissiveIntensity: 0.78, roughness: 0.45 })
    )
    cluster.position.set(0.47, 1.66, -0.825)
    this.group.add(cluster)

    const deckFace = box(0.72, 0.24, 0.07, metalMaterial, -0.25, 1.32, -0.8)
    const lcd = new THREE.Mesh(
      new THREE.PlaneGeometry(0.46, 0.115),
      new THREE.MeshStandardMaterial({ map: this.deckDisplay.texture, emissive: 0xffffff, emissiveMap: this.deckDisplay.texture, emissiveIntensity: 1.1, roughness: 0.4 })
    )
    lcd.position.set(-0.25, 1.365, -0.758)
    this.group.add(deckFace, lcd)

    const reelGeometry = new THREE.TorusGeometry(0.035, 0.008, 6, 18)
    this.reelLeft = new THREE.Mesh(reelGeometry, blackMaterial)
    this.reelRight = new THREE.Mesh(reelGeometry, blackMaterial)
    this.reelLeft.position.set(-0.43, 1.26, -0.758)
    this.reelRight.position.set(-0.32, 1.26, -0.758)
    this.group.add(this.reelLeft, this.reelRight)

    const buttonGeometry = new THREE.BoxGeometry(0.055, 0.032, 0.022)
    const actions = ["previous", "play", "next", "mute", "volumeDown", "volumeUp"]
    for (let i = 0; i < actions.length; i += 1) {
      const button = new THREE.Mesh(buttonGeometry, blackMaterial.clone())
      button.position.set(-0.48 + i * 0.092, 1.215, -0.75)
      button.userData.radioAction = actions[i]
      button.userData.accessibleName = actions[i]
      this.buttons.push(button)
      this.group.add(button)
    }

    this.dashGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.1, 0.3),
      new THREE.MeshBasicMaterial({ map: makeGlowTexture(), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })
    )
    this.dashGlow.position.set(0, 1.52, -0.76)
    this.group.add(this.dashGlow)

    const wheelMaterial = new THREE.MeshStandardMaterial({ color: 0x101114, roughness: 0.68, bumpMap: rubberGrain, bumpScale: 0.018 })
    const wheelParts: THREE.BufferGeometry[] = [new THREE.TorusGeometry(0.25, 0.018, 10, 64)]
    for (const rotation of [0, (Math.PI * 2) / 3, (Math.PI * 4) / 3]) {
      const spoke = new THREE.BoxGeometry(0.036, 0.25, 0.025)
      spoke.translate(0, -0.121, 0)
      spoke.rotateZ(rotation)
      wheelParts.push(spoke)
    }
    wheelParts.push(new THREE.CylinderGeometry(.085, .085, .03, 24).rotateX(Math.PI / 2))
    this.wheelGroup.add(mergedMesh(wheelParts, wheelMaterial))
    this.wheelGroup.position.set(0.38, 1.53, -0.56)
    this.wheelGroup.rotation.x = -0.54
    const column = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.07, 0.42, 18), blackMaterial)
    column.rotation.x = Math.PI / 2 - 0.54
    column.position.set(0.38, 1.42, -0.74)
    const cabin = mergedMesh([
      ...padParts,
      boxPart(2.05, 0.022, 0.065, 0, 3.0, -1.39),
      new THREE.CylinderGeometry(0.018, 0.028, 0.63, 12).translate(-0.04, 0.97, -0.34),
      new THREE.SphereGeometry(0.055, 16, 10).translate(-0.04, 1.3, -0.34),
      new THREE.CylinderGeometry(0.065, 0.14, 0.23, 12).translate(-0.04, 0.77, -0.34),
      boxPart(0.11, 0.09, 0.6, 1.14, 1.21, -0.25),
      boxPart(2.65, 0.08, 2.4, 0, 0.62, -0.1),
      boxPart(0.12, 1.05, 2, 1.24, 1.18, -0.15),
      boxPart(0.12, 1.05, 2, -1.24, 1.18, -0.15),
      boxPart(2.6, 0.62, 0.1, 0, 0.99, -1.14),
      boxPart(0.84, 0.04, 0.22, 0.47, 1.86, -0.91),
    ], lowerMaterial)
    this.group.add(this.wheelGroup, column, cabin)

    const pillars = [
      boxPart(0.02, 1.52, 0.03, -1.58, 2.24, -1.34, 0, 0, -0.12),
      boxPart(0.02, 1.52, 0.03, 1.58, 2.24, -1.34, 0, 0, 0.12),
      boxPart(8.0, 0.06, 2.4, 0, 3.22, -0.2),
      boxPart(8.0, 0.2, 0.07, 0, 3.09, -1.4),
    ]
    const sunStrip = new THREE.Mesh(
      new THREE.PlaneGeometry(3.18, 0.34),
      new THREE.MeshBasicMaterial({ map: makeSunStripTexture(), transparent: true, depthWrite: false, opacity: 0.72 })
    )
    sunStrip.position.set(0, 2.82, -1.365)
    this.dirtMaterial = new THREE.MeshBasicMaterial({ map: makeDirtTexture(), transparent: true, depthWrite: false, opacity: 0.025, blending: THREE.AdditiveBlending })
    const dirtLayer = new THREE.Mesh(new THREE.PlaneGeometry(3.18, 1.52), this.dirtMaterial)
    dirtLayer.position.set(0, 2.18, -1.372)
    this.group.add(sunStrip, dirtLayer)

    const fringeColors = [0xb93849, 0xeab43e, 0x2c8273, 0x942881]
    this.fringeMesh = new THREE.InstancedMesh(mergeGeometries([
      new THREE.CylinderGeometry(.004,.005,.11,5).translate(0,-.055,0),
      new THREE.SphereGeometry(.022,8,6).translate(0,-.111,0),
      new THREE.CylinderGeometry(.008,.023,.051,7).translate(0,-.151,0)
    ]), new THREE.MeshStandardMaterial({ roughness: .9 }), this.fringeCount)
    for (let i = 0; i < this.fringeCount; i += 1) {
      const color = new THREE.Color(fringeColors[i % fringeColors.length])
      this.fringeMesh.setColorAt(i, color)
      this.dummy.position.set(-1.45 + i * .08, 2.89, -1.28)
      this.dummy.rotation.set(0, 0, 0)
      this.dummy.scale.setScalar(1)
      this.dummy.updateMatrix()
      this.fringeMesh.setMatrixAt(i, this.dummy.matrix)
    }
    if (this.fringeMesh.instanceColor) this.fringeMesh.instanceColor.needsUpdate = true
    this.group.add(this.fringeMesh)

    const mirrorMaterial = new THREE.MeshBasicMaterial({ color: 0x080b10 })
    this.mirrorLeft = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.22), mirrorMaterial)
    this.mirrorRight = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.22), mirrorMaterial.clone())
    this.mirrorLeft.position.set(-1.72, 2.0, -1.635)
    this.mirrorRight.position.set(1.72, 2.0, -1.635)
    this.mirrorLeft.rotation.y = 0.28
    this.mirrorRight.rotation.y = -0.28
    const armMaterial = new THREE.MeshStandardMaterial({ color: 0x111418, roughness: 0.6, metalness: 0.35 })
    const armsAndHandles = mergedMesh([
      ...pillars,
      boxPart(0.39, 0.27, 0.025, -1.72, 2.0, -1.65, 0, 0.28, 0),
      boxPart(0.39, 0.27, 0.025, 1.72, 2.0, -1.65, 0, -0.28, 0),
      boxPart(0.02, 0.02, 0.62, -1.52, 1.9, -1.18, 0, -0.3, 0),
      boxPart(0.02, 0.02, 0.62, 1.52, 1.9, -1.18, 0, 0.3, 0),
      boxPart(0.05, 0.34, 0.05, -1.18, 1.55, -0.46),
      boxPart(0.05, 0.34, 0.05, 1.18, 1.55, -0.46),
    ], armMaterial)
    this.group.add(this.mirrorLeft, this.mirrorRight, armsAndHandles)

    const beadGeometry = new THREE.SphereGeometry(0.032, 8, 6)
    const beadMaterial = new THREE.MeshStandardMaterial({ color: 0xff9f1f, emissive: 0xb34b00, emissiveIntensity: 0.22, roughness: 0.7 })
    this.garlandMesh = new THREE.InstancedMesh(beadGeometry, beadMaterial, 14)
    this.group.add(this.garlandMesh)

    const thread = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.28, 6), blackMaterial)
    thread.position.y = -0.14
    const lemon = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), new THREE.MeshStandardMaterial({ color: 0xd8c832, roughness: 0.72 }))
    lemon.position.y = -0.3
    this.nimbuGroup.add(thread, lemon)
    const chilliParts: THREE.BufferGeometry[] = []
    for (let i = 0; i < 5; i += 1) {
      const chilli = new THREE.ConeGeometry(0.016, 0.075, 8)
      chilli.rotateZ(0.4)
      chilli.translate(Math.cos((i / 5) * Math.PI * 2) * 0.035, -0.25, Math.sin((i / 5) * Math.PI * 2) * 0.035)
      chilliParts.push(chilli)
    }
    this.nimbuGroup.add(mergedMesh(chilliParts, new THREE.MeshStandardMaterial({ color: 0x1f8b37, roughness: 0.75 })))
    this.nimbuGroup.position.set(-1.03, 2.02, -0.55)
    this.group.add(this.nimbuGroup)

    const wiperMaterial = new THREE.MeshStandardMaterial({ color: 0x050607, roughness: 0.5, metalness: 0.35 })
    this.blades = new THREE.InstancedMesh(mergeGeometries([
      boxPart(.017, .73, .016, -.018, .365, 0),
      boxPart(.027, .97, .018, 0, .70, 0),
      boxPart(.054, .055, .024, 0, .69, 0),
    ]), wiperMaterial, 2)
    this.blades.frustumCulled = false
    this.group.add(this.blades)

    const dashReflection = new THREE.Mesh(
      new THREE.PlaneGeometry(1.9, 0.34),
      new THREE.MeshBasicMaterial({ color: 0xffa349, transparent: true, opacity: 0.008, blending: THREE.AdditiveBlending, depthWrite: false })
    )
    dashReflection.position.set(0, 1.72, -1.1)
    this.group.add(dashReflection)

    const seat = box(1.7, 0.28, 0.75, new THREE.MeshStandardMaterial({ color: 0x27211f, roughness: 0.9 }), 0.1, 0.45, 0.55)
    this.group.add(seat)
    void amberMaterial
  }

  setSunGlare(dayBlend: number): void {
    this.dirtMaterial.opacity = 0.012 + dayBlend * 0.04
  }

  update(dt: number, snapshot: WorldSnapshot, deckState: DeckDisplayState, highBeam: boolean, headlightsOn: boolean, engineRunning: boolean, reducedMotion: boolean, indicator: "off" | "left" | "right" | "hazard" = "off", cruiseKmh = 0): void {
    this.gauges.update(dt, snapshot.speedKmh, snapshot.rpm, snapshot.tripKm, snapshot.gearLabel, highBeam, headlightsOn, !engineRunning && snapshot.speedKmh < 0.5, snapshot.wiperThump, indicator, cruiseKmh)
    this.deckDisplay.update(dt, deckState)
    const jitter = reducedMotion ? 0 : Math.sin(snapshot.time * 81) * Math.min(0.01, snapshot.speedKmh / 100 * 0.008)
    this.wheelGroup.rotation.z = -snapshot.steeringVisual * (Math.PI / 180) + jitter
    this.updateHands?.()
    if (deckState.playing) {
      this.reelLeft.rotation.z += dt * 3.8
      this.reelRight.rotation.z += dt * 3.2
    }

    for (let i = 0; i < snapshot.garland.beads.length; i += 1) {
      const bead = snapshot.garland.beads[i]
      this.dummy.position.set(bead.x * 0.72 + .35, 2.81 + bead.y * 0.45, -1.21 + bead.z * 0.7)
      const scale = i % 2 === 0 ? 1.08 : 0.92
      this.dummy.scale.setScalar(scale)
      this.dummy.rotation.set(0, 0, 0)
      this.dummy.updateMatrix()
      this.garlandMesh.setMatrixAt(i, this.dummy.matrix)
    }
    this.garlandMesh.instanceMatrix.needsUpdate = true
    this.nimbuGroup.rotation.x = snapshot.nimbu.thetaZ * (reducedMotion ? 0.5 : 1)
    this.nimbuGroup.rotation.z = snapshot.nimbu.thetaX * (reducedMotion ? 0.5 : 1)
    for (let i = 0; i < this.fringeCount; i += 1) {
      this.dummy.position.set(-1.45 + i * .08, 2.89, -1.28)
      const swing = reducedMotion ? 0 : snapshot.nimbu.thetaX + snapshot.lateralAcceleration * .035
      const bob = reducedMotion ? 0 : snapshot.bumpVertical * 2 + snapshot.nimbu.thetaZ + snapshot.acceleration * .06
      this.dummy.rotation.set(bob, 0, swing + bob * Math.sin(i * .63))
      this.dummy.scale.set(1, i % 7 === 0 ? 1.65 : .88 + .22 * (i % 2), 1)
      this.dummy.updateMatrix()
      this.fringeMesh.setMatrixAt(i, this.dummy.matrix)
    }
    this.fringeMesh.instanceMatrix.needsUpdate = true
    this.dummy.rotation.set(0, 0, -1.39 + snapshot.wiperAngle * 1.22)
    this.dummy.scale.setScalar(1)
    for (let i = 0; i < 2; i++) {
      this.dummy.position.set(i ? .57 : -.96, 1.66, -1.32)
      this.dummy.updateMatrix()
      this.blades.setMatrixAt(i, this.dummy.matrix)
    }
    this.blades.instanceMatrix.needsUpdate = true
  }

  setDashGlow(nightBlend: number, goldenBlend: number, engineRunning: boolean): void {
    const level = Math.min(1, nightBlend + goldenBlend * 0.3)
    ;(this.dashGlow.material as THREE.MeshBasicMaterial).opacity = level * (engineRunning ? 0.16 : 0.07)
  }
}
