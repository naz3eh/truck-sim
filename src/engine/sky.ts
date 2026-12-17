import { weatherMap } from "./weatherMap"
import { route } from "./routes"
import * as THREE from "three"
import { hash2, mulberry32 } from "@/sim/random"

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
        cloud: { value: new THREE.Vector2() },
        dayBlend: { value: 1 },
        sun: { value: new THREE.Vector3() },
        sunset: { value: 0 },
        atmosphere: { value: weatherMap },
        drift: { value: 0 },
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
        uniform vec2 cloud;
        uniform float dayBlend;
        uniform vec3 sun;
        uniform float sunset;
        uniform sampler2D hdriMap;
        uniform sampler2D atmosphere;
        uniform float drift;
        uniform float hdriReady;
        varying vec3 vDirection;
        void main() {
          vec3 dir = normalize(vDirection);
          float h = clamp(dir.y, 0.0, 1.0);
          vec3 low = mix(horizonColor, midColor, smoothstep(0.0, 0.32, h));
          vec3 procedural = mix(low, zenithColor, smoothstep(0.12, 0.45, h));
          vec2 uv = vec2(atan(dir.z, dir.x) / 6.28318530718 + 0.5, 0.5 + asin(clamp(dir.y, -1.0, 1.0)) / 3.14159265359);
          vec3 hdri = texture2D(hdriMap, uv).rgb;
          vec3 daySky = mix(procedural, hdri, hdriReady * smoothstep(0.0, 0.19, h));
          ${route.terrain === "ridge" ? "daySky = mix(daySky,vec3(.95,.81,.62),.36*(1.-h));" : ""}
          ${route.terrain === "fields" ? "daySky *= vec3(.81,.95,1.15);" : ""}
          // Keep the HDR cloud shapes in the storm and sunset palettes.
          float detail = hdriReady * smoothstep(.01,.16,h);
          float relief = (hdri.g / (.42 + hdri.g) - .5) * detail;
          float angle = max(0., 1. - dot(dir,sun));
          vec3 dusk = procedural * (1. + relief * 1.25);
          dusk += vec3(1.,.48,.14) * (1.2 + relief) / (1. + angle*22.);
          dusk += vec3(7.,4.,1.8) * (1. - smoothstep(.000016,.000055,angle));
          vec3 sky = mix(procedural,daySky,dayBlend) + (dusk-procedural)*sunset;
          float veil = .91 - .65*h + relief*.95;
          vec3 grey = vec3(.79,.87,.99) * veil * cloud.y;
          vec2 ground = dir.xz * (.12 / (.085+h)) + vec2(drift,0.);
          vec2 vapour = texture2D(atmosphere,ground).rg;
          float opacity = vapour.r * smoothstep(.025,.19,h);
          vec3 scatter = mix(vec3(.55,.63,.76),vec3(1.28,1.25,1.2),vapour.g);
          scatter *= mix(vec3(1.),vec3(1.,.52,.26),sunset);
          sky = mix(sky,scatter*cloud.y,opacity*.56);
          grey *= 1. + opacity * (vapour.g-.56)*.8;
          gl_FragColor = vec4(mix(sky,grey,cloud.x),1.);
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

    this.addRidge(1200, 0.62, 58, 11, 0x526570, 0x895533, 0x060b16)
    this.addRidge(1800, 0.51, 142, 23, 0x637e98, 0xa06a42, 0x050a14)
    this.addRidge(2400, 0.42, 246, 37, 0x7996b2, 0xad7449, 0x040812)
    this.addRidge(3200, 0.35, 410, 41, 0x99b2cc, 0xbb7f52, 0x040812)
    this.addRidge(4200, 0.29, 630, 53, 0xb4cce4, 0xc99870, 0x040812)
  }

  setHdri(texture: THREE.Texture): void {
    this.material.uniforms.hdriMap.value = texture
    this.material.uniforms.hdriReady.value = 1
  }

  private addRidge(radius: number, k: number, height: number, seed: number, day: number, golden: number, night: number): void {
    const segments = 640
    const positions = new Float32Array((segments + 1) * 2 * 3)
    const indices: number[] = []
    const colours: number[] = []
    for (let i = 0; i <= segments; i += 1) {
      const angle = (i / segments) * Math.PI * 2
      const crest = (span: number) => {
        const j = Math.floor(i / span)
        return THREE.MathUtils.lerp(hash2(j, seed), hash2((j + 1) % (segments / span), seed),
          THREE.MathUtils.smoothstep(i % span / span, 0.22, 0.78))
      }
      const top = height * (0.63 + 0.35 * crest(32) + 0.09 * crest(8) + 0.025 * hash2(i % segments, seed))
      // Haze accumulates at the foot of the hills, with darker folds at the crest.
      const shade = 0.64 + .27 * crest(8) + .13 * crest(32)
      colours.push(1,1,1, shade, shade, shade)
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
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(colours, 3))
    const material = new THREE.MeshBasicMaterial({ color: day, vertexColors: true, fog: false, side: THREE.BackSide })
    this.ridges.push({ material, k, day: new THREE.Color(day), golden: new THREE.Color(golden), night: new THREE.Color(night) })
    const mesh = new THREE.Mesh(geometry, material)
    mesh.renderOrder = -8
    this.group.add(mesh)
  }

  update(nightBlend: number, goldenBlend = 0, dayBlend = 0, fogColor?: THREE.Color, wet = 0, sun?: THREE.Vector3, seconds = 0): void {
    this.material.uniforms.drift.value = seconds * .0018
    if (sun) this.material.uniforms.sun.value.copy(sun)
    this.material.uniforms.sunset.value = goldenBlend
    this.material.uniforms.cloud.value.set(wet, dayBlend + .5*goldenBlend + .012*nightBlend)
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
    this.starMaterial.opacity = Math.max(0, nightBlend * (1-wet) * 0.9 - goldenBlend * 0.15)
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
