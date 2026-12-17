import * as THREE from "three"
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js"
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js"
import { REAR_GATE_TEXTS, SIGN_DESTINATIONS } from "./content"

export type TruckRole = "slowTruck" | "fastTruck" | "player" | "car" | "bus"

const rearTextureCache = new Map<string, THREE.CanvasTexture>()
const liveryTextureCache = new Map<number, THREE.CanvasTexture>()
const busTextureCache = new Map<number, THREE.CanvasTexture>()

function makeRearGateTexture(text: string): THREE.CanvasTexture {
  const cached = rearTextureCache.get(text)
  if (cached) return cached
  const canvas = document.createElement("canvas")
  canvas.width = 1024
  canvas.height = 512
  const ctx = canvas.getContext("2d")
  if (ctx) {
    ctx.fillStyle = "#20412f"
    ctx.fillRect(0, 0, 1024, 512)
    ctx.fillStyle = "#d8482e"
    ctx.fillRect(0, 0, 1024, 52)
    ctx.fillRect(0, 460, 1024, 52)
    ctx.fillStyle = "#f4c34f"
    for (let x = 30; x < 1024; x += 86) {
      ctx.beginPath()
      ctx.moveTo(x, 8)
      ctx.lineTo(x + 28, 26)
      ctx.lineTo(x, 44)
      ctx.closePath()
      ctx.fill()
      ctx.beginPath()
      ctx.moveTo(x, 468)
      ctx.lineTo(x + 28, 486)
      ctx.lineTo(x, 504)
      ctx.closePath()
      ctx.fill()
    }
    ctx.strokeStyle = "#f2e7c9"
    ctx.lineWidth = 10
    ctx.strokeRect(30, 82, 964, 340)
    ctx.fillStyle = "#f2e7c9"
    ctx.font = 'italic 900 124px "Barlow Condensed", "Geist Variable", sans-serif'
    ctx.textAlign = "center"
    const words = text.split(" ")
    if (words.length > 2) {
      const middle = Math.ceil(words.length / 2)
      ctx.fillText(words.slice(0, middle).join(" "), 512, 222, 900)
      ctx.fillText(words.slice(middle).join(" "), 512, 355, 900)
    } else {
      ctx.fillText(text, 512, 286, 900)
    }
    for (let i = 1; i < 128; i++) {
      const x = (i * 317) % 1024
      ctx.fillStyle = "rgba(55,30,15,0.17)"
      ctx.fillRect(x, 512, 3 + i % 9, -(i * 83 % 154))
      ctx.fillRect(x, 0, 2, i * 37 % 210)
    }
    ctx.fillStyle = "#59a9c9"
    for (let x = 70; x < 1000; x += 120) {
      ctx.beginPath()
      ctx.arc(x, 410, 18, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4
  rearTextureCache.set(text, texture)
  return texture
}

export function makeLiveryTexture(variant: number): THREE.CanvasTexture {
  const cached = liveryTextureCache.get(variant)
  if (cached) return cached
  const canvas = document.createElement("canvas")
  canvas.width = 1024
  canvas.height = 512
  const ctx = canvas.getContext("2d")
  if (ctx) {
    const bases = ["#b44919", "#7d392f", "#53613a", "#355b78", "#7a5527", "#4d6c68"]
    ctx.fillStyle = bases[variant % bases.length]
    ctx.fillRect(0, 0, 1024, 512)
    ctx.fillStyle = "#e9d68a"
    ctx.fillRect(0, 342, 1024, 76)
    ctx.textAlign = "center"
    ctx.font = 'bold 98px "Noto Sans Devanagari", sans-serif'
    ctx.fillText("शुभ यात्रा", 512, 245)
    for (const x of [125,899]) {
      for (let i=0;i<10;i++) {
        const a = i*Math.PI/5
        ctx.fillStyle = i%2 ? "#167471" : "#fff2c4"
        ctx.beginPath()
        ctx.ellipse(x+Math.cos(a)*54,205+Math.sin(a)*54,40,15,a,0,Math.PI*2)
        ctx.fill()
      }
    }
    ctx.fillStyle = "#bd342e"
    ctx.fillRect(0, 356, 1024, 24)
    ctx.fillStyle = "#1f7b78"
    for (let x = 0; x < 1024; x += 64) {
      ctx.beginPath()
      ctx.moveTo(x, 356)
      ctx.lineTo(x + 32, 330)
      ctx.lineTo(x + 64, 356)
      ctx.lineTo(x + 32, 382)
      ctx.closePath()
      ctx.fill()
    }
    ctx.fillStyle = "#e8dfbd"
    for (let x = 20; x < 1024; x += 92) {
      ctx.beginPath()
      ctx.arc(x, 438, 18, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = "#d94f37"
      ctx.beginPath()
      ctx.arc(x, 438, 8, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = "#e8dfbd"
    }
    ctx.strokeStyle = "#f0c24d"
    ctx.lineWidth = 12
    ctx.beginPath()
    for (let x = 0; x <= 1024; x += 64) {
      const y = 62 + (x % 128 === 0 ? 0 : 24)
      if (x === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.stroke()
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4
  liveryTextureCache.set(variant, texture)
  return texture
}

function makeBusTexture(variant: number): THREE.CanvasTexture {
  const cached = busTextureCache.get(variant)
  if (cached) return cached
  const canvas = document.createElement("canvas")
  canvas.width = 1024
  canvas.height = 256
  const ctx = canvas.getContext("2d")
  if (ctx) {
    const accents = ["#b13a2e", "#266a9e", "#c58b26"]
    ctx.fillStyle = "#e5d9b7"
    ctx.fillRect(0, 0, 1024, 256)
    ctx.fillStyle = accents[variant % accents.length]
    ctx.fillRect(0, 132, 1024, 72)
    ctx.fillRect(0, 224, 1024, 18)
    ctx.fillStyle = "rgba(30,38,48,0.9)"
    for (let x = 70; x < 950; x += 142) ctx.fillRect(x, 44, 104, 66)
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4
  busTextureCache.set(variant, texture)
  return texture
}

function standard(color: number, roughness = 0.62, metalness = 0.08): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness })
}

function physicalPaint(color: number): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({ color, roughness: 0.32, metalness: 0.05, clearcoat: 0.6, clearcoatRoughness: 0.22 })
}

function glassMaterial(): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({ color: 0x182838, roughness: 0.08, metalness: 0.05, clearcoat: 0.8, clearcoatRoughness: 0.08, transparent: true, opacity: 0.82 })
}

function transformed(geometry: THREE.BufferGeometry, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1): THREE.BufferGeometry {
  const copy = geometry.clone()
  copy.scale(sx, sy, sz)
  copy.rotateX(rx)
  copy.rotateY(ry)
  copy.rotateZ(rz)
  copy.translate(x, y, z)
  return copy
}

function disposeAll(parts: THREE.BufferGeometry[]): void {
  for (const part of parts) part.dispose()
}

function addVertexColor(geometry: THREE.BufferGeometry, color: number): THREE.BufferGeometry {
  const count = geometry.attributes.position.count
  const values = new Float32Array(count * 3)
  const parsed = new THREE.Color(color)
  for (let i = 0; i < count; i += 1) {
    values[i * 3] = parsed.r
    values[i * 3 + 1] = parsed.g
    values[i * 3 + 2] = parsed.b
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(values, 3))
  return geometry
}

function makeWheelParts(): { tyre: THREE.BufferGeometry; metal: THREE.BufferGeometry; combined: THREE.BufferGeometry } {
  const tyreParts: THREE.BufferGeometry[] = []
  const metalParts: THREE.BufferGeometry[] = []
  const tyre = new THREE.LatheGeometry([
    new THREE.Vector2(0.26, -0.155),
    new THREE.Vector2(0.35, -0.177),
    new THREE.Vector2(0.42, -0.17),
    new THREE.Vector2(0.49, -0.11),
    new THREE.Vector2(0.5, 0),
    new THREE.Vector2(0.49, 0.11),
    new THREE.Vector2(0.42, 0.17),
    new THREE.Vector2(0.35, 0.177),
    new THREE.Vector2(0.26, 0.155),
  ], 18)
  tyreParts.push(transformed(tyre, 0, 0, 0, 0, 0, Math.PI / 2))
  const tread = new THREE.BoxGeometry(0.38, 0.035, 0.1)
  for (let i = 0; i < 12; i += 1) {
    const angle = (i / 12) * Math.PI * 2
    tyreParts.push(transformed(tread, 0, Math.cos(angle) * 0.5, Math.sin(angle) * 0.5, angle, 0, 0))
  }
  const rim = new THREE.CylinderGeometry(0.27, 0.27, 0.37, 10, 1)
  metalParts.push(transformed(rim, 0, 0, 0, 0, 0, Math.PI / 2))
  const hub = new THREE.CylinderGeometry(0.1, 0.1, 0.4, 8, 1)
  metalParts.push(transformed(hub, 0, 0, 0, 0, 0, Math.PI / 2))
  const lug = new THREE.CylinderGeometry(0.026, 0.026, 0.42, 4, 1)
  for (let i = 0; i < 8; i += 1) {
    const angle = (i / 8) * Math.PI * 2
    metalParts.push(transformed(lug, 0, Math.cos(angle) * 0.16, Math.sin(angle) * 0.16, 0, 0, Math.PI / 2))
  }
  const tyreGeometry = mergeGeometries(tyreParts, false)
  const metalGeometry = mergeGeometries(metalParts, false)
  const combined = mergeGeometries([
    addVertexColor(tyreGeometry.clone(), 0x101010),
    addVertexColor(metalGeometry.clone(), 0x9fa7ab),
  ], false)
  disposeAll([...tyreParts, ...metalParts, tyre, rim, hub, lug, tread])
  return { tyre: tyreGeometry, metal: metalGeometry, combined }
}

const wheelParts = makeWheelParts()


function contactShadow() {
  const pixels = new Uint8Array(64 * 64 * 4)
  for (let i = 0; i < 4096; i++) {
    const x = (i % 64 - 31.5) / 32
    const z = (Math.floor(i / 64) - 31.5) / 32
    pixels[4 * i + 1] = 255 * Math.max(0, 1 - x ** 4 - z ** 6)
  }
  const map = new THREE.DataTexture(pixels, 64, 64)
  map.magFilter = THREE.LinearFilter
  map.needsUpdate = true
  return map
}

const shared = {
  tyreMaterial: new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.88, metalness: 0.02 }),
  chrome: new THREE.MeshStandardMaterial({ color: 0xb9c0c4, roughness: 0.15, metalness: 1 }),
  darkMetal: new THREE.MeshStandardMaterial({ color: 0x24282d, roughness: 0.38, metalness: 0.72 }),
  wheelVertexMaterial: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.58, metalness: 0.24 }),
  lowVertexMaterial: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.08 }),
  lowLampVertexMaterial: new THREE.MeshBasicMaterial({ vertexColors: true }),
  shadow: new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.59, alphaMap: contactShadow(), depthWrite: false }),
  shadowGeometry: new THREE.PlaneGeometry(3.4, 10.5),
}

