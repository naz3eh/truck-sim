import * as THREE from "three"
import { mulberry32 } from "@/sim/random"

const DUSK_HORIZON = new THREE.Color("#ff7a2a")
const DUSK_MID = new THREE.Color("#7a3b5e")
const DUSK_ZENITH = new THREE.Color("#1a2147")
const NIGHT_HORIZON = new THREE.Color("#10172e")
const NIGHT_MID = new THREE.Color("#071022")
const NIGHT_ZENITH = new THREE.Color("#03050c")

export class SkyDome {
  readonly group = new THREE.Group()
  private readonly material: THREE.ShaderMaterial
  private readonly stars: THREE.Points
  private readonly starMaterial: THREE.PointsMaterial
  private readonly ridgeMaterials: THREE.MeshBasicMaterial[] = []
  blend = 0

  constructor() {
    this.material = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        horizonColor: { value: DUSK_HORIZON.clone() },
        midColor: { value: DUSK_MID.clone() },
        zenithColor: { value: DUSK_ZENITH.clone() },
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
        varying vec3 vDirection;
        void main() {
          float h = clamp(vDirection.y, 0.0, 1.0);
          vec3 low = mix(horizonColor, midColor, smoothstep(0.0, 0.32, h));
          vec3 color = mix(low, zenithColor, smoothstep(0.22, 0.9, h));
          gl_FragColor = vec4(color, 1.0);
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
    this.starMaterial = new THREE.PointsMaterial({ color: 0xdde7ff, size: 2.1, sizeAttenuation: false, transparent: true, opacity: 0.45, depthWrite: false })
    this.stars = new THREE.Points(starGeometry, this.starMaterial)
    this.group.add(this.stars)

    this.addRidge(1500, 0x070b17, 34, 11)
    this.addRidge(2200, 0x0a1020, 52, 23)
    this.addRidge(3000, 0x10182b, 72, 37)
  }

  private addRidge(radius: number, color: number, height: number, seed: number): void {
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
    const material = new THREE.MeshBasicMaterial({ color, fog: true })
    this.ridgeMaterials.push(material)
    const mesh = new THREE.Mesh(geometry, material)
    mesh.renderOrder = -8
    this.group.add(mesh)
  }

  update(nightBlend: number): void {
    this.blend = nightBlend
    const horizon = this.material.uniforms.horizonColor.value as THREE.Color
    const mid = this.material.uniforms.midColor.value as THREE.Color
    const zenith = this.material.uniforms.zenithColor.value as THREE.Color
    horizon.copy(DUSK_HORIZON).lerp(NIGHT_HORIZON, nightBlend)
    mid.copy(DUSK_MID).lerp(NIGHT_MID, nightBlend)
    zenith.copy(DUSK_ZENITH).lerp(NIGHT_ZENITH, nightBlend)
    this.starMaterial.opacity = 0.45 + nightBlend * 0.55
  }
}
