import * as THREE from "three"
import { mulberry32 } from "@/sim/random"

const GOLDEN_HORIZON = new THREE.Color("#f0b36a")
const GOLDEN_MID = new THREE.Color("#c9a58a")
const GOLDEN_ZENITH = new THREE.Color("#6f93c4")
const NIGHT_HORIZON = new THREE.Color("#071226")
const NIGHT_MID = new THREE.Color("#041638")
const NIGHT_ZENITH = new THREE.Color("#020a24")
const DAY_HORIZON = new THREE.Color("#b9d5eb")
const DAY_MID = new THREE.Color("#6fa8dc")
const DAY_ZENITH = new THREE.Color("#2f74c8")

function blankTexture(): THREE.DataTexture {
  const data = new Uint8Array([0, 0, 0, 255])
  const texture = new THREE.DataTexture(data, 1, 1)
  texture.needsUpdate = true
  return texture
}

export class SkyDome {
  readonly group = new THREE.Group()
  private readonly material: THREE.ShaderMaterial
  private readonly stars: THREE.Points
  private readonly starMaterial: THREE.PointsMaterial
  private readonly ridges: Array<{ material: THREE.MeshBasicMaterial; k: number; day: THREE.Color; golden: THREE.Color; night: THREE.Color }> = []
  private readonly ridgeBase = new THREE.Color()
  private readonly fallbackFog = new THREE.Color(0xb7cbe0)
  blend = 0