let cachedLampGlowTexture: THREE.CanvasTexture | null = null

function makeLampGlowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas")
  canvas.width = 64
  canvas.height = 64
  const ctx = canvas.getContext("2d")
  if (ctx) {
    const gradient = ctx.createRadialGradient(32, 32, 2, 32, 32, 32)
    gradient.addColorStop(0, "rgba(255,255,255,0.85)")
    gradient.addColorStop(0.4, "rgba(255,220,140,0.24)")
    gradient.addColorStop(1, "rgba(255,220,140,0)")
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, 64, 64)
  }
  return new THREE.CanvasTexture(canvas)
}

function lampGlowTexture(): THREE.CanvasTexture {
  if (!cachedLampGlowTexture) cachedLampGlowTexture = makeLampGlowTexture()
  return cachedLampGlowTexture
}

interface LampSet {
  headlights: THREE.Mesh[]
  tails: THREE.Mesh[]
  brakes: THREE.Mesh[]
  indicatorsLeft: THREE.Mesh[]
  indicatorsRight: THREE.Mesh[]
  glows: THREE.Mesh[]
}

function lampMaterial(color: number, emissive: number): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, emissive, emissiveIntensity: 0.15, roughness: 0.2, metalness: 0.05 })
}

function addLamp(group: THREE.Group, lamps: LampSet, kind: "head" | "tail" | "brake" | "indicatorLeft" | "indicatorRight", x: number, y: number, z: number, width = 0.22, height = 0.15): void {
  const color = kind === "head" ? 0xfff0c7 : kind === "indicatorLeft" || kind === "indicatorRight" ? 0xff9f1c : 0xaa1010
  const emissive = kind === "head" ? 0xffe5aa : kind === "indicatorLeft" || kind === "indicatorRight" ? 0xff9f1c : 0xff1616
  const lamp = new THREE.Mesh(new THREE.BoxGeometry(width, height, 0.06), lampMaterial(color, emissive))
  lamp.position.set(x, y, z)
  group.add(lamp)
  const glow = new THREE.Mesh(
    new THREE.PlaneGeometry(width * 3.2, height * 3.2),
    new THREE.MeshBasicMaterial({ map: lampGlowTexture(), color: emissive, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })
  )
  glow.position.set(x, y, z + (z < 0 ? -0.04 : 0.04))
  if (z < 0) glow.rotation.y = Math.PI
  group.add(glow)
  glow.userData.lampKind = kind
  lamps.glows.push(glow)
  if (kind === "head") lamps.headlights.push(lamp)
  else if (kind === "tail") lamps.tails.push(lamp)
  else if (kind === "brake") lamps.brakes.push(lamp)
  else if (kind === "indicatorLeft") lamps.indicatorsLeft.push(lamp)
  else lamps.indicatorsRight.push(lamp)
}

