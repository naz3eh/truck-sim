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
      vec2 slope = vec2(dFdx(drop.b), dFdy(drop.b));
      vec2 refractVector = slope * strength * 3.;
      vec2 uv = vUv + refractVector;
      vec4 color = texture2D(tDiffuse, uv);
      vec4 softA = texture2D(tDiffuse, uv + vec2(0.0015, 0.0));
      vec4 softB = texture2D(tDiffuse, uv + vec2(0.0, 0.0015));
      color.rgb = mix(color.rgb, (color.rgb + softA.rgb + softB.rgb) / 3.0, drop.b * 0.32);
      float edge = min(1., length(slope)*5.);
      color.rgb *= 1. - edge*.54;
      color.rgb += vec3(.72,.84,1.) * (max(.0,slope.y)*2.3 + drop.b*.09);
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
    this.texture.generateMipmaps = false
    this.texture.minFilter = THREE.LinearFilter
    this.pass = new ShaderPass(RainShader)
    this.pass.uniforms.tDrops.value = this.texture
    this.pass.enabled = false
    const geometry = new THREE.PlaneGeometry(2.16, 1.22)
    const material = new THREE.MeshBasicMaterial({ map: this.texture, transparent: true, depthTest: false, depthWrite: false, opacity: 0.44 })
    this.overlay = new THREE.Mesh(geometry, material)
    this.overlay.position.z = -1.01
    this.overlay.renderOrder = 30
    this.overlay.visible = false
  }

  update(dt: number, rain: RainField, force = false): void {
    this.accumulator += dt
    if (!force && this.accumulator < 1 / 30) return
    this.accumulator = 0
    if (!rain.activeCount()) {
      this.pass.enabled = this.overlay.visible = false
      return
    }
    const ctx = this.canvas.getContext("2d")
    if (!ctx) return
    ctx.clearRect(0, 0, 512, 256)
    for (const drop of rain.drops) {
      if (!drop.active || drop.y > .70 || drop.y < .08 || drop.x > .95) continue
      const x = drop.x * 512
      const y = drop.y * 256
      const radius = Math.max(1.6, drop.radius * 295)
      const gradient = ctx.createRadialGradient(x, y, radius * 0.15, x, y, radius)
      gradient.addColorStop(0, "rgba(148,173,222,.42)")
      gradient.addColorStop(.68, "rgba(65,77,108,.52)")
      gradient.addColorStop(.84, "rgba(210,229,255,.65)")
      gradient.addColorStop(1, "rgba(12,16,22,.15)")
      ctx.fillStyle = gradient
      ctx.beginPath()
      ctx.ellipse(x, y, radius, radius * (drop.sliding ? 1.64 : 1.04), 0, 0, Math.PI * 2)
      ctx.fill()
      if (drop.trail > 0.003) {
        ctx.strokeStyle = "rgba(173,193,220,.42)"
        ctx.lineWidth = Math.max(1, radius * 0.48)
        ctx.beginPath()
        ctx.moveTo(x, y)
        ctx.lineTo(x - drop.vx * 120, y - drop.trail * 380)
        ctx.stroke()
      }
    }
    this.texture.needsUpdate = true
    this.pass.enabled = true
    this.overlay.visible = this.overlay.parent !== null
  }
}
