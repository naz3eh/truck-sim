import * as THREE from "three"
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js"
import type { RainField } from "@/sim/rain"

export const RainShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    tDrops: { value: null as THREE.Texture | null },
    strength: { value: 0.028 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform sampler2D tDrops;
    uniform float strength;
    varying vec2 vUv;
    void main() {
      vec4 drop = texture2D(tDrops, vUv);
      vec2 refractVector = (drop.rg - vec2(0.5)) * strength * drop.b;
      vec2 uv = vUv + refractVector;
      vec4 color = texture2D(tDiffuse, uv);
      vec4 softA = texture2D(tDiffuse, uv + vec2(0.0015, 0.0));
      vec4 softB = texture2D(tDiffuse, uv + vec2(0.0, 0.0015));
      color.rgb = mix(color.rgb, (color.rgb + softA.rgb + softB.rgb) / 3.0, drop.b * 0.32);
      float rim = smoothstep(0.12, 0.75, drop.b) * max(0.0, color.r - 0.45) * 0.5;
      color.rgb += rim;
      gl_FragColor = color;
    }
  `,
}

export class WindshieldRain {
  readonly pass: ShaderPass
  readonly overlay: THREE.Mesh
  private readonly canvas = document.createElement("canvas")
  private readonly texture: THREE.CanvasTexture
  private accumulator = 1

  constructor() {
    this.canvas.width = 512
    this.canvas.height = 256
    this.texture = new THREE.CanvasTexture(this.canvas)
    RainShader.uniforms.tDrops.value = this.texture
    this.pass = new ShaderPass(RainShader)
    this.pass.enabled = false
    const geometry = new THREE.PlaneGeometry(2, 2)
    const material = new THREE.MeshBasicMaterial({ map: this.texture, transparent: true, depthTest: false, depthWrite: false, opacity: 0.75 })
    this.overlay = new THREE.Mesh(geometry, material)
    this.overlay.position.z = -1.01
    this.overlay.renderOrder = 30
    this.overlay.visible = false
  }

  update(dt: number, rain: RainField, force = false): void {
    this.accumulator += dt
    if (!force && this.accumulator < 1 / 30) return
    this.accumulator = 0
    const ctx = this.canvas.getContext("2d")
    if (!ctx) return
    ctx.clearRect(0, 0, 512, 256)
    for (const drop of rain.drops) {
      if (!drop.active) continue
      const x = drop.x * 512
      const y = drop.y * 256
      const radius = Math.max(2, drop.radius * 512)
      const gradient = ctx.createRadialGradient(x, y, radius * 0.15, x, y, radius)
      const slideX = Math.max(-1, Math.min(1, drop.vx * 14))
      const slideY = drop.sliding ? 0.75 : 0
      const red = Math.round(128 + slideX * 90)
      const green = Math.round(128 + slideY * 80)
      gradient.addColorStop(0, `rgba(${red}, ${green}, 235, 0.9)`)
      gradient.addColorStop(0.72, `rgba(${red}, ${green}, 180, 0.46)`)
      gradient.addColorStop(1, "rgba(128, 128, 0, 0)")
      ctx.fillStyle = gradient
      ctx.beginPath()
      ctx.arc(x, y, radius, 0, Math.PI * 2)
      ctx.fill()
      if (drop.trail > 0.003) {
        ctx.strokeStyle = `rgba(${red}, 190, 105, 0.3)`
        ctx.lineWidth = Math.max(1, radius * 0.35)
        ctx.beginPath()
        ctx.moveTo(x, y)
        ctx.lineTo(x - drop.vx * 120, y - drop.trail * 256)
        ctx.stroke()
      }
    }
    this.texture.needsUpdate = true
    const active = rain.activeCount() > 0
    this.pass.enabled = active
    this.overlay.visible = active && this.overlay.parent !== null
  }
}
