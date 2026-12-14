import * as THREE from "three"

function makeSoftSprite(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas")
  canvas.width = 64
  canvas.height = 64
  const ctx = canvas.getContext("2d")
  if (ctx) {
    const gradient = ctx.createRadialGradient(32, 32, 3, 32, 32, 31)
    gradient.addColorStop(0, "rgba(255,255,255,0.9)")
    gradient.addColorStop(0.35, "rgba(255,255,255,0.46)")
    gradient.addColorStop(1, "rgba(255,255,255,0)")
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, 64, 64)
  }
  return new THREE.CanvasTexture(canvas)
}

export class ParticleSystem {
  readonly points: THREE.Points
  private readonly maxCount: number
  private cap: number
  private cursor = 0
  private readonly positions: Float32Array
  private readonly velocities: Float32Array
  private readonly colors: Float32Array
  private readonly alphas: Float32Array
  private readonly sizes: Float32Array
  private readonly ages: Float32Array
  private readonly lives: Float32Array
  private readonly startSizes: Float32Array
  private readonly growths: Float32Array
  private readonly startAlphas: Float32Array
  activeCount = 0

  constructor(maxCount = 256) {
    this.maxCount = maxCount
    this.cap = maxCount
    this.positions = new Float32Array(maxCount * 3)
    this.velocities = new Float32Array(maxCount * 3)
    this.colors = new Float32Array(maxCount * 3)
    this.alphas = new Float32Array(maxCount)
    this.sizes = new Float32Array(maxCount)
    this.ages = new Float32Array(maxCount)
    this.lives = new Float32Array(maxCount)
    this.startSizes = new Float32Array(maxCount)
    this.growths = new Float32Array(maxCount)
    this.startAlphas = new Float32Array(maxCount)
    for (let i = 0; i < maxCount; i += 1) {
      this.positions[i * 3 + 1] = -1000
      this.lives[i] = 0
    }
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute("position", new THREE.BufferAttribute(this.positions, 3).setUsage(THREE.DynamicDrawUsage))
    geometry.setAttribute("aColor", new THREE.BufferAttribute(this.colors, 3).setUsage(THREE.DynamicDrawUsage))
    geometry.setAttribute("aAlpha", new THREE.BufferAttribute(this.alphas, 1).setUsage(THREE.DynamicDrawUsage))
    geometry.setAttribute("aSize", new THREE.BufferAttribute(this.sizes, 1).setUsage(THREE.DynamicDrawUsage))
    const material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      fog: true,
      uniforms: THREE.UniformsUtils.merge([
        THREE.UniformsLib.fog,
        {
          map: { value: makeSoftSprite() },
          tint: { value: new THREE.Color(1, 1, 1) },
        },
      ]),
      vertexShader: `
        attribute vec3 aColor;
        attribute float aAlpha;
        attribute float aSize;
        varying vec3 vColor;
        varying float vAlpha;
        #include <fog_pars_vertex>
        void main() {
          vColor = aColor;
          vAlpha = aAlpha;
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = aSize * (280.0 / max(1.0, -mvPosition.z));
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }
      `,
      fragmentShader: `
        uniform sampler2D map;
        uniform vec3 tint;
        varying vec3 vColor;
        varying float vAlpha;
        #include <fog_pars_fragment>
        void main() {
          vec4 sprite = texture2D(map, gl_PointCoord);
          gl_FragColor = vec4(vColor * tint, sprite.a * vAlpha);
          if (gl_FragColor.a < 0.01) discard;
          #include <fog_fragment>
        }
      `,
    })
    this.points = new THREE.Points(geometry, material)
    this.points.frustumCulled = false
    this.points.renderOrder = 6
  }

  setCap(cap: number): void {
    this.cap = Math.max(0, Math.min(this.maxCount, Math.floor(cap)))
    for (let i = this.cap; i < this.maxCount; i += 1) this.kill(i)
  }

  emit(x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, size: number, growth: number, r: number, g: number, b: number, alpha: number): void {
    if (this.cap === 0) return
    const i = this.cursor
    this.cursor = (this.cursor + 1) % this.cap
    const i3 = i * 3
    this.positions[i3] = x
    this.positions[i3 + 1] = y
    this.positions[i3 + 2] = z
    this.velocities[i3] = vx
    this.velocities[i3 + 1] = vy
    this.velocities[i3 + 2] = vz
    this.colors[i3] = r
    this.colors[i3 + 1] = g
    this.colors[i3 + 2] = b
    this.ages[i] = 0
    this.lives[i] = life
    this.startSizes[i] = size
    this.sizes[i] = size
    this.growths[i] = growth
    this.startAlphas[i] = alpha
    this.alphas[i] = alpha
  }

  private kill(index: number): void {
    this.lives[index] = 0
    this.alphas[index] = 0
    this.positions[index * 3 + 1] = -1000
  }

  update(dt: number, ambientR: number, ambientG: number, ambientB: number): void {
    let active = 0
    for (let i = 0; i < this.cap; i += 1) {
      if (this.lives[i] <= 0) continue
      this.ages[i] += dt
      if (this.ages[i] >= this.lives[i]) {
        this.kill(i)
        continue
      }
      const i3 = i * 3
      this.positions[i3] += this.velocities[i3] * dt
      this.positions[i3 + 1] += this.velocities[i3 + 1] * dt
      this.positions[i3 + 2] += this.velocities[i3 + 2] * dt
      this.velocities[i3] *= Math.exp(-0.55 * dt)
      this.velocities[i3 + 2] *= Math.exp(-0.55 * dt)
      const t = this.ages[i] / this.lives[i]
      this.sizes[i] = this.startSizes[i] + this.growths[i] * t
      this.alphas[i] = this.startAlphas[i] * Math.sin(Math.PI * Math.min(1, t))
      active += 1
    }
    this.activeCount = active
    const geometry = this.points.geometry
    ;(geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true
    ;(geometry.attributes.aColor as THREE.BufferAttribute).needsUpdate = true
    ;(geometry.attributes.aAlpha as THREE.BufferAttribute).needsUpdate = true
    ;(geometry.attributes.aSize as THREE.BufferAttribute).needsUpdate = true
    const material = this.points.material as THREE.ShaderMaterial
    ;(material.uniforms.tint.value as THREE.Color).setRGB(ambientR, ambientG, ambientB)
    this.points.visible = active > 0 && this.cap > 0
  }
}