function addWheel(group: THREE.Group, wheels: Array<{ pivot: THREE.Group; radius: number; front: boolean }>, x: number, z: number, front: boolean, radius = 0.5): void {
  const pivot = new THREE.Group()
  pivot.position.set(x, radius, z)
  const wheelMesh = new THREE.Mesh(wheelParts.combined, shared.wheelVertexMaterial)
  wheelMesh.scale.setScalar(radius * 2)
  wheelMesh.castShadow = true
  pivot.add(wheelMesh)
  group.add(pivot)
  wheels.push({ pivot, radius, front })
}

function rounded(width: number, height: number, depth: number, radius: number, material: THREE.Material, x: number, y: number, z: number): THREE.Mesh {
  const mesh = new THREE.Mesh(new RoundedBoxGeometry(width, height, depth, 3, radius), material)
  mesh.position.set(x, y, z)
  mesh.castShadow = true
  mesh.receiveShadow = true
  return mesh
}

function addChromeParts(group: THREE.Group, parts: THREE.BufferGeometry[]): void {
  if (parts.length === 0) return
  const merged = mergeGeometries(parts, false)
  const mesh = new THREE.Mesh(merged, shared.chrome)
  mesh.castShadow = false
  group.add(mesh)
  for (const part of parts) part.dispose()
}