  constructor() {
    this.material = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        horizonColor: { value: DAY_HORIZON.clone() },
        midColor: { value: DAY_MID.clone() },
        zenithColor: { value: DAY_ZENITH.clone() },
        dayBlend: { value: 1 },
        hdriMap: { value: blankTexture() },
        hdriReady: { value: 0 },
      },
      vertexShader: `
        varying vec3 vDirection;
        void main() {
          vDirection = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 horizonColor;
        uniform vec3 midColor;
        uniform vec3 zenithColor;
        uniform float dayBlend;
        uniform sampler2D hdriMap;
        uniform float hdriReady;
        varying vec3 vDirection;
        void main() {
          vec3 dir = normalize(vDirection);
          float h = clamp(dir.y, 0.0, 1.0);
          vec3 low = mix(horizonColor, midColor, smoothstep(0.0, 0.32, h));
          vec3 procedural = mix(low, zenithColor, smoothstep(0.12, 0.45, h));
          vec2 uv = vec2(atan(dir.z, dir.x) / 6.28318530718 + 0.5, 0.5 - asin(clamp(dir.y, -1.0, 1.0)) / 3.14159265359);
          vec3 hdri = texture2D(hdriMap, uv).rgb;
          vec3 daySky = mix(procedural, hdri, hdriReady);
          gl_FragColor = vec4(mix(procedural, daySky, dayBlend), 1.0);
        }
      `,
    })
    const dome = new THREE.Mesh(new THREE.SphereGeometry(3200, 32, 16), this.material)
    dome.renderOrder = -10
    this.group.add(dome)

    const random = mulberry32(901990)
    const positions = new Float32Array(900 * 3)
    for (let i = 0; i < 900; i += 1) {
      const theta = random() * Math.PI * 2
      const y = 0.16 + random() * 0.82
      const radius = Math.sqrt(Math.max(0, 1 - y * y))
      positions[i * 3] = Math.cos(theta) * radius * 3000
      positions[i * 3 + 1] = y * 3000
      positions[i * 3 + 2] = Math.sin(theta) * radius * 3000
    }
    const starGeometry = new THREE.BufferGeometry()
    starGeometry.setAttribute("position", new THREE.BufferAttribute(positions, 3))
    this.starMaterial = new THREE.PointsMaterial({ color: 0xdde7ff, size: 2.1, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false })
    this.stars = new THREE.Points(starGeometry, this.starMaterial)
    this.group.add(this.stars)

    this.addRidge(1500, 0.55, 70, 11, 0x8ea3b5, 0xa06a42, 0x060b16)
    this.addRidge(2200, 0.40, 120, 23, 0xa3b5c5, 0xad7449, 0x050a14)
    this.addRidge(3000, 0.28, 180, 37, 0xb7c8d6, 0xbb7f52, 0x040812)
  }

  setHdri(texture: THREE.Texture): void {
    this.material.uniforms.hdriMap.value = texture
    this.material.uniforms.hdriReady.value = 1
  }

  private addRidge(radius: number, k: number, height: number, seed: number, day: number, golden: number, night: number): void {
    const segments = 160
    const positions = new Float32Array((segments + 1) * 2 * 3)
    const indices: number[] = []
    for (let i = 0; i <= segments; i += 1) {
      const angle = (i / segments) * Math.PI * 2
      const n = Math.sin(angle * 3.1 + seed) * 0.45 + Math.sin(angle * 7.3 + seed * 0.3) * 0.25 + Math.sin(angle * 13.7) * 0.12
      const top = 8 + height * (0.7 + n)
      const x = Math.cos(angle) * radius
      const z = Math.sin(angle) * radius
      positions[i * 6] = x
      positions[i * 6 + 1] = -8
      positions[i * 6 + 2] = z
      positions[i * 6 + 3] = x
      positions[i * 6 + 4] = top
      positions[i * 6 + 5] = z
      if (i < segments) {
        const a = i * 2
        indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2)
      }
    }
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3))
    geometry.setIndex(indices)
    const material = new THREE.MeshBasicMaterial({ color: day, fog: false })
    this.ridges.push({ material, k, day: new THREE.Color(day), golden: new THREE.Color(golden), night: new THREE.Color(night) })
    const mesh = new THREE.Mesh(geometry, material)
    mesh.renderOrder = -8
    this.group.add(mesh)
  }

  update(nightBlend: number, goldenBlend = 0, dayBlend = 0, fogColor?: THREE.Color): void {
    this.blend = nightBlend
    const total = Math.max(0.001, nightBlend + goldenBlend + dayBlend)
    const weights: Array<[number, { horizon: THREE.Color; mid: THREE.Color; zenith: THREE.Color }]> = [
      [nightBlend / total, { horizon: NIGHT_HORIZON, mid: NIGHT_MID, zenith: NIGHT_ZENITH }],
      [goldenBlend / total, { horizon: GOLDEN_HORIZON, mid: GOLDEN_MID, zenith: GOLDEN_ZENITH }],
      [dayBlend / total, { horizon: DAY_HORIZON, mid: DAY_MID, zenith: DAY_ZENITH }],
    ]
    const horizon = this.material.uniforms.horizonColor.value as THREE.Color
    const mid = this.material.uniforms.midColor.value as THREE.Color
    const zenith = this.material.uniforms.zenithColor.value as THREE.Color
    horizon.setRGB(0, 0, 0)
    mid.setRGB(0, 0, 0)
    zenith.setRGB(0, 0, 0)
    for (const [weight, palette] of weights) {
      horizon.r += palette.horizon.r * weight
      horizon.g += palette.horizon.g * weight
      horizon.b += palette.horizon.b * weight
      mid.r += palette.mid.r * weight
      mid.g += palette.mid.g * weight
      mid.b += palette.mid.b * weight
      zenith.r += palette.zenith.r * weight
      zenith.g += palette.zenith.g * weight
      zenith.b += palette.zenith.b * weight
    }
    this.material.uniforms.dayBlend.value = dayBlend
    this.starMaterial.opacity = Math.max(0, nightBlend * 0.9 - goldenBlend * 0.15)
    const haze = fogColor ?? this.fallbackFog
    const wNight = nightBlend / total
    const wGolden = goldenBlend / total
    const wDay = dayBlend / total
    for (const ridge of this.ridges) {
      const base = this.ridgeBase.setRGB(
        ridge.day.r * wDay + ridge.golden.r * wGolden + ridge.night.r * wNight,
        ridge.day.g * wDay + ridge.golden.g * wGolden + ridge.night.g * wNight,
        ridge.day.b * wDay + ridge.golden.b * wGolden + ridge.night.b * wNight
      )
      ridge.material.color.copy(haze).multiplyScalar(1 - ridge.k).add(base.multiplyScalar(ridge.k))
    }
  }
}
