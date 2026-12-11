import * as THREE from "three"
import { REAR_GATE_TEXTS } from "./content"

export type TruckRole = "slowTruck" | "fastTruck" | "player" | "car" | "bus"

const rearTextureCache = new Map<string, THREE.CanvasTexture>()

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
    ctx.font = '700 82px "Geist Variable", sans-serif'
    ctx.textAlign = "center"
    const words = text.split(" ")
    if (words.length > 2) {
      const middle = Math.ceil(words.length / 2)
      ctx.fillText(words.slice(0, middle).join(" "), 512, 230)
      ctx.fillText(words.slice(middle).join(" "), 512, 340)
    } else {
      ctx.fillText(text, 512, 286)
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

function material(color: number, roughness = 0.62): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.08 })
}

const shared = {
  tyre: material(0x070707, 0.9),
  metal: material(0x20242a, 0.5),
  glass: new THREE.MeshStandardMaterial({ color: 0x101923, roughness: 0.25, metalness: 0.2 }),
  headlight: new THREE.MeshStandardMaterial({ color: 0xfff0c7, emissive: 0xffe5aa, emissiveIntensity: 1.8 }),
  tail: new THREE.MeshStandardMaterial({ color: 0xaa1010, emissive: 0xff1616, emissiveIntensity: 1.5 }),
  shadow: new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.34, depthWrite: false }),
  wheelGeometry: new THREE.CylinderGeometry(0.48, 0.48, 0.34, 14),
  shadowGeometry: new THREE.PlaneGeometry(3.4, 10.5),
}

function addWheel(group: THREE.Group, x: number, z: number): void {
  const wheel = new THREE.Mesh(shared.wheelGeometry, shared.tyre)
  wheel.rotation.z = Math.PI / 2
  wheel.position.set(x, 0.48, z)
  group.add(wheel)
}

export function buildTruck(role: TruckRole, variant = 0): THREE.Group {
  const group = new THREE.Group()
  if (role === "car") {
    const colors = [0x7d2635, 0x264f7d, 0x8a7840, 0x4d5f68]
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.75, 4.2), material(colors[variant % colors.length], 0.42))
    body.position.y = 0.75
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.62, 2), shared.glass)
    cabin.position.set(0, 1.28, -0.25)
    group.add(body, cabin)
    for (const x of [-0.82, 0.82]) for (const z of [-1.45, 1.45]) addWheel(group, x, z)
  } else if (role === "bus") {
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.55, 2.45, 10.8), material(variant % 2 ? 0x7d4c9e : 0xb45b28, 0.58))
    body.position.y = 1.55
    const windows = new THREE.Mesh(new THREE.BoxGeometry(2.58, 0.62, 8.5), shared.glass)
    windows.position.set(0, 2.05, -0.2)
    group.add(body, windows)
    for (const x of [-1.05, 1.05]) for (const z of [-3.6, 3.3]) addWheel(group, x, z)
  } else {
    const cabColors = role === "player" ? [0xb65335] : [0xa74332, 0x2f667d, 0xba8b31, 0x4c7771]
    const cargoColors = [0x27523b, 0x7c352b, 0x515f34, 0x344d68]
    const cab = new THREE.Mesh(new THREE.BoxGeometry(2.55, 2.35, 2.35), material(cabColors[variant % cabColors.length], 0.55))
    cab.position.set(0, 1.65, -4.35)
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.8, 0.06), shared.glass)
    windshield.position.set(0, 2.02, -5.55)
    const cargo = new THREE.Mesh(new THREE.BoxGeometry(2.8, 2.65, 7.2), material(cargoColors[variant % cargoColors.length], 0.7))
    cargo.position.set(0, 1.9, 0.65)
    const tarp = new THREE.Mesh(new THREE.BoxGeometry(2.86, 0.32, 7.28), material(0x756b42, 0.9))
    tarp.position.set(0, 3.36, 0.65)
    const rearText = REAR_GATE_TEXTS[variant % REAR_GATE_TEXTS.length]
    const rear = new THREE.Mesh(
      new THREE.PlaneGeometry(2.55, 1.25),
      new THREE.MeshStandardMaterial({ map: makeRearGateTexture(rearText), roughness: 0.72, emissive: 0xffffff, emissiveMap: makeRearGateTexture(rearText), emissiveIntensity: 0.05 })
    )
    rear.position.set(0, 1.65, 4.27)
    group.add(cab, windshield, cargo, tarp, rear)
    for (const x of [-1.05, 1.05]) for (const z of [-4.45, -1.1, 2.6]) addWheel(group, x, z)
    for (const x of [-0.82, 0.82]) {
      const headlight = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.18, 0.08), shared.headlight)
      headlight.position.set(x, 1.02, -5.58)
      group.add(headlight)
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.18, 0.08), shared.tail)
      tail.position.set(x, 1.05, 4.31)
      group.add(tail)
    }
  }
  const shadow = new THREE.Mesh(shared.shadowGeometry, shared.shadow)
  shadow.rotation.x = -Math.PI / 2
  shadow.position.y = 0.025
  group.add(shadow)
  return group
}
