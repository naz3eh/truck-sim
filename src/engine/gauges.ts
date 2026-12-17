import * as THREE from "three"

function drawGauge(ctx: CanvasRenderingContext2D, cx: number, cy: number, radius: number, max: number, ticks: number, redFrom: number | null): void {
  ctx.save()
  ctx.translate(cx, cy)
  const enamel = ctx.createRadialGradient(0, 28, 9, 0, 0, radius)
  enamel.addColorStop(0, "#29322c")
  enamel.addColorStop(.86, "#101815")
  enamel.addColorStop(1, "#040706")
  ctx.fillStyle = enamel
  ctx.beginPath()
  ctx.arc(0, 0, radius, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = "#283828"
  ctx.lineWidth = 5
  ctx.stroke()
  const start = angleFor(0, max)
  const end = angleFor(max, max)
  if (redFrom !== null) {
    ctx.strokeStyle = "#9c1f2f"
    ctx.lineWidth = 8
    ctx.beginPath()
    ctx.arc(0, 0, radius - 8, start + (redFrom / max) * (end - start), end)
    ctx.stroke()
  }
  ctx.strokeStyle = "#d5f2d7"
  ctx.fillStyle = "#d5f2d7"
  ctx.font = max === 120 ? "bold 16px sans-serif" : "bold 13px sans-serif"
  ctx.textAlign = "center"
  ctx.textBaseline = "middle"
  for (let i = 0; i <= ticks; i += 1) {
    const value = (i / ticks) * max
    const angle = angleFor(value, max)
    const major = max <= 120 ? value % 20 === 0 : value % 500 === 0
    const inner = radius - (major ? 18 : 11)
    ctx.lineWidth = major ? 3 : 1.5
    ctx.beginPath()
    ctx.moveTo(Math.cos(angle) * inner, Math.sin(angle) * inner)
    ctx.lineTo(Math.cos(angle) * (radius - 5), Math.sin(angle) * (radius - 5))
    ctx.stroke()
    if (major) ctx.fillText(`${Math.round(value)}`, Math.cos(angle) * (radius - 34), Math.sin(angle) * (radius - 34))
  }
  ctx.font = "bold 14px sans-serif"
  ctx.fillStyle = "#c6c6ad"
  ctx.fillText(max === 120 ? "km/h" : "rpm", 0, 42)
  const glass = ctx.createLinearGradient(0, -radius, 0, 0)
  glass.addColorStop(0, "rgba(192,218,242,.18)")
  glass.addColorStop(1, "rgba(192,218,242,0)")
  ctx.fillStyle = glass
  ctx.beginPath()
  ctx.arc(0,0,radius-4,Math.PI,Math.PI*2)
  ctx.fill()
  ctx.restore()
}

function drawPointer(ctx: CanvasRenderingContext2D, x: number, angle: number) {
  ctx.save()
  ctx.translate(x, 128)
  ctx.rotate(angle)
  // Tick angles start on the positive X axis, so the unrotated tip points right.
  ctx.fillStyle = "#ff763c"
  ctx.beginPath()
  ctx.moveTo(-17, -4)
  ctx.lineTo(87, 0)
  ctx.lineTo(-17, 4)
  ctx.closePath()
  ctx.fill()
  for (const [radius, paint] of [[10,"#bbb198"],[8,"#211f1c"],[3,"#59554a"]] as const) {
    ctx.fillStyle = paint
    ctx.beginPath()
    ctx.arc(0,0,radius,0,Math.PI*2)
    ctx.fill()
  }
  ctx.restore()
}

export function angleFor(value: number, max: number): number {
  return Math.PI * 0.78 + Math.max(0, Math.min(1, value / max)) * Math.PI * 1.44
}

export class GaugeCluster {
  readonly texture: THREE.CanvasTexture
  private readonly canvas = document.createElement("canvas")
  private readonly face = document.createElement("canvas")
  private displaySpeed = 0
  private displayRpm = 700
  private speedVelocity = 0
  private accumulator = 1

  constructor() {
    this.canvas.width = 512
    this.canvas.height = 256
    // Bake the tick marks and lettering once. Only the pointers and readouts move.
    this.face.width = 512
    this.face.height = 256
    const face = this.face.getContext("2d")!
    const shade = face.createLinearGradient(0,0,0,256)
    shade.addColorStop(0,"#040403")
    shade.addColorStop(.52,"#242321")
    shade.addColorStop(1,"#0a0a09")
    face.fillStyle = shade
    face.fillRect(0, 0, 512, 256)
    drawGauge(face, 132, 128, 104, 120, 24, null)
    drawGauge(face, 378, 128, 104, 3000, 30, 2400)
    this.texture = new THREE.CanvasTexture(this.canvas)
    this.texture.colorSpace = THREE.SRGBColorSpace
    this.draw(0, 700, 0, "A1", false, true, true, true, "off", 0)
  }

  update(dt: number, speedKmh: number, rpm: number, tripKm: number, gear: string, highBeam: boolean, lowBeam: boolean, parking: boolean, air: boolean, indicator: "off" | "left" | "right" | "hazard" = "off", cruiseKmh = 0): void {
    const stiffness = 82
    const damping = 14
    this.speedVelocity += ((speedKmh - this.displaySpeed) * stiffness - this.speedVelocity * damping) * dt
    this.displaySpeed += this.speedVelocity * dt
    this.displayRpm += (rpm - this.displayRpm) * Math.min(1, dt * 12)
    this.accumulator += dt
    if (this.accumulator < 1 / 30) return
    this.accumulator = 0
    this.draw(this.displaySpeed, this.displayRpm, tripKm, gear, highBeam, lowBeam, parking, air, indicator, cruiseKmh)
  }

  private draw(speed: number, rpm: number, tripKm: number, gear: string, highBeam: boolean, lowBeam: boolean, parking: boolean, air: boolean, indicator: "off" | "left" | "right" | "hazard", cruiseKmh: number): void {
    const ctx = this.canvas.getContext("2d")
    if (!ctx) return
    ctx.drawImage(this.face, 0, 0)
    drawPointer(ctx,132,angleFor(speed,120))
    drawPointer(ctx,378,angleFor(rpm,3000))
    ctx.textAlign = "center"
    ctx.textBaseline = "middle"
    // Keep the full needle sweep clear of the trip counter and gear window.
    ctx.fillStyle = "#080e08"
    ctx.fillRect(230,54,52,22)
    ctx.fillRect(241,80,30,27)
    ctx.fillStyle = "#dff9d8"
    ctx.font = "bold 16px monospace"
    ctx.fillText(tripKm.toFixed(1),256,66,50)
    ctx.fillStyle = "#ffbf5f"
    ctx.font = "bold 22px sans-serif"
    ctx.fillText(gear,256,94,28)
    const blinkOn = indicator !== "off" && performance.now() / 1000 % 0.66 < 0.33
    const arrow = (x: number, direction: -1 | 1, on: boolean) => {
      ctx.fillStyle = on ? "#43e66f" : "#172017"
      ctx.beginPath()
      ctx.moveTo(x + direction * 22, 32)
      ctx.lineTo(x - direction * 2, 18)
      ctx.lineTo(x - direction * 2, 26)
      ctx.lineTo(x - direction * 22, 26)
      ctx.lineTo(x - direction * 22, 38)
      ctx.lineTo(x - direction * 2, 38)
      ctx.lineTo(x - direction * 2, 46)
      ctx.closePath()
      ctx.fill()
    }
    arrow(216, -1, blinkOn && (indicator === "left" || indicator === "hazard"))
    arrow(296, 1, blinkOn && (indicator === "right" || indicator === "hazard"))
    ctx.fillStyle = cruiseKmh > 0 ? "#43e66f" : "#172017"
    ctx.font = '700 13px "Geist Variable", sans-serif'
    ctx.textAlign = "center"
    ctx.fillText(cruiseKmh > 0 ? `CRUISE ${Math.round(cruiseKmh)}` : "CRUISE", 256, 190)
    const lamp = (x: number, color: string, on: boolean, label: string) => {
      ctx.fillStyle = on ? color : "#172017"
      ctx.beginPath()
      ctx.arc(x, 214, 12, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = on ? "#071007" : "#536053"
      ctx.font = '700 10px "Geist Variable", sans-serif'
      ctx.fillText(label, x, 214)
    }
    lamp(188, "#237bff", highBeam, "HB")
    lamp(224, "#42c86e", lowBeam, "LB")
    lamp(260, "#ffb02e", parking, "P")
    lamp(296, "#ef3535", air, "AIR")
    this.texture.needsUpdate = true
  }
}
