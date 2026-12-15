import * as THREE from "three"
import { SERVICE_TEXTS, SIGN_DESTINATIONS } from "./content"
import type { RoadPath } from "@/sim/road"
import { speedLimitForIndex, speedLimitSignPosition } from "@/sim/speedLimits"

interface SignRecord {
  group: THREE.Group
  board: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>
  canvas: HTMLCanvasElement
  texture: THREE.CanvasTexture
  leftPost: THREE.Mesh
  rightPost: THREE.Mesh
  crossbar: THREE.Mesh
  s: number
  slot: number
}

interface SpeedLimitSignRecord {
  group: THREE.Group
  board: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>
  canvas: HTMLCanvasElement
  texture: THREE.CanvasTexture
  index: number
  s: number
}

function yawFromTangent(tx: number, tz: number): number {
  return Math.atan2(-tx, -tz)
}

function drawRoundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, radius: number): void {
  ctx.beginPath()
  ctx.moveTo(x + radius, y)
  ctx.lineTo(x + width - radius, y)
  ctx.quadraticCurveTo(x + width, y, x + width, y + radius)
  ctx.lineTo(x + width, y + height - radius)
  ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height)
  ctx.lineTo(x + radius, y + height)
  ctx.quadraticCurveTo(x, y + height, x, y + height - radius)
  ctx.lineTo(x, y + radius)
  ctx.quadraticCurveTo(x, y, x + radius, y)
  ctx.closePath()
}

export class SignPool {
  private readonly road: RoadPath
  readonly group = new THREE.Group()
  private readonly signs: SignRecord[] = []
  private readonly speedLimitSigns: SpeedLimitSignRecord[] = []
  private fontsReady = false