function buildCar(group: THREE.Group, variant: number, wheels: Array<{ pivot: THREE.Group; radius: number; front: boolean }>, lamps: LampSet): void {
  const colors = [0xd9d9d5, 0xaeb4b8, 0x9e2f2f, 0x244f86, 0x111318, 0xb9a982]
  const paint = physicalPaint(colors[variant % colors.length])
  const shape = new THREE.Shape()
  shape.moveTo(-2.05, 0.38)
  shape.lineTo(1.85, 0.38)
  shape.lineTo(2.05, 0.72)
  const pickup = variant%4===1
  const suv = variant%4===2
  shape.lineTo(suv ? 1.83 : 1.42, suv ? 1.55 : 1.02)
  shape.lineTo(suv ? 1.55 : .58, suv ? 1.67 : 1.34)
  shape.lineTo(pickup ? -.15 : -.7, 1.32)
  if (pickup) {
    shape.lineTo(-.16,1)
    shape.lineTo(-1.86,1)
  }
  shape.lineTo(-1.55, 0.9)
  shape.lineTo(-2.05, 0.72)
  shape.closePath()
  const bodyGeometry = new THREE.ExtrudeGeometry(shape, { depth: 1.72, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 2 })
  bodyGeometry.rotateY(Math.PI / 2)
  bodyGeometry.translate(-0.86, 0, 0)
  const body = new THREE.Mesh(bodyGeometry, paint)
  body.castShadow = true
  body.receiveShadow = true
  group.add(body)
  const glass = glassMaterial()
  const windows = rounded(1.55, 0.46, 1.55, 0.08, glass, 0, 1.1, -0.1)
  windows.castShadow = false
  windows.scale.z = suv ? 1.62 : .75
  if (suv) {
    windows.position.set(0,1.29,.32)
    windows.scale.set(1.14,1.1,1.62)
  }
  if (pickup) windows.position.z = -.57
  if (suv) {
    const rear = new THREE.Mesh(new THREE.BoxGeometry(1.48,.49,.04),glass)
    rear.position.set(0,1.28,1.918)
    rear.rotation.x = -.18
    group.add(rear)
  }
  group.add(windows)
  const mirrorGeometry = new THREE.BoxGeometry(0.08, 0.12, 0.2)
  for (const x of [-0.95, 0.95]) {
    const mirror = new THREE.Mesh(mirrorGeometry, shared.darkMetal)
    mirror.position.set(x, 1.05, -0.85)
    group.add(mirror)
  }
  for (const x of [-0.78, 0.78]) {
    addWheel(group, wheels, x, -1.35, true, 0.34)
    addWheel(group, wheels, x, 1.35, false, 0.34)
    addLamp(group, lamps, "head", x * 0.72, 0.72, -2.02, 0.28, 0.14)
    addLamp(group, lamps, "tail", x * 0.72, 0.72, 1.96, 0.24, 0.13)
    addLamp(group, lamps, "brake", x * 0.55, 0.86, 1.97, 0.18, 0.1)
    addLamp(group, lamps, x < 0 ? "indicatorLeft" : "indicatorRight", x * 0.88, 0.72, -2.03, 0.12, 0.09)
    addLamp(group, lamps, x < 0 ? "indicatorLeft" : "indicatorRight", x * 0.88, 0.72, 1.98, 0.12, 0.09)
  }
}

