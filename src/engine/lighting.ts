import * as THREE from "three"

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

export class LightingRig {
  readonly hemisphere: THREE.HemisphereLight
  readonly ambient: THREE.AmbientLight
  readonly headlightLeft: THREE.SpotLight
  readonly headlightRight: THREE.SpotLight
  readonly pointLights: THREE.PointLight[] = []
  readonly beamLeft: THREE.Mesh
  readonly beamRight: THREE.Mesh
  readonly groundPool: THREE.Mesh
  headlightsOn = true
  highBeam = false
  nightBlend = 0

  constructor(scene: THREE.Object3D, vehicleRig: THREE.Group) {
    this.hemisphere = new THREE.HemisphereLight(0x3a4a7a, 0x0a0a0e, 0.55)
    scene.add(this.hemisphere)
    this.ambient = new THREE.AmbientLight(0x27324e, 0.18)
    scene.add(this.ambient)

    const makeHeadlight = (x: number) => {
      const light = new THREE.SpotLight(0xfff1d6, 560, 140, 0.42, 0.6, 1.6)
      light.position.set(x, 1.45, -1.15)
      const target = new THREE.Object3D()
      target.position.set(x * 2.2, 0.15, -55)
      vehicleRig.add(target)
      light.target = target
      vehicleRig.add(light)
      return light
    }
    this.headlightLeft = makeHeadlight(-0.82)
    this.headlightRight = makeHeadlight(0.82)

    const beamMaterial = new THREE.MeshBasicMaterial({ color: 0xffe7b8, transparent: true, opacity: 0.035, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })
    const beamGeometry = new THREE.ConeGeometry(4.2, 52, 24, 1, true)
    beamGeometry.rotateX(-Math.PI / 2)
    beamGeometry.translate(0, 0, -26)
    this.beamLeft = new THREE.Mesh(beamGeometry, beamMaterial)
    this.beamRight = new THREE.Mesh(beamGeometry, beamMaterial.clone())
    this.beamLeft.position.set(-0.82, 1.35, -1.2)
    this.beamRight.position.set(0.82, 1.35, -1.2)
    vehicleRig.add(this.beamLeft, this.beamRight)

    const poolTexture = makePoolTexture()
    this.groundPool = new THREE.Mesh(
      new THREE.PlaneGeometry(16, 32),
      new THREE.MeshBasicMaterial({ map: poolTexture, transparent: true, opacity: 0.28, depthWrite: false, blending: THREE.AdditiveBlending })
    )
    this.groundPool.rotation.x = -Math.PI / 2
    this.groundPool.position.set(0, 0.035, -22)
    vehicleRig.add(this.groundPool)

    for (let i = 0; i < 4; i += 1) {
      const point = new THREE.PointLight(0xffb347, 900, 40, 2)
      point.position.set(0, -1000, 0)
      scene.add(point)
      this.pointLights.push(point)
    }
  }

  setHeadlights(on: boolean): void {
    this.headlightsOn = on
  }

  setHighBeam(high: boolean): void {
    this.highBeam = high
  }

  update(dt: number, nightBlend: number, rainWet: number, acceleration: number): void {
    this.nightBlend = nightBlend
    this.hemisphere.intensity = 0.55 - nightBlend * 0.33
    this.ambient.intensity = 0.18 - nightBlend * 0.08
    const targetIntensity = this.headlightsOn ? (this.highBeam ? 880 : 560) : 0
    const targetDistance = this.highBeam ? 220 : 140
    const targetAngle = this.highBeam ? 0.3 : 0.42
    for (const light of [this.headlightLeft, this.headlightRight]) {
      light.intensity += (targetIntensity - light.intensity) * Math.min(1, dt / 0.12)
      light.distance = targetDistance
      light.angle += (targetAngle - light.angle) * Math.min(1, dt / 0.12)
      light.target.position.y = 0.15 - acceleration * 0.05
    }
    const beamOpacity = this.headlightsOn ? (this.highBeam ? 0.07 : 0.035) * (1 + rainWet) : 0
    ;(this.beamLeft.material as THREE.MeshBasicMaterial).opacity = beamOpacity
    ;(this.beamRight.material as THREE.MeshBasicMaterial).opacity = beamOpacity
    this.beamLeft.scale.z = this.highBeam ? 1.5 : 1
    this.beamRight.scale.z = this.highBeam ? 1.5 : 1
    ;(this.groundPool.material as THREE.MeshBasicMaterial).opacity = this.headlightsOn ? 0.28 + rainWet * 0.12 : 0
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
