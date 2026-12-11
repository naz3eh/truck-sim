import * as THREE from "three"
import { SIGN_DESTINATIONS } from "./content"
import type { RoadPath } from "@/sim/road"

interface SignRecord {
  group: THREE.Group
  board: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>
  canvas: HTMLCanvasElement
  texture: THREE.CanvasTexture
  s: number
  slot: number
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
      const leftPost = new THREE.Mesh(new THREE.BoxGeometry(0.16, 5.4, 0.16), postMaterial)
      const rightPost = leftPost.clone()
      leftPost.position.set(-3.25, 2.7, 0.08)
      rightPost.position.set(3.25, 2.7, 0.08)
      group.add(leftPost, rightPost)
      this.group.add(group)
      const record: SignRecord = { group, board, canvas, texture, s: 0, slot: i }
      this.signs.push(record)
      this.place(record, 260 + i * 420)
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
    ctx.fillStyle = "#075c38"
    drawRoundedRect(ctx, 8, 8, 1008, 496, 28)
    ctx.fill()
    ctx.lineWidth = 12
    ctx.strokeStyle = "rgba(255,255,255,0.92)"
    ctx.stroke()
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

  private place(sign: SignRecord, s: number): void {
    sign.s = s
    sign.slot = Math.floor(s / 680)
    const sample = this.road.sample(s)
    const normalX = -sample.tangentZ
    const normalZ = sample.tangentX
    const side = sign.slot % 3 === 0 ? 0 : -8.9
    sign.group.position.set(sample.x + normalX * side, sample.y, sample.z + normalZ * side)
    sign.group.rotation.y = yawFromTangent(sample.tangentX, sample.tangentZ)
    if (side < 0) {
      sign.group.scale.setScalar(0.72)
      sign.board.position.y = 3.7
    } else {
      sign.group.scale.setScalar(1)
      sign.board.position.y = 5.2
    }
    this.draw(sign)
  }

  update(playerS: number, headlightsOn: boolean): void {
    for (const sign of this.signs) {
      while (sign.s < playerS - 90) this.place(sign, sign.s + 4200)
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