function buildBus(group: THREE.Group, variant: number, wheels: Array<{ pivot: THREE.Group; radius: number; front: boolean }>, lamps: LampSet): void {
  const texture = makeBusTexture(variant)
  const sideMaterial = new THREE.MeshStandardMaterial({ map: texture, roughness: 0.46, metalness: 0.03 })
  const body = rounded(2.55, 2.35, 10.8, 0.16, sideMaterial, 0, 1.55, 0)
  group.add(body)
  const glass = glassMaterial()
  const windshield = new THREE.Mesh(new THREE.PlaneGeometry(2.05, 0.92), glass)
  windshield.position.set(0, 1.95, -5.43)
  windshield.rotation.y = Math.PI
  group.add(windshield)
  const destinationText = SIGN_DESTINATIONS[variant % SIGN_DESTINATIONS.length].english
  const canvas = document.createElement("canvas")
  canvas.width = 512
  canvas.height = 96
  const ctx = canvas.getContext("2d")
  if (ctx) {
    ctx.fillStyle = "#111318"
    ctx.fillRect(0, 0, 512, 96)
    ctx.fillStyle = "#f4c34f"
    ctx.font = 'italic 800 52px "Barlow Condensed", "Geist Variable", sans-serif'
    ctx.textAlign = "center"
    ctx.fillText(destinationText, 256, 62)
  }
  const destinationTexture = new THREE.CanvasTexture(canvas)
  destinationTexture.colorSpace = THREE.SRGBColorSpace
  const destination = new THREE.Mesh(new THREE.PlaneGeometry(1.45, 0.32), new THREE.MeshStandardMaterial({ map: destinationTexture, emissive: 0xffffff, emissiveMap: destinationTexture, emissiveIntensity: 0.35 }))
  destination.position.set(0, 2.55, -5.46)
  destination.rotation.y = Math.PI
  group.add(destination)
  const rackParts = [
    transformed(new THREE.BoxGeometry(2.1, 0.08, 8.2), 0, 2.86, 0.2),
    transformed(new THREE.BoxGeometry(0.08, 0.18, 8.2), -1.0, 2.93, 0.2),
    transformed(new THREE.BoxGeometry(0.08, 0.18, 8.2), 1.0, 2.93, 0.2),
  ]
  addChromeParts(group, rackParts)
  const mirrorGeometry = new THREE.BoxGeometry(0.1, 0.28, 0.16)
  for (const x of [-1.38, 1.38]) {
    const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.42), shared.darkMetal)
    stalk.position.set(x * 0.93, 2.0, -5.15)
    const mirror = new THREE.Mesh(mirrorGeometry, shared.darkMetal)
    mirror.position.set(x, 1.95, -5.38)
    group.add(stalk, mirror)
    addWheel(group, wheels, x * 0.78, -3.55, true, 0.48)
    addWheel(group, wheels, x * 0.78, 3.3, false, 0.48)
    addLamp(group, lamps, "head", x * 0.58, 0.92, -5.46, 0.3, 0.18)
    addLamp(group, lamps, "tail", x * 0.58, 1.0, 5.43, 0.24, 0.18)
    addLamp(group, lamps, "brake", x * 0.42, 1.28, 5.44, 0.18, 0.14)
    addLamp(group, lamps, x < 0 ? "indicatorLeft" : "indicatorRight", x * 0.76, 0.92, -5.47, 0.12, 0.1)
    addLamp(group, lamps, x < 0 ? "indicatorLeft" : "indicatorRight", x * 0.76, 0.92, 5.44, 0.12, 0.1)
  }
}

