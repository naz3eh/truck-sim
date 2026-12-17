import { sceneryRandom } from "./preset"
import * as THREE from "three"

const DAY_GROUND = new THREE.Color(0x4d5a32)

function makePoolTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas")
  canvas.width = 128
  canvas.height = 128
  const ctx = canvas.getContext("2d")
  if (ctx) {
    const gradient = ctx.createRadialGradient(64, 64, 4, 64, 64, 64)
    gradient.addColorStop(0, "rgba(255, 190, 100, 0.48)")
    gradient.addColorStop(0.5, "rgba(255, 150, 65, 0.15)")
    gradient.addColorStop(1, "rgba(255, 150, 65, 0)")
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, 128, 128)
  }
  return new THREE.CanvasTexture(canvas)
}

function makeBeamMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      color: { value: new THREE.Color(0xffe7b8) },
      opacity: { value: 0.025 },
      time: { value: 0 },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewPosition;
      void main() {
        vUv = uv;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewPosition = -mvPosition.xyz;
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      uniform vec3 color;
      uniform float opacity;
      uniform float time;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewPosition;
      void main() {
        float facing = abs(dot(normalize(vNormal), normalize(vViewPosition)));
        float softEdge = 0.45 + 0.55 * pow(facing, 1.4);
        float endFade = smoothstep(0.015, 0.16, vUv.y) * (1.0 - smoothstep(0.86, 1.0, vUv.y));
        float distanceFade = exp(-vUv.y * 1.75);
        float dust = 0.86 + 0.09 * sin(vUv.y * 41.0 + time * 0.7) + 0.05 * sin(vUv.y * 93.0 - time * 1.1);
        gl_FragColor = vec4(color, opacity * softEdge * endFade * distanceFade * dust);
      }
    `,
  })
}

class BeamDust {
  readonly points: THREE.Points
  private readonly positions = new Float32Array(150 * 3)
  private count = 150

  constructor(parent: THREE.Object3D) {
    for (let i = 0; i < 150; i += 1) this.reset(i, true)
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute("position", new THREE.BufferAttribute(this.positions, 3).setUsage(THREE.DynamicDrawUsage))
    const material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        opacity: { value: 0 },
        color: { value: new THREE.Color(0xffe5b0) },
      },
      vertexShader: `
        varying float vFade;
        void main() {
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          float axisY = 1.45 + position.z * 0.024;
          float width = 0.45 + abs(position.z) * 0.085;
          float distanceToBeam = length(vec2(position.x, position.y - axisY)) / width;
          vFade = clamp(1.15 - distanceToBeam, 0.0, 1.0) * smoothstep(-46.0, -4.0, position.z);
          gl_PointSize = 24.0 / max(1.0, -mvPosition.z);
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        uniform float opacity;
        uniform vec3 color;
        varying float vFade;
        void main() {
          vec2 centred = gl_PointCoord - 0.5;
          float circle = smoothstep(0.5, 0.05, length(centred));
          gl_FragColor = vec4(color, opacity * vFade * circle);
        }
      `,
    })
    this.points = new THREE.Points(geometry, material)
    this.points.frustumCulled = false
    parent.add(this.points)
  }

  private reset(index: number, initial = false): void {
    const z = initial ? -4 - sceneryRandom() * 38 : -38 - sceneryRandom() * 5
    const spread = Math.max(0.5, Math.abs(z) * 0.09)
    this.positions[index * 3] = (sceneryRandom() - 0.5) * spread * 1.7
    const axisY = 1.45 + z * 0.024
    this.positions[index * 3 + 1] = Math.max(0.12, axisY + (sceneryRandom() - 0.5) * spread * 0.85)
    this.positions[index * 3 + 2] = z
  }

  setCount(count: number): void {
    this.count = Math.max(0, Math.min(150, Math.floor(count)))
    for (let i = this.count; i < 150; i += 1) this.positions[i * 3 + 1] = -1000
  }

  update(dt: number, speed: number, opacity: number): void {
    for (let i = 0; i < this.count; i += 1) {
      const zIndex = i * 3 + 2
      this.positions[zIndex] += Math.max(2, speed) * dt * 0.82
      if (this.positions[zIndex] > -1) this.reset(i)
    }
    ;(this.points.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true
    const material = this.points.material as THREE.ShaderMaterial
    material.uniforms.opacity.value = opacity
    this.points.visible = opacity > 0.01 && this.count > 0
  }
}

export class LightingRig {
  readonly hemisphere: THREE.HemisphereLight
  readonly ambient: THREE.AmbientLight
  readonly sun: THREE.DirectionalLight
  readonly headlightLeft: THREE.SpotLight
  readonly headlightRight: THREE.SpotLight
  readonly pointLights: THREE.PointLight[] = []
  readonly beamLeft: THREE.Mesh
  readonly beamRight: THREE.Mesh
  readonly groundPool: THREE.Mesh
  readonly beamDust: BeamDust
  headlightsOn = true
  highBeam = false
  nightBlend = 0
  readonly sunDirection = new THREE.Vector3(0.35, 0.75, -0.4).normalize()
  private sunAzimuth = Math.atan2(0.35, -0.4)
  private readonly sunTarget = new THREE.Object3D()
  private readonly shadowRoot: THREE.Object3D

  constructor(scene: THREE.Object3D, vehicleRig: THREE.Group, shadowRoot?: THREE.Object3D) {
    this.shadowRoot = shadowRoot ?? scene
    this.hemisphere = new THREE.HemisphereLight(0x9fc8ff, DAY_GROUND, 1.0)
    scene.add(this.hemisphere)
    this.ambient = new THREE.AmbientLight(0x8095b8, 0.12)
    scene.add(this.ambient)

    this.sun = new THREE.DirectionalLight(0xfff3df, 3.0)
    this.sun.position.set(40, 80, -30)
    this.sunTarget.position.set(0, 0, 0)
    this.sun.target = this.sunTarget
    this.sun.castShadow = false
    this.sun.shadow.mapSize.set(1024, 1024)
    this.sun.shadow.camera.near = 5
    this.sun.shadow.camera.far = 180
    this.sun.shadow.camera.left = -34
    this.sun.shadow.camera.right = 34
    this.sun.shadow.camera.top = 34
    this.sun.shadow.camera.bottom = -34
    this.sun.shadow.bias = -0.00018
    this.sun.shadow.normalBias = 0.025
    this.shadowRoot.add(this.sun, this.sunTarget)

    const makeHeadlight = (x: number) => {
      const light = new THREE.SpotLight(0xfff1d6, 560, 140, 0.42, 0.6, 1.6)
      light.position.set(x, 1.45, -1.15)
      const target = new THREE.Object3D()
      target.position.set(x * 2.2, 0.15, -55)
      vehicleRig.add(target)
      light.target = target
      light.castShadow = false
      light.shadow.mapSize.set(1024, 1024)
      light.shadow.camera.near = 0.5
      light.shadow.camera.far = 90
      light.shadow.bias = -0.0004
      light.shadow.normalBias = 0.02
      vehicleRig.add(light)
      return light
    }
    this.headlightLeft = makeHeadlight(-0.82)
    this.headlightRight = makeHeadlight(0.82)

    const beamGeometry = new THREE.ConeGeometry(4.2, 52, 24, 1, true)
    beamGeometry.rotateX(Math.PI / 2)
    beamGeometry.translate(0, 0, -26)
    this.beamLeft = new THREE.Mesh(beamGeometry, makeBeamMaterial())
    this.beamRight = new THREE.Mesh(beamGeometry, makeBeamMaterial())
    this.beamLeft.position.set(-0.82, 1.35, -1.2)
    this.beamRight.position.set(0.82, 1.35, -1.2)
    this.beamLeft.rotation.x = -0.055
    this.beamRight.rotation.x = -0.055
    vehicleRig.add(this.beamLeft, this.beamRight)

    const poolTexture = makePoolTexture()
    this.groundPool = new THREE.Mesh(
      new THREE.PlaneGeometry(16, 32),
      new THREE.MeshBasicMaterial({ map: poolTexture, transparent: true, opacity: 0.28, depthWrite: false, blending: THREE.AdditiveBlending })
    )
    this.groundPool.rotation.x = -Math.PI / 2
    this.groundPool.position.set(0, 0.035, -22)
    vehicleRig.add(this.groundPool)
    this.beamDust = new BeamDust(vehicleRig)

    for (let i = 0; i < 4; i += 1) {
      const point = new THREE.PointLight(0xffb347, 900, 40, 2)
      point.position.set(0, -1000, 0)
      scene.add(point)
      this.pointLights.push(point)
    }
  }

  setSunDirection(direction: THREE.Vector3): void {
    this.sunAzimuth = Math.atan2(direction.x, direction.z)
  }

  configureSunShadows(size: number): void {
    this.sun.castShadow = size > 0
    if (size > 0) {
      this.sun.shadow.mapSize.set(size, size)
      this.sun.shadow.map?.dispose()
      this.sun.shadow.map = null
    }
  }

  configureHeadlightShadows(enabled: boolean): void {
    this.headlightLeft.castShadow = enabled
    this.headlightRight.castShadow = false
  }

  configureDust(count: number): void {
    this.beamDust.setCount(count)
  }

  updateSunShadowTarget(rigPosition: THREE.Vector3): void {
    const width = this.sun.shadow.camera.right - this.sun.shadow.camera.left
    const texel = width / Math.max(1, this.sun.shadow.mapSize.x)
    const x = Math.round(rigPosition.x / texel) * texel
    const z = Math.round(rigPosition.z / texel) * texel
    this.sunTarget.position.set(x, rigPosition.y, z)
    this.sun.position.copy(this.sunTarget.position).addScaledVector(this.sunDirection, 90)
  }

  setHeadlights(on: boolean): void {
    this.headlightsOn = on
  }

  setHighBeam(high: boolean): void {
    this.highBeam = high
  }

  update(dt: number, dayBlend: number, goldenBlend: number, nightBlend: number, rainWet: number, acceleration: number, time = 0, speed = 0): void {
    this.nightBlend = nightBlend
    const darkBlend = Math.min(1, nightBlend + goldenBlend * 0.55)
    this.hemisphere.intensity = dayBlend * 1.05 + goldenBlend * 0.55 + nightBlend * 0.16
    this.hemisphere.color.setRGB(
      dayBlend * 0.54 + goldenBlend * 0.32 + nightBlend * 0.08,
      dayBlend * 0.74 + goldenBlend * 0.38 + nightBlend * 0.12,
      dayBlend * 1.0 + goldenBlend * 0.58 + nightBlend * 0.32
    )
    this.hemisphere.groundColor.setRGB(
      dayBlend * DAY_GROUND.r + goldenBlend * 0.18 + nightBlend * 0.015,
      dayBlend * DAY_GROUND.g + goldenBlend * 0.12 + nightBlend * 0.018,
      dayBlend * DAY_GROUND.b + goldenBlend * 0.09 + nightBlend * 0.025
    )
    this.ambient.intensity = dayBlend * 0.12 + goldenBlend * 0.07 + nightBlend * 0.025

    const elevation = THREE.MathUtils.degToRad(62 - 51 * goldenBlend)
    this.sunDirection.set(Math.sin(this.sunAzimuth) * Math.cos(elevation), Math.sin(elevation), Math.cos(this.sunAzimuth) * Math.cos(elevation))
    this.sun.intensity = (dayBlend * 3.45 + goldenBlend * 1.55) * (1 - .93 * rainWet)
    this.hemisphere.intensity *= 1 + rainWet * 1.1
    this.sun.color.setRGB(
      dayBlend * 1.0 + goldenBlend * 1.0 + nightBlend * 0.2,
      dayBlend * 0.95 + goldenBlend * 0.52 + nightBlend * 0.22,
      dayBlend * 0.86 + goldenBlend * 0.25 + nightBlend * 0.32
    )
    this.sun.visible = this.sun.intensity > 0.01

    const daylightDim = 1 - dayBlend
    const targetIntensity = this.headlightsOn ? (this.highBeam ? 880 : 560) * daylightDim : 0
    const targetDistance = this.highBeam ? 220 : 140
    const targetAngle = this.highBeam ? 0.3 : 0.42
    for (const light of [this.headlightLeft, this.headlightRight]) {
      light.intensity += (targetIntensity - light.intensity) * Math.min(1, dt / 0.12)
      // Skip the shadow camera as well as both spots once their light has faded.
      light.visible = light.intensity > .01
      light.distance = targetDistance
      light.angle += (targetAngle - light.angle) * Math.min(1, dt / 0.12)
      light.target.position.y = 0.15 - acceleration * 0.05
    }
    const beamOpacity = this.headlightsOn ? (this.highBeam ? 0.065 : 0.04) * darkBlend * (1 + rainWet * 1.4) : 0
    for (const beam of [this.beamLeft, this.beamRight]) {
      const material = beam.material as THREE.ShaderMaterial
      material.uniforms.opacity.value = beamOpacity
      material.uniforms.time.value = time
      beam.visible = beamOpacity > 0.0005
    }
    this.beamLeft.scale.z = this.highBeam ? 1.5 : 1
    this.beamRight.scale.z = this.highBeam ? 1.5 : 1
    this.beamDust.update(dt, speed, this.headlightsOn ? darkBlend * (0.42 + rainWet * 0.32) : 0)
    ;(this.groundPool.material as THREE.MeshBasicMaterial).opacity = this.headlightsOn ? (0.28 + rainWet * 0.12) * darkBlend : 0
  }

  assignPointLights(positions: Array<{ x: number; y: number; z: number; intensity?: number }>): void {
    for (let i = 0; i < this.pointLights.length; i += 1) {
      const light = this.pointLights[i]
      const position = positions[i]
      if (!position) {
        light.position.set(0, -1000, 0)
        light.intensity = 0
      } else {
        light.position.set(position.x, position.y, position.z)
        light.intensity = position.intensity ?? 900
      }
    }
  }
}