  constructor(road: RoadPath) {
    this.road = road
    for (let i = 0; i < 10; i += 1) {
      const canvas = document.createElement("canvas")
      canvas.width = 1024
      canvas.height = 512
      const texture = new THREE.CanvasTexture(canvas)
      texture.colorSpace = THREE.SRGBColorSpace
      texture.anisotropy = 4
      const material = new THREE.MeshStandardMaterial({
        map: texture,
        emissive: new THREE.Color(0xffffff),
        emissiveMap: texture,
        emissiveIntensity: 0.05,
        roughness: 0.45,
        metalness: 0.08,
      })
      const board = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 3.6), material)
      board.position.y = 5.2
      const group = new THREE.Group()
      group.add(board)
      const postMaterial = new THREE.MeshStandardMaterial({ color: 0x2f3840, roughness: 0.55, metalness: 0.5 })
      const leftPost = new THREE.Mesh(new THREE.BoxGeometry(0.16, 7.4, 0.16), postMaterial)
      const rightPost = leftPost.clone()
      leftPost.position.set(-3.25, 3.7, 0.08)
      rightPost.position.set(3.25, 3.7, 0.08)
      leftPost.castShadow = true
      rightPost.castShadow = true
      const crossbar = new THREE.Mesh(new THREE.BoxGeometry(19, 0.22, 0.22), postMaterial)
      crossbar.position.set(0, 7.25, 0.08)
      crossbar.castShadow = false
      group.add(leftPost, rightPost, crossbar)
      this.group.add(group)
      const record: SignRecord = { group, board, canvas, texture, leftPost, rightPost, crossbar, s: 0, slot: i }
      this.signs.push(record)
      this.place(record, 260 + i * 500)
    }

    const speedPoleMaterial = new THREE.MeshStandardMaterial({ color: 0x384249, roughness: 0.5, metalness: 0.55 })
    const speedPoleGeometry = new THREE.CylinderGeometry(0.055, 0.07, 2.75, 10)
    for (let i = 0; i < 4; i += 1) {
      const canvas = document.createElement("canvas")
      canvas.width = 256
      canvas.height = 256
      const texture = new THREE.CanvasTexture(canvas)
      texture.colorSpace = THREE.SRGBColorSpace
      texture.anisotropy = 4
      const material = new THREE.MeshStandardMaterial({
        map: texture,
        transparent: true,
        alphaTest: 0.04,
        emissive: new THREE.Color(0xffffff),
        emissiveMap: texture,
        emissiveIntensity: 0.04,
        roughness: 0.36,
        metalness: 0.05,
      })
      const board = new THREE.Mesh(new THREE.PlaneGeometry(1.18, 1.18), material)
      board.position.y = 2.72
      const pole = new THREE.Mesh(speedPoleGeometry, speedPoleMaterial)
      pole.position.y = 1.32
      pole.castShadow = false
      const group = new THREE.Group()
      group.add(pole, board)
      this.group.add(group)
      const record: SpeedLimitSignRecord = { group, board, canvas, texture, index: i, s: speedLimitSignPosition(i) }
      this.speedLimitSigns.push(record)
      this.placeSpeedLimitSign(record)
    }
    void Promise.all([
      document.fonts.load('700 64px "Geist Variable"'),
      document.fonts.load('700 64px "Noto Sans Devanagari Variable"'),
    ]).then(() => {
      this.fontsReady = true
      for (const sign of this.signs) this.draw(sign)
    })
  }

  private draw(sign: SignRecord): void {
    const ctx = sign.canvas.getContext("2d")
    if (!ctx) return
    const destination = SIGN_DESTINATIONS[sign.slot % SIGN_DESTINATIONS.length]
    const routeKm = sign.s / 1000
    const remaining = Math.max(1, Math.ceil(destination.total - (routeKm % destination.total)))
    ctx.clearRect(0, 0, 1024, 512)
    const service = sign.slot % 4 === 3
    ctx.fillStyle = service ? "#174f8a" : "#075c38"
    drawRoundedRect(ctx, 8, 8, 1008, 496, 28)
    ctx.fill()
    ctx.lineWidth = 12
    ctx.strokeStyle = "rgba(255,255,255,0.92)"
    ctx.stroke()
    if (service) {
      ctx.fillStyle = "#ffffff"
      ctx.font = '700 106px "Geist Variable", sans-serif'
      ctx.textAlign = "center"
      ctx.fillText(SERVICE_TEXTS[sign.slot % SERVICE_TEXTS.length], 512, 205)
      ctx.font = '700 78px "Geist Variable", sans-serif'
      ctx.fillText("2 km", 512, 330)
      ctx.font = '700 42px "Geist Variable", sans-serif'
      ctx.fillText("NEXT LEFT", 512, 420)
      sign.texture.needsUpdate = true
      return
    }
    ctx.fillStyle = "#f7f7ed"
    drawRoundedRect(ctx, 42, 42, 172, 132, 20)
    ctx.fill()
    ctx.fillStyle = "#075c38"
    ctx.font = '700 58px "Geist Variable", sans-serif'
    ctx.textAlign = "center"
    ctx.fillText("NH", 128, 102)
    ctx.fillText("48", 128, 158)
    ctx.textAlign = "left"
    ctx.fillStyle = "#ffffff"
    ctx.font = '700 86px "Noto Sans Devanagari Variable", sans-serif'
    ctx.fillText(destination.hindi, 260, 145)
    ctx.font = '700 74px "Geist Variable", sans-serif'
    ctx.fillText(destination.english, 260, 255)
    ctx.font = '700 104px "Geist Variable", sans-serif'
    ctx.textAlign = "right"
    ctx.fillText(`${remaining}`, 928, 258)
    ctx.font = '700 42px "Geist Variable", sans-serif'
    ctx.fillText("km", 970, 318)
    ctx.textAlign = "left"
    ctx.strokeStyle = "rgba(255,255,255,0.45)"
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.moveTo(250, 300)
    ctx.lineTo(970, 300)
    ctx.stroke()
    ctx.font = '700 48px "Geist Variable", sans-serif'
    ctx.fillText("LEFT LANES", 260, 390)
    ctx.beginPath()
    ctx.moveTo(700, 420)
    ctx.lineTo(790, 350)
    ctx.lineTo(880, 420)
    ctx.lineWidth = 22
    ctx.lineCap = "round"
    ctx.lineJoin = "round"
    ctx.strokeStyle = "#ffffff"
    ctx.stroke()
    sign.texture.needsUpdate = true
  }

  private drawSpeedLimitSign(sign: SpeedLimitSignRecord): void {
    const ctx = sign.canvas.getContext("2d")
    if (!ctx) return
    const limit = speedLimitForIndex(sign.index)
    ctx.clearRect(0, 0, 256, 256)
    ctx.beginPath()
    ctx.arc(128, 128, 118, 0, Math.PI * 2)
    ctx.fillStyle = "#f7f4e8"
    ctx.fill()
    ctx.lineWidth = 24
    ctx.strokeStyle = "#c8322a"
    ctx.stroke()
    ctx.fillStyle = "#15191d"
    ctx.font = '800 92px "Geist Variable", sans-serif'
    ctx.textAlign = "center"
    ctx.textBaseline = "middle"
    ctx.fillText(String(limit), 128, 126)
    ctx.font = '700 24px "Geist Variable", sans-serif'
    ctx.fillText("km/h", 128, 190)
    sign.texture.needsUpdate = true
  }

  private placeSpeedLimitSign(sign: SpeedLimitSignRecord): void {
    sign.s = speedLimitSignPosition(sign.index)
    const sample = this.road.sample(sign.s)
    const normalX = -sample.tangentZ
    const normalZ = sample.tangentX
    const lateral = -9.25
    sign.group.position.set(sample.x + normalX * lateral, sample.y, sample.z + normalZ * lateral)
    sign.group.rotation.y = yawFromTangent(sample.tangentX, sample.tangentZ)
    this.drawSpeedLimitSign(sign)
  }

  private place(sign: SignRecord, s: number): void {
    sign.s = s
    sign.slot = Math.floor(s / 500)
    const sample = this.road.sample(s)
    const normalX = -sample.tangentZ
    const normalZ = sample.tangentX
    const side = sign.slot % 6 === 0 ? 0 : -8.9
    sign.group.position.set(sample.x + normalX * side, sample.y, sample.z + normalZ * side)
    sign.group.rotation.y = yawFromTangent(sample.tangentX, sample.tangentZ)
    if (side < 0) {
      sign.group.scale.setScalar(0.72)
      sign.board.position.y = 3.7
      sign.leftPost.position.set(-3.25, 1.95, 0.08)
      sign.rightPost.position.set(3.25, 1.95, 0.08)
      sign.leftPost.scale.y = 0.55
      sign.rightPost.scale.y = 0.55
      sign.crossbar.visible = false
    } else {
      sign.group.scale.setScalar(1)
      sign.board.position.y = 6.15
      sign.leftPost.position.set(-9.2, 3.7, 0.08)
      sign.rightPost.position.set(9.2, 3.7, 0.08)
      sign.leftPost.scale.y = 1
      sign.rightPost.scale.y = 1
      sign.crossbar.visible = true
    }
    this.draw(sign)
  }

  update(playerS: number, headlightsOn: boolean): void {
    for (const sign of this.speedLimitSigns) {
      sign.group.visible = sign.s > playerS - 100 && sign.s < playerS + 540
      while (sign.s < playerS - 80) {
        sign.index += this.speedLimitSigns.length
        this.placeSpeedLimitSign(sign)
      }
      const distance = sign.s - playerS
      let intensity = 0.04
      if (headlightsOn && distance > 0 && distance < 70) {
        intensity = 0.04 + 0.7 * Math.max(0, 1 - Math.max(0, distance - 18) / 52)
      }
      sign.board.material.emissiveIntensity += (intensity - sign.board.material.emissiveIntensity) * 0.18
    }
    for (const sign of this.signs) {
      while (sign.s < playerS - 90) this.place(sign, sign.s + 5000)
      sign.group.visible = sign.s > playerS - 120 && sign.s < playerS + 560
      const distance = sign.s - playerS
      let intensity = 0.05
      if (headlightsOn && distance > 0 && distance < 90) {
        intensity = 0.05 + 0.85 * Math.max(0, 1 - Math.max(0, distance - 25) / 65)
      }
      sign.board.material.emissiveIntensity += (intensity - sign.board.material.emissiveIntensity) * 0.18
    }
    if (this.fontsReady) {
      this.fontsReady = false
      for (const sign of this.signs) this.draw(sign)
    }
  }
}