function buildCargoTruck(group: THREE.Group, role: TruckRole, variant: number, wheels: Array<{ pivot: THREE.Group; radius: number; front: boolean }>, lamps: LampSet): void {
  const cabColors = role === "player" ? [0xc85335] : [0xe56b1a, 0x1672ad, 0x338354, 0xcb3829]
  const paint = physicalPaint(cabColors[variant % cabColors.length])
  const cab = rounded(2.58, 2.3, 2.28, 0.13, paint, 0, 1.62, -4.35)
  group.add(cab)
  const glass = glassMaterial()
  const windshield = new THREE.Mesh(new THREE.PlaneGeometry(2.08, 0.82), glass)
  windshield.position.set(0, 2.02, -5.51)
  windshield.rotation.y = Math.PI
  windshield.rotation.x = -0.08
  group.add(windshield)
  const livery = makeLiveryTexture(variant)
  const cargoMaterial = new THREE.MeshStandardMaterial({ map: livery, roughness: 0.62, metalness: 0.02 })
  const cargo = rounded(2.82, 2.62, 7.15, 0.09, cargoMaterial, 0, 2.18, 0.65)
  group.add(cargo)
  const tarp = rounded(2.86, 0.3, 7.22, 0.08, standard(0x776e45, 0.9), 0, 3.63, 0.65)
  tarp.name = "tarpaulin"
  group.add(tarp)
  const rearText = REAR_GATE_TEXTS[variant % REAR_GATE_TEXTS.length]
  const rearTexture = makeRearGateTexture(rearText)
  const rear = new THREE.Mesh(
    new THREE.PlaneGeometry(2.55, 1.25),
    new THREE.MeshStandardMaterial({ map: rearTexture, roughness: 0.72, emissive: 0xffffff, emissiveMap: rearTexture, emissiveIntensity: 0.04 })
  )
  rear.position.set(0, 1.9, 4.27)
  group.add(rear)

  const chromeParts = [
    transformed(new THREE.BoxGeometry(2.65, 0.22, 0.18), 0, 0.58, -5.55),
    transformed(new THREE.BoxGeometry(1.25, 0.55, 0.1), 0, 1.18, -5.57),
    transformed(new THREE.CylinderGeometry(0.09, 0.09, 2.1, 10), -1.18, 2.1, -3.5),
    transformed(new THREE.CylinderGeometry(0.34, 0.34, 1.2, 16), -1.28, 0.78, -2.25, Math.PI / 2),
    transformed(new THREE.BoxGeometry(0.55, 0.08, 0.34), -1.28, 0.42, -3.3),
    transformed(new THREE.BoxGeometry(0.55, 0.08, 0.34), 1.28, 0.42, -3.3),
  ]
  for (let i = 0; i < 5; i += 1) chromeParts.push(transformed(new THREE.BoxGeometry(1.05, 0.035, 0.04), 0, 0.99 + i * 0.09, -5.63))
  addChromeParts(group, chromeParts)

  const flapMaterial = new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.86 })
  const flapGeometry = new THREE.BoxGeometry(0.46, 0.52, 0.04)
  const tasselGeometry = new THREE.BoxGeometry(0.025, 0.22, 0.025)
  const flapParts: THREE.BufferGeometry[] = []
  for (let i = -5; i <= 5; i++) flapParts.push(transformed(tasselGeometry, i * 0.19, 2.32, -5.56))
  group.add(rounded(2.62, 0.12, 2.32, 0.03, standard(0xffc233, 0.6), 0, 1.52, -4.35))
  for (const x of [-1.08, 1.08]) {
    flapParts.push(transformed(flapGeometry, x, 0.38, 3.85))
    for (let i = 0; i < 5; i += 1) flapParts.push(transformed(tasselGeometry, x - 0.18 + i * 0.09, 0.08, 3.86))
    addWheel(group, wheels, x, -4.45, true)
    addWheel(group, wheels, x, -1.1, false)
    addWheel(group, wheels, x, 2.6, false)
    addLamp(group, lamps, "head", x * 0.72, 0.98, -5.6, 0.3, 0.18)
    addLamp(group, lamps, "tail", x * 0.72, 1.02, 4.31, 0.24, 0.18)
    addLamp(group, lamps, "brake", x * 0.52, 1.34, 4.32, 0.18, 0.14)
    addLamp(group, lamps, x < 0 ? "indicatorLeft" : "indicatorRight", x * 0.9, 0.98, -5.61, 0.13, 0.1)
    addLamp(group, lamps, x < 0 ? "indicatorLeft" : "indicatorRight", x * 0.9, 1.02, 4.32, 0.13, 0.1)
  }
  const flaps = mergeGeometries(flapParts, false)
  const flapMesh = new THREE.Mesh(flaps, flapMaterial)
  flapMesh.castShadow = false
  group.add(flapMesh)
  disposeAll([...flapParts, flapGeometry, tasselGeometry])
}

function bakeMeshList(meshes: THREE.Mesh[], material: THREE.Material): THREE.Mesh | null {
  if (meshes.length === 0) return null
  const geometries: THREE.BufferGeometry[] = []
  for (const mesh of meshes) {
    mesh.updateMatrix()
    const geometry = mesh.geometry.clone().applyMatrix4(mesh.matrix)
    geometries.push(geometry)
    mesh.removeFromParent()
    mesh.geometry.dispose()
  }
  const merged = mergeGeometries(geometries, false)
  disposeAll(geometries)
  const baked = new THREE.Mesh(merged, material)
  return baked
}

