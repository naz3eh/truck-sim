import * as THREE from "three"
import type { QualityTier } from "@/config"
import { QUALITY } from "@/config"

export class MirrorSystem {
  private readonly renderer: THREE.WebGLRenderer | import("three/webgpu").WebGPURenderer
  private readonly scene: THREE.Scene
  private readonly rig: THREE.Group
  private readonly leftQuad: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>
  private readonly rightQuad: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>
  mode: "off" | "low" | "high" = "high"
  fps = 15
  leftFrames = 0
  rightFrames = 0
  private leftTarget: THREE.WebGLRenderTarget | null = null
  private rightTarget: THREE.WebGLRenderTarget | null = null
  private readonly leftCamera = new THREE.PerspectiveCamera(40, 1.6, 0.1, 3600)
  private readonly rightCamera = new THREE.PerspectiveCamera(40, 1.6, 0.1, 3600)
  private readonly leftPosition = new THREE.Vector3()
  private readonly rightPosition = new THREE.Vector3()
  private readonly excludedObjects: readonly THREE.Object3D[]
  private readonly dynamicExclusions: readonly THREE.Object3D[]
  private lastLeft = 0
  private lastRight = 0

  constructor(
    renderer: THREE.WebGLRenderer | import("three/webgpu").WebGPURenderer,
    scene: THREE.Scene,
    rig: THREE.Group,
    leftQuad: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>,
    rightQuad: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>,
    excludedObjects: readonly THREE.Object3D[] = [],
    dynamicExclusions: readonly THREE.Object3D[] = []
  ) {
    this.renderer = renderer
    this.scene = scene
    this.rig = rig
    this.leftQuad = leftQuad
    this.rightQuad = rightQuad
    this.excludedObjects = excludedObjects
    this.dynamicExclusions = dynamicExclusions
  }

  setMode(mode: "off" | "low" | "high"): void {
    if (this.mode === mode) return
    this.mode = mode
    if (mode === "off") {
      this.disposeTargets()
      this.leftQuad.material.map = null
      this.rightQuad.material.map = null
      this.leftQuad.material.color.set(0x080b10)
      this.rightQuad.material.color.set(0x080b10)
      this.leftQuad.material.needsUpdate = true
      this.rightQuad.material.needsUpdate = true
    }
  }

  applyTier(tier: QualityTier): void {
    if (tier === "low") this.setMode("off")
    else if (tier === "medium") this.setMode("low")
    else if (this.mode === "off") this.setMode("high")
  }

  private disposeTargets(): void {
    this.leftTarget?.dispose()
    this.rightTarget?.dispose()
    this.leftTarget = null
    this.rightTarget = null
  }

  private ensureTargets(): void {
    if (this.mode === "off") return
    const settings = this.mode === "high" ? QUALITY.high.mirrorResolution : QUALITY.medium.mirrorResolution
    const [width, height] = settings
    if (!this.leftTarget || this.leftTarget.width !== width) {
      this.disposeTargets()
      this.leftTarget = new THREE.WebGLRenderTarget(width, height, { depthBuffer: true })
      this.rightTarget = new THREE.WebGLRenderTarget(width, height, { depthBuffer: true })
      this.leftTarget.texture.colorSpace = THREE.SRGBColorSpace
      this.rightTarget.texture.colorSpace = THREE.SRGBColorSpace
    }
  }

  renderProbe(): void {
    if (this.mode === "off") return
    this.ensureTargets()
    if (!this.leftTarget) return
    this.renderMirror(this.leftCamera, this.leftQuad, this.leftTarget, -1)
  }

  update(now: number): void {
    if (this.mode === "off") return
    this.ensureTargets()
    if (!this.leftTarget || !this.rightTarget) return
    const interval = 1 / Math.max(1, this.fps)
    if (now - this.lastLeft >= interval) {
      this.lastLeft = now
      this.renderMirror(this.leftCamera, this.leftQuad, this.leftTarget, -1)
      this.leftFrames += 1
      if (this.leftQuad.material.map !== this.leftTarget.texture) {
        this.leftQuad.material.map = this.leftTarget.texture
        this.leftQuad.material.color.set(0xffffff)
        this.leftQuad.material.needsUpdate = true
      }
    } else if (now - this.lastRight >= interval) {
      this.lastRight = now
      this.renderMirror(this.rightCamera, this.rightQuad, this.rightTarget, 1)
      this.rightFrames += 1
      if (this.rightQuad.material.map !== this.rightTarget.texture) {
        this.rightQuad.material.map = this.rightTarget.texture
        this.rightQuad.material.color.set(0xffffff)
        this.rightQuad.material.needsUpdate = true
      }
    }
  }

  private renderMirror(camera: THREE.PerspectiveCamera, quad: THREE.Mesh, target: THREE.WebGLRenderTarget, side: -1 | 1): void {
    quad.getWorldPosition(side < 0 ? this.leftPosition : this.rightPosition)
    camera.position.copy(side < 0 ? this.leftPosition : this.rightPosition)
    camera.rotation.order = "YXZ"
    camera.rotation.set(-0.08, this.rig.rotation.y + Math.PI + side * 0.16, 0)
    const previousTarget = this.renderer.getRenderTarget()
    const leftVisible = this.leftQuad.visible
    const rightVisible = this.rightQuad.visible
    const cabGroup = this.leftQuad.parent
    const cabVisible = cabGroup?.visible ?? true
    const hidden: Array<{ object: THREE.Object3D; visible: boolean }> = []
    const hide = (object: THREE.Object3D) => {
      if (!object.visible || hidden.some((entry) => entry.object === object)) return
      hidden.push({ object, visible: object.visible })
      object.visible = false
    }
    this.leftQuad.visible = false
    this.rightQuad.visible = false
    if (cabGroup) cabGroup.visible = false
    for (const object of this.excludedObjects) hide(object)
    // Low-resolution mirrors cannot resolve wheel and cab details. Draw
    // the existing two-mesh traffic proxy only for this reflection.
    const proxies: THREE.Object3D[] = []
    for (const object of this.dynamicExclusions) {
      if (object.userData.mirrorHidden) hide(object)
      else if (this.mode === "low" && object.visible && object.userData.trafficPair) {
        const [detailed, proxy] = object.children
        if (detailed.visible && !proxy.visible) {
          hide(detailed)
          proxy.visible = true
          proxies.push(proxy)
        }
      }
    }
    const shadows = this.renderer.shadowMap
    const shadowAutoUpdate = "autoUpdate" in shadows && shadows.autoUpdate
    if ("autoUpdate" in shadows) shadows.autoUpdate = false
    try {
      this.renderer.setRenderTarget(target)
      this.renderer.render(this.scene, camera)
      if (this.renderer instanceof THREE.WebGLRenderer) this.renderer.setRenderTarget(previousTarget as THREE.WebGLRenderTarget | null)
      else this.renderer.setRenderTarget(previousTarget)
    } finally {
      if ("autoUpdate" in shadows) shadows.autoUpdate = shadowAutoUpdate
      for (const proxy of proxies) proxy.visible = false
      for (const entry of hidden.reverse()) entry.object.visible = entry.visible
      if (cabGroup) cabGroup.visible = cabVisible
      this.leftQuad.visible = leftVisible
      this.rightQuad.visible = rightVisible
    }
  }
}