function consolidateLamps(group: THREE.Group, lamps: LampSet): void {
  const kinds = [
    ["headlights", lamps.headlights],
    ["tails", lamps.tails],
    ["brakes", lamps.brakes],
    ["indicatorsLeft", lamps.indicatorsLeft],
    ["indicatorsRight", lamps.indicatorsRight],
  ] as const
  for (const [key, meshes] of kinds) {
    const first = meshes[0]
    if (!first) continue
    const baked = bakeMeshList(meshes, (first.material as THREE.Material).clone())
    if (!baked) continue
    group.add(baked)
    lamps[key] = [baked]
  }
  const glowGroups = new Map<string, { meshes: THREE.Mesh[]; material: THREE.MeshBasicMaterial }>()
  for (const glow of lamps.glows) {
    const lampKind = String(glow.userData.lampKind ?? "head")
    const kind = lampKind === "head" ? "head" : lampKind === "tail" || lampKind === "brake" ? "rear" : "indicator"
    const existing = glowGroups.get(kind)
    if (existing) existing.meshes.push(glow)
    else glowGroups.set(kind, { meshes: [glow], material: (glow.material as THREE.MeshBasicMaterial).clone() })
  }
  const bakedGlows: THREE.Mesh[] = []
  for (const entry of glowGroups.values()) {
    const baked = bakeMeshList(entry.meshes, entry.material)
    if (baked) {
      group.add(baked)
      bakedGlows.push(baked)
    }
  }
  lamps.glows = bakedGlows
}

function coloredPart(source: THREE.BufferGeometry, color: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1): THREE.BufferGeometry {
  return addVertexColor(transformed(source, x, y, z, rx, ry, rz, sx, sy, sz), color)
}

function mergedColored(parts: THREE.BufferGeometry[], sources: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const merged = mergeGeometries(parts, false)
  disposeAll([...parts, ...sources])
  return merged
}

export function buildLowTrafficVehicle(role: TruckRole, variant = 0): THREE.Group {
  const group = new THREE.Group()
  const truckColors = [0xc84432, 0x24788a, 0xd4a128, 0x3f8a76, 0x7d3f9b, 0xdad5c8]
  const carColors = [0xd9d9d5, 0xaeb4b8, 0x9e2f2f, 0x244f86, 0x111318, 0xb9a982]
  const bodyParts: THREE.BufferGeometry[] = []
  const lampParts: THREE.BufferGeometry[] = []
  const sources: THREE.BufferGeometry[] = []
  const box = new THREE.BoxGeometry(1, 1, 1)
  const wheel = new THREE.CylinderGeometry(1, 1, 1, 8, 1)
  sources.push(box, wheel)
  const addWheel = (x: number, radius: number, z: number, width: number) => {
    bodyParts.push(coloredPart(wheel, 0x101010, x, radius, z, 0, 0, Math.PI / 2, radius, width, radius))
  }
  const addLamp = (x: number, y: number, z: number, width: number, color: number) => {
    lampParts.push(coloredPart(box, color, x, y, z, 0, 0, 0, width, 0.14, 0.08))
  }
  if (role === "car") {
    const paint = carColors[variant % carColors.length]
    bodyParts.push(coloredPart(box, paint, 0, 0.72, 0, 0, 0, 0, 1.85, 0.78, 4.05))
    bodyParts.push(coloredPart(box, 0x162432, 0, 1.18, -0.15, 0, 0, 0, 1.45, 0.62, 1.9))
    for (const x of [-0.78, 0.78]) {
      addWheel(x, 0.34, -1.32, 0.28)
      addWheel(x, 0.34, 1.32, 0.28)
      addLamp(x * 0.72, 0.75, -2.05, 0.34, 0xffe5aa)
      addLamp(x * 0.72, 0.75, 1.98, 0.3, 0xc91616)
    }
  } else if (role === "bus") {
    const accents = [0xb13a2e, 0x266a9e, 0xc58b26]
    const paint = variant % 2 === 0 ? 0xe5d9b7 : accents[variant % accents.length]
    bodyParts.push(coloredPart(box, paint, 0, 1.55, 0, 0, 0, 0, 2.55, 2.3, 10.7))
    bodyParts.push(coloredPart(box, 0x162432, 0, 2.08, -0.4, 0, 0, 0, 2.58, 0.62, 7.2))
    for (const x of [-1.0, 1.0]) {
      addWheel(x, 0.48, -3.5, 0.34)
      addWheel(x, 0.48, 3.25, 0.34)
      addLamp(x * 0.58, 0.92, -5.42, 0.38, 0xffe5aa)
      addLamp(x * 0.58, 1.0, 5.42, 0.32, 0xc91616)
    }
  } else {
    const color = truckColors[variant % truckColors.length]
    bodyParts.push(coloredPart(box, color === 0xdad5c8 ? 0x53613a : color, 0, 2.14, 0.66, 0, 0, 0, 2.78, 2.55, 7.1))
    bodyParts.push(coloredPart(box, color, 0, 1.58, -4.32, 0, 0, 0, 2.55, 2.18, 2.25))
    bodyParts.push(coloredPart(box, 0x162432, 0, 1.98, -5.46, 0, 0, 0, 1.9, 0.72, 0.08))
    for (const x of [-1.05, 1.05]) {
      addWheel(x, 0.5, -4.42, 0.36)
      addWheel(x, 0.5, -1.1, 0.36)
      addWheel(x, 0.5, 2.58, 0.36)
      addLamp(x * 0.72, 0.96, -5.58, 0.36, 0xffe5aa)
      addLamp(x * 0.72, 1.02, 4.3, 0.3, 0xc91616)
    }
  }
  const body = new THREE.Mesh(mergedColored(bodyParts, []), shared.lowVertexMaterial)
  const lamps = new THREE.Mesh(mergedColored(lampParts, sources), shared.lowLampVertexMaterial)
  group.add(body, lamps)
  group.traverse((object) => {
    object.userData.lowTraffic = true
    if (object instanceof THREE.Mesh) {
      object.castShadow = false
      object.receiveShadow = true
    }
  })
  return group
}

export function buildTruck(role: TruckRole, variant = 0): THREE.Group {
  const group = new THREE.Group()
  const wheels: Array<{ pivot: THREE.Group; radius: number; front: boolean }> = []
  const lamps: LampSet = { headlights: [], tails: [], brakes: [], indicatorsLeft: [], indicatorsRight: [], glows: [] }
  if (role === "car") buildCar(group, variant, wheels, lamps)
  else if (role === "bus") buildBus(group, variant, wheels, lamps)
  else buildCargoTruck(group, role, variant, wheels, lamps)
  consolidateLamps(group, lamps)

  const shadow = new THREE.Mesh(shared.shadowGeometry, shared.shadow)
  if (role === "car") shadow.scale.set(.65,.44,1)
  shadow.rotation.x = -Math.PI / 2
  shadow.position.y = 0.025
  shadow.userData.blobShadow = true
  group.add(shadow)
  group.userData.wheels = wheels
  group.userData.lamps = lamps
  group.userData.role = role
  return group
}

export function wheelSpinDelta(speed: number, dt: number, radius: number): number {
  return (speed * dt) / Math.max(0.05, radius)
}

export function updateVehicleWheels(group: THREE.Group, speed: number, dt: number, steering = 0): void {
  const wheels = group.userData.wheels as Array<{ pivot: THREE.Group; radius: number; front: boolean }> | undefined
  if (!wheels) return
  for (const wheel of wheels) {
    wheel.pivot.rotation.y = wheel.front ? steering * 0.4 : 0
    wheel.pivot.rotation.x += wheelSpinDelta(speed, dt, wheel.radius)
  }
}

function setLampEmissive(lamps: THREE.Mesh[], intensity: number): void {
  for (const lamp of lamps) {
    const material = lamp.material as THREE.MeshStandardMaterial
    material.emissiveIntensity = intensity
  }
}

export function setVehicleLamps(group: THREE.Group, options: { night: boolean; braking?: boolean; indicator?: -1 | 0 | 1; hazard?: boolean; blinkOn?: boolean; headlights?: boolean }): void {
  const lamps = group.userData.lamps as LampSet | undefined
  if (!lamps) return
  const headlights = options.headlights ?? true
  setLampEmissive(lamps.headlights, headlights ? (options.night ? 2.8 : 0.55) : 0.02)
  setLampEmissive(lamps.tails, options.night ? 0.8 : 0.18)
  setLampEmissive(lamps.brakes, options.braking ? 3.2 : 0.08)
  const blink = options.blinkOn ?? true
  setLampEmissive(lamps.indicatorsLeft, (options.hazard || options.indicator === -1) && blink ? 2.8 : 0.06)
  setLampEmissive(lamps.indicatorsRight, (options.hazard || options.indicator === 1) && blink ? 2.8 : 0.06)
  const glowOpacity = headlights ? (options.night ? 0.32 : 0.06) : 0
  for (const glow of lamps.glows) (glow.material as THREE.MeshBasicMaterial).opacity = glowOpacity
}

export function setBlobShadowsEnabled(group: THREE.Group, enabled: boolean): void {
  group.traverse((object) => {
    if (object.userData.blobShadow) object.visible = enabled
  })
}
