import type { NativeView } from "./native"
import { route, insideTunnel, Trip, remaining, lengthMetres } from "./routes"
import { preset } from "./preset"
import { hash2 } from "@/sim/random"
import { sceneryRandom } from "./preset"
import * as THREE from "three"
import type { EffectComposer } from "three/addons/postprocessing/EffectComposer.js"

import type { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js"

import type { GTAOPass } from "three/addons/postprocessing/GTAOPass.js"
import type { SMAAPass } from "three/addons/postprocessing/SMAAPass.js"
import type { BokehPass } from "three/addons/postprocessing/BokehPass.js"
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js"
import { AudioEngine } from "@/audio/audioEngine"
import { digitHorn, DIRECT_HORNS, type HornId } from "@/audio/horns"
import type { QualityTier } from "@/config"
import { type RadioState } from "@/radio/radioMachine"
import type { RadioController } from "@/radio/radio"
import { neutralInput, KEY_MAP, type InputState } from "@/sim/input"
import { indicatorAfterPress, indicatorBlinkOn, indicatorSelfCancel } from "@/sim/indicators"
import { AdaptivePixelRatio } from "./adaptivePixelRatio"
import { World, type WorldSnapshot } from "@/sim/world"
import { CabInterior } from "./cab"
import { CameraController } from "./camera"
type Effects = typeof import("./glEffects")
import { checkRendererSupport, type RendererSupport } from "./fallback"
import { LightingRig } from "./lighting"
import { loadPropSet } from "./gltfProps"
import { MirrorSystem } from "./mirrors"
import { ParticleSystem, RoadDust } from "./particles"
import { RoadsideProps } from "./props"
import { QualityManager } from "./quality"
import { RoadChunks } from "./roadChunks"
import { createEnvironment, createScene, loadHdriEnvironment } from "./scene"
import { EnvironmentFeatures } from "./environmentFeatures"
import { AmbientLife } from "./ambient"
import { setSwayEnabled, updateSwayTime } from "./wind"
import { SignPool } from "./signs"
import { SkyDome } from "./sky"
import { ExternalStore } from "./store"
import { TrafficRenderer } from "./trafficRenderer"
import { buildLowTrafficVehicle, buildTruck, setBlobShadowsEnabled, setVehicleLamps, updateVehicleWheels } from "./truckModel"
import { WindshieldRain } from "./windshield"

declare global {
  interface Window {
    __H90__?: unknown
  }
}

export type TimeOfDay = "day" | "golden" | "night"
export type IndicatorState = "off" | "left" | "right" | "hazard"

export interface EngineUiState {
  supported: boolean
  contextLost: boolean
  softwareRenderer: boolean
  started: boolean
  paused: boolean
  speedKmh: number
  rpm: number
  gearLabel: string
  tripKm: number
  quality: QualityTier
  rainOn: boolean
  wipersOn: boolean
  headlightsOn: boolean
  highBeam: boolean
  night: boolean
  timeOfDay: TimeOfDay
  cameraMode: "driver" | "chase"
  laneAssist: boolean
  indicator: IndicatorState
  cruiseTargetKmh: number
  manualGearbox: boolean
  mirrorsMode: "off" | "low" | "high"
  hornType: HornId
  mutedAll: boolean
  radioMuted: boolean
  hudVisible: boolean
  keyHintsOpen: boolean
}

const FIXED_STEP = 1 / 120

function initialUiState(): EngineUiState {
  return {
    supported: true,
    contextLost: false,
    softwareRenderer: false,
    started: false,
    paused: false,
    speedKmh: 0,
    rpm: 700,
    gearLabel: "A1",
    tripKm: 0,
    quality: "high",
    rainOn: false,
    wipersOn: false,
    headlightsOn: true,
    highBeam: false,
    night: false,
    timeOfDay: "day",
    cameraMode: "driver",
    laneAssist: false,
    indicator: "off",
    cruiseTargetKmh: 0,
    manualGearbox: false,
    mirrorsMode: "high",
    hornType: "windtone",
    mutedAll: false,
    radioMuted: false,
    hudVisible: true,
    keyHintsOpen: false,
  }
}

export class TruckEngine {
  readonly store = new ExternalStore<EngineUiState>(initialUiState())
  readonly world = new World()
  readonly audio = new AudioEngine()
  private readonly native?: NativeView
  private readonly renderer: THREE.WebGLRenderer | NativeView["renderer"]
  private readonly scene: THREE.Scene
  private readonly composer?: EffectComposer
  private readonly bloomPass!: UnrealBloomPass
  private readonly gtaoPass!: GTAOPass
  private readonly motionBlurPass!: ShaderPass
  private bokehPass?: BokehPass
  private blurAllowed = false
  private readonly smaaPass!: SMAAPass
  private readonly finishPass!: ShaderPass
  private readonly worldGroup = new THREE.Group()
  private readonly rig = new THREE.Group()
  private readonly roadChunks: RoadChunks
  private readonly props: RoadsideProps
  private readonly signs: SignPool
  private readonly environmentFeatures: EnvironmentFeatures
  private readonly ambientLife: AmbientLife
  private readonly sky = new SkyDome()
  private readonly cab = new CabInterior()
  private readonly playerTruck = buildTruck("player")
  private readonly cameraController: CameraController
  private readonly lighting: LightingRig
  private readonly trafficRenderer: TrafficRenderer
  private readonly windshieldRain = new WindshieldRain()
  private readonly particles = new ParticleSystem(256)
  private readonly roadDust = new RoadDust()
  private readonly dayFog = new THREE.Color(0xcfc3a8).lerp(new THREE.Color(0xb9c6d4), 0.55)
  private readonly goldenFog = new THREE.Color(0xe8a65a)
  private readonly nightFog = new THREE.Color(0x020610)
  private readonly mirrors: MirrorSystem
  private readonly quality: QualityManager
  private readonly input: InputState = neutralInput()
  private readonly radio: RadioController
  private readonly canvas: HTMLCanvasElement
  private readonly raycaster = new THREE.Raycaster()
  private readonly pointerNdc = new THREE.Vector2()
  private readonly pointLightPositions = [
    { x: 0, y: -1000, z: 0, intensity: 0 },
    { x: 0, y: -1000, z: 0, intensity: 0 },
    { x: 0, y: -1000, z: 0, intensity: 0 },
    { x: 0, y: -1000, z: 0, intensity: 0 },
  ]
  private latestSnapshot: WorldSnapshot
  private accumulator = 0
  private lastFrameTime = 0
  private previousS = 0
  private currentS = 0
  private monsoon?: ReturnType<typeof import("./monsoon").installMonsoon>
  private wetness = 0
  private flyoverDim = 0
  private bloomPulse = 0
  private timeOfDay: TimeOfDay = "day"
  private dayBlend = 1
  private goldenBlend = 0
  private nightBlend = 0
  private indicator: IndicatorState = "off"
  private indicatorLampOn = false
  private indicatorSteeringArmed = false
  private lastIndicatorPress: { side: "left" | "right"; at: number } | null = null
  private lastGearLabel = "A1"
  private tyreDustAccumulator = 0
  private brakeDustAccumulator = 0
  private exhaustAccumulator = 0
  private sprayAccumulator = 0
  private disposed = false
  private engineRunning = false
  readonly trip = new Trip(route)
  private paused = false
  private autoPaused = false
  private highBeam = false
  private highBeamBeforeFlash = false
  private highBeamDownAt = 0
  private headlightsOn = true
  private mutedAll = false
  private lastInputAt = 0
  private storeTimer = 1
  private frameTimes: number[] = []
  private brakeHistory: Array<{ time: number; brake: number; speedKmh: number }> = []
  private resizeQueued = false
  private mirrorMode: "off" | "low" | "high" = "high"
  private radioVolume = 55
  private adaptiveRatio: AdaptivePixelRatio | null = null
  private currentPixelRatio = 1
  private readonly photoMode: boolean
  private propsLoaded = 0
  private propsFailed = 0

  constructor(canvas: HTMLCanvasElement, radio: RadioController, rendererString: string, native?: NativeView, effects?: Effects) {
    this.canvas = canvas
    this.native = native
    this.radio = radio
    this.latestSnapshot = this.world.snapshot(this.input)
    const captureParams = new URLSearchParams(window.location.search)
    const captureMode = captureParams.get("capture") === "1"
    this.photoMode = captureMode || captureParams.get("photo") === "1"
    if (preset) {
      Object.assign(this.world.traffic.sameDirection[0], { kind: "slowTruck", active: true, x: -3.5, lane: 0, targetLane: 0, s: 18, length: 10 })
      this.latestSnapshot = this.world.snapshot(this.input)
    }
    if (captureParams.get("rain") !== "0" && ((!preset || preset.startsWith("route-")) ? route.rain : preset.startsWith("rain-"))) {
      this.input.rainOn = this.input.wipersOn = true
      this.wetness = 1
      for (let i = 0; i < 423; i++) {
        this.world.rain.step(1 / 120, true, 0, this.world.wipers.step(1 / 120, true))
      }
      const traffic = this.world.traffic
      Object.assign(traffic.sameDirection[0], { s: 44, x: 0, lane: 1, targetLane: 1 })
      Object.assign(traffic.sameDirection[2], { s: 17, active: true, kind: "car", x: -3.5, lane: 0, targetLane: 0, length: 4, width: 1.9, speed: 19, baseSpeed: 19 })
      Object.assign(traffic.oncoming[1], { s: 30, active: true, kind: "car" })
      this.latestSnapshot = this.world.snapshot(this.input)
    }
    const length = lengthMetres(route)
    let captureStart = captureMode ? Number(captureParams.get("captureStart") ?? "0") : 0
    switch (preset) {
      case "route-start": captureStart = 0; break
      case "route-mid": captureStart = length / 2; break
      case "route-arrive": captureStart = length - 30; break
      case "rain-gantry": captureStart = 31; break
      case "golden-dhaba": captureStart = 473 + hash2(0, 77) * 520; break
    }
    const captureSpeed = captureMode ? Number(captureParams.get("captureSpeed") ?? "0") : 0
    const requestedTime = preset === "golden-dhaba" ? "golden" : preset === "night-traffic" ? "night" : captureParams.get("time")
    if (requestedTime === "day" || requestedTime === "golden" || requestedTime === "night") {
      this.timeOfDay = requestedTime
      this.dayBlend = requestedTime === "day" ? 1 : 0
      this.goldenBlend = requestedTime === "golden" ? 1 : 0
      this.nightBlend = requestedTime === "night" ? 1 : 0
    }
    if ((Number.isFinite(captureStart) && captureStart > 0) || (Number.isFinite(captureSpeed) && captureSpeed > 0)) {
      if (Number.isFinite(captureStart) && captureStart > 0) {
        this.world.vehicle.s = captureStart
        for (const vehicle of [...this.world.traffic.sameDirection, ...this.world.traffic.oncoming, ...this.world.traffic.shoulder]) vehicle.s += captureStart
        this.previousS = captureStart
        this.currentS = captureStart
      }
      if (Number.isFinite(captureSpeed) && captureSpeed > 0) this.world.vehicle.v = captureSpeed
      this.latestSnapshot = this.world.snapshot(this.input)
    }
    this.quality = new QualityManager(rendererString, window.location.href)
    this.quality.onTierChange = () => this.applyQuality()
    const gl = native ? null : new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" })
    this.renderer = native?.renderer ?? gl!
    canvas.dataset.renderer = native ? "webgpu" : "webgl2"
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 0.82
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFShadowMap
    this.renderer.info.autoReset = false
    this.scene = createScene()
    if (gl) this.scene.environment = createEnvironment(gl)
    this.scene.environmentIntensity = 0.35

    this.cameraController = new CameraController(this.rig, this.world.road, window.innerWidth / Math.max(1, window.innerHeight))
    this.cameraController.setReducedMotion(window.matchMedia("(prefers-reduced-motion: reduce)").matches)
    this.roadChunks = new RoadChunks(this.world.road, gl?.capabilities.getMaxAnisotropy() ?? 8)
    this.props = new RoadsideProps(this.world.road)
    this.signs = new SignPool(this.world.road)
    this.trafficRenderer = new TrafficRenderer(this.world.road, this.world.traffic.sameDirection.length, this.world.traffic.oncoming.length)
    this.environmentFeatures = new EnvironmentFeatures(this.world.road)
    this.ambientLife = new AmbientLife(this.world.road)
    this.worldGroup.add(this.roadChunks.group, this.props.group, this.signs.group, this.environmentFeatures.group, this.ambientLife.group, this.trafficRenderer.group)
    this.scene.add(this.worldGroup)
    this.worldGroup.add(this.roadDust.mesh)
    this.props.mirrorExclusions.push(this.roadDust.mesh)
    this.scene.add(this.sky.group)
    this.playerTruck.visible = false
    // The half-resolution occlusion buffer only needs the truck silhouette.
    const truckHull = buildLowTrafficVehicle("player")
    truckHull.visible = false
    this.rig.add(this.playerTruck, truckHull)
    this.rig.add(this.cab.group)
    this.rig.add(this.particles.points)
    this.scene.add(this.rig)
    this.lighting = new LightingRig(this.scene, this.rig, this.scene)
    requestAnimationFrame(() => requestAnimationFrame(() => loadHdriEnvironment(gl, (environment) => {
      if (this.disposed) return
      this.scene.environment = environment.pmrem
      this.sky.setHdri(environment.texture)
      this.lighting.setSunDirection(environment.sunDirection)
    })))
    this.mirrors = new MirrorSystem(
      this.renderer,
      this.scene,
      this.rig,
      this.cab.mirrorLeft,
      this.cab.mirrorRight,
      [this.particles.points, this.ambientLife.group, this.signs.group, this.environmentFeatures.group, this.lighting.beamLeft, this.lighting.beamRight, this.lighting.beamDust.points, this.lighting.groundPool],
      this.props.mirrorExclusions
    )
    this.props.mirrorExclusions.push(...this.trafficRenderer.roots())
    this.cameraController.camera.add(this.windshieldRain.overlay)

    if (native) {
      native.setup(this.scene, this.cameraController.camera, this.roadChunks, this.windshieldRain)
    } else if (gl && effects) {
      const { RenderPass, GTAOPass, EffectComposer, UnrealBloomPass, OutputPass, SMAAPass, MotionBlurShader, FinishShader } = effects
      const renderPass = new RenderPass(this.scene, this.cameraController.camera)
      this.gtaoPass = new GTAOPass(this.scene, this.cameraController.camera, window.innerWidth, window.innerHeight)
      this.gtaoPass.updateGtaoMaterial({ radius: 0.6, distanceExponent: 1, thickness: 1, scale: 1, samples: 12 })
      const gtaoSetSize = this.gtaoPass.setSize.bind(this.gtaoPass)
      this.gtaoPass.setSize = (width: number, height: number) => gtaoSetSize(Math.ceil(width / 2), Math.ceil(height / 2))
      const gtaoRender = this.gtaoPass.render.bind(this.gtaoPass)
      this.gtaoPass.render = (renderer, writeBuffer, readBuffer, deltaTime, maskActive) => {
        const hidden: THREE.Object3D[] = []
        for (const object of [this.sky.group, this.lighting.beamLeft, this.lighting.beamRight, this.lighting.groundPool, this.lighting.beamDust.points, this.cab.group, this.windshieldRain.overlay, this.particles.points, this.ambientLife.group, this.signs.group, this.environmentFeatures.group]) {
          if (object.visible) {
            object.visible = false
            hidden.push(object)
          }
        }
        const trafficSwaps: Array<{ detailed: THREE.Object3D; low: THREE.Object3D }> = []
        if (this.playerTruck.visible) {
          this.playerTruck.visible = false
          truckHull.visible = true
          trafficSwaps.push({ detailed: this.playerTruck, low: truckHull })
        }
        for (const object of this.trafficRenderer.roots()) {
          if (object.userData.skipGtao && object.visible) {
            object.visible = false
            hidden.push(object)
          } else if (object.visible) {
            const detailed = object.children[0]
            const low = object.children[1]
            if (detailed?.visible && low) {
              detailed.visible = false
              low.visible = true
              trafficSwaps.push({ detailed, low })
            }
          }
        }
        this.scene.traverseVisible((object) => {
          if (!(object instanceof THREE.Mesh)) return
          if (object.userData.skipGtao) {
            object.visible = false
            hidden.push(object)
            return
          }
          const materials = Array.isArray(object.material) ? object.material : [object.material]
          const additiveOrGlass = materials.some((material) => material.blending === THREE.AdditiveBlending || (material.transparent && material.depthWrite === false))
          if (additiveOrGlass) {
            object.visible = false
            hidden.push(object)
          }
        })
        const shadowAutoUpdate = renderer.shadowMap.autoUpdate
        renderer.shadowMap.autoUpdate = false
        try {
          gtaoRender(renderer, writeBuffer, readBuffer, deltaTime, maskActive)
        } finally {
          renderer.shadowMap.autoUpdate = shadowAutoUpdate
          for (const swap of trafficSwaps) {
            swap.detailed.visible = true
            swap.low.visible = false
          }
          for (const object of hidden) object.visible = true
        }
      }
      this.bloomPass = new UnrealBloomPass(new THREE.Vector2(window.innerWidth / 2, window.innerHeight / 2), 0.35, 0.5, 1.0)
      // Bloom gathers broad highlights. Limit its pyramid independently of the main view.
      const sizeBloom = this.bloomPass.setSize.bind(this.bloomPass)
      this.bloomPass.setSize = (width, height) => {
        const scale = Math.min(1, 1280 / width, 720 / height)
        sizeBloom(Math.ceil(width * scale), Math.ceil(height * scale))
      }
      this.motionBlurPass = new ShaderPass(MotionBlurShader)
      const outputPass = new OutputPass()
      this.smaaPass = new SMAAPass()
      this.finishPass = new ShaderPass(FinishShader)
      this.composer = new EffectComposer(gl)
      this.composer.addPass(renderPass)
      this.composer.addPass(this.gtaoPass)
      this.composer.addPass(this.windshieldRain.pass)
      this.composer.addPass(this.bloomPass)
      this.composer.addPass(this.motionBlurPass)
      this.composer.addPass(outputPass)
      this.composer.addPass(this.smaaPass)
      this.composer.addPass(this.finishPass)
      if (this.photoMode) {
        void import("three/addons/postprocessing/BokehPass.js").then(({ BokehPass }) => {
          if (this.disposed) return
          this.bokehPass = new BokehPass(this.scene, this.cameraController.camera, { focus: 18, aperture: 0.005, maxblur: 0.0035 })
          this.bokehPass.enabled = this.quality.settings.dof
          this.composer?.insertPass(this.bokehPass, this.composer.passes.indexOf(outputPass))
        })
      }

    }
    this.applyQuality()
    this.canvas.dataset.weather = "webgl"
    if (preset === "rain-chase") this.toggleCamera()
    this.attachListeners()
    this.installDebugObject()
    this.scheduleGltfLoading()
    requestAnimationFrame(() => requestAnimationFrame(() => {
      void import("./monsoon").then(({ installMonsoon, decorateCab, fitCoachwork, loadCanopies }) => {
        if (this.disposed) return
        if (this.quality.tier !== "low" && navigator.gpu && captureParams.get("webgpu") !== "0") {
          void import("./weatherGpu").then(async ({ prepareWeather }) => {
            if (await prepareWeather() && !this.disposed) this.canvas.dataset.weather = "webgpu"
          }).catch(() => { /* The base sky stays active if the optional chunk is offline. */ })
        }
        if (this.quality.tier !== "low") loadCanopies(this.props.trees)
        fitCoachwork([this.playerTruck, ...this.trafficRenderer.sameObjects, ...this.trafficRenderer.oncomingObjects], this.quality.tier !== "low")
        this.cab.updateHands = decorateCab(this.cab.group, this.cab.wheelGroup)
        this.monsoon = installMonsoon(this.roadChunks, this.worldGroup, this.world.road, this.native)
      })
    }))
    this.store.set({ softwareRenderer: this.quality.softwareRenderer, quality: this.quality.tier })
    this.lastFrameTime = performance.now()
    requestAnimationFrame(this.frame)
  }

  startEngine(withRadio: boolean): void {
    if (this.engineRunning) return
    this.engineRunning = true
    this.audio.createAndResume()
    if (withRadio) this.radio.start()
    this.lastInputAt = performance.now() / 1000
    this.store.set({ started: true, hudVisible: true })
  }

  toggleRain(): void {
    this.input.rainOn = !this.input.rainOn
    this.input.wipersOn = this.input.rainOn
    this.inputActivity()
  }

  toggleWipers(): void {
    this.input.wipersOn = !this.input.wipersOn
    this.inputActivity()
  }

  toggleHeadlights(): void {
    this.headlightsOn = !this.headlightsOn
    this.lighting.setHeadlights(this.headlightsOn)
    this.inputActivity()
  }

  toggleCamera(): void {
    this.cameraController.mode = this.cameraController.mode === "driver" ? "chase" : "driver"
    this.cab.group.visible = this.cameraController.mode === "driver"
    this.playerTruck.visible = this.cameraController.mode === "chase"
    this.inputActivity()
  }

  toggleRadioMute(): void {
    const muted = !this.radio.store.getSnapshot().muted
    this.radio.setMuted(muted)
    this.inputActivity()
  }

  toggleMuteAll(): void {
    this.mutedAll = !this.mutedAll
    this.audio.setMuted(this.mutedAll)
    this.radio.setMuted(this.mutedAll || this.radio.store.getSnapshot().muted)
    this.inputActivity()
  }

  cycleHorn(id?: HornId): void {
    const hornType = this.audio.sfx?.cycleHorn(id) ?? "windtone"
    this.store.set({ hornType })
    this.inputActivity()
  }

  cycleMirrors(): void {
    this.mirrorMode = this.mirrorMode === "off" ? "low" : this.mirrorMode === "low" ? "high" : "off"
    if (this.quality.tier === "low") this.mirrors.setMode("off")
    else this.mirrors.setMode(this.quality.tier === "medium" && this.mirrorMode === "high" ? "low" : this.mirrorMode)
    this.inputActivity()
  }

  cycleTimeOfDay(): void {
    this.timeOfDay = this.timeOfDay === "day" ? "golden" : this.timeOfDay === "golden" ? "night" : "day"
    this.inputActivity()
  }

  private pressIndicator(side: "left" | "right"): void {
    const now = performance.now() / 1000
    this.indicator = indicatorAfterPress(this.indicator, side, this.lastIndicatorPress, now)
    this.lastIndicatorPress = { side, at: now }
    this.indicatorSteeringArmed = false
    this.inputActivity()
  }

  private toggleCruise(): void {
    if (this.input.cruiseTarget > 0) {
      this.input.cruiseTarget = 0
    } else if (this.latestSnapshot.speedKmh >= 30) {
      this.input.cruiseTarget = this.latestSnapshot.speed
    }
    this.inputActivity()
  }

  radioCommand(command: "previous" | "play" | "next" | "mute" | "volumeDown" | "volumeUp"): void {
    if (command === "previous") this.radio.command("previous")
    else if (command === "next") this.radio.command("next")
    else if (command === "play") this.radio.command("togglePause")
    else if (command === "mute") this.toggleRadioMute()
    else {
      this.radioVolume = Math.max(0, Math.min(100, this.radioVolume + (command === "volumeUp" ? 5 : -5)))
      this.radio.setVolume(this.radioVolume)
    }
    this.inputActivity()
  }

  setPaused(paused: boolean, automatic = false): void {
    if ((!paused && this.trip.arrived) || !this.engineRunning || this.paused === paused) return
    this.paused = paused
    this.autoPaused = automatic && paused
    if (paused) {
      this.audio.suspend()
      this.radio.pauseForGame()
    } else {
      this.audio.resume()
      this.radio.resumeForGame()
    }
    this.store.set({ paused })
  }

  dispose(): void {
    this.disposed = true
    window.removeEventListener("resize", this.queueResize)
    window.visualViewport?.removeEventListener("resize", this.queueResize)
    document.removeEventListener("keydown", this.onKeyDown)
    document.removeEventListener("keyup", this.onKeyUp)
    document.removeEventListener("visibilitychange", this.onVisibilityChange)
    this.canvas.removeEventListener("pointerdown", this.onPointerDown)
    window.removeEventListener("pointermove", this.onPointerMove)
    window.removeEventListener("pointerup", this.onPointerUp)
    for (const pass of this.composer?.passes ?? []) pass.dispose()
    this.composer?.dispose()
    if (this.native) this.native.dispose()
    else this.renderer.dispose()
  }

  private attachListeners(): void {
    window.addEventListener("resize", this.queueResize)
    window.visualViewport?.addEventListener("resize", this.queueResize)
    document.addEventListener("keydown", this.onKeyDown)
    document.addEventListener("keyup", this.onKeyUp)
    document.addEventListener("visibilitychange", this.onVisibilityChange)
    this.canvas.addEventListener("pointerdown", this.onPointerDown)
    window.addEventListener("pointermove", this.onPointerMove)
    window.addEventListener("pointerup", this.onPointerUp)
    this.canvas.addEventListener("webglcontextlost", (event) => {
      event.preventDefault()
      this.paused = true
      this.store.set({ contextLost: true, paused: true })
    })
  }

  private readonly queueResize = (): void => {
    if (this.resizeQueued) return
    this.resizeQueued = true
    requestAnimationFrame(() => {
      this.resizeQueued = false
      this.resize()
    })
  }

  private resize(): void {
    const width = Math.max(1, window.innerWidth)
    const height = Math.max(1, window.innerHeight)
    this.cameraController.camera.aspect = width / height
    this.cameraController.camera.updateProjectionMatrix()
    this.renderer.setSize(width, height, false)
    this.composer?.setSize(width, height)
  }

  private readonly onVisibilityChange = (): void => {
    if (document.hidden) this.setPaused(true, true)
    else if (this.autoPaused) this.setPaused(false)
  }

  private inputActivity(): void {
    this.lastInputAt = performance.now() / 1000
  }

  private readonly onKeyDown = (event: KeyboardEvent): void => {
    if (event.target instanceof HTMLInputElement) return
    if (event.repeat && !["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "KeyA", "KeyD", "KeyS", "Space", "KeyH"].includes(event.code)) return
    this.inputActivity()
    if (!this.engineRunning || this.trip.arrived) return
    if (this.paused) {
      this.setPaused(false)
      event.preventDefault()
      return
    }
    const digit = digitHorn(event.code)
    if (digit && !event.metaKey && !event.ctrlKey && !event.altKey) {
      this.cycleHorn(digit)
      event.preventDefault()
      return
    }
    const held = KEY_MAP[event.code as keyof typeof KEY_MAP]
    if (held) {
      this.input[held] = true
      if (held === "horn") this.audio.sfx?.setHorn(true)
      event.preventDefault()
      return
    }
    switch (event.code) {
      case "KeyP":
      case "Escape":
        this.setPaused(true)
        break
      case "KeyR":
        this.toggleRain()
        break
      case "KeyW":
        this.toggleWipers()
        break
      case "KeyL":
        this.toggleHeadlights()
        break
      case "KeyC":
        this.toggleCamera()
        break
      case "KeyG":
        this.input.laneAssist = !this.input.laneAssist
        break
      case "KeyT":
        this.input.manual = !this.input.manual
        break
      case "KeyX":
        this.input.shiftUp = true
        break
      case "KeyZ":
        this.input.shiftDown = true
        break
      case "KeyN":
        this.cycleTimeOfDay()
        break
      case "KeyF":
        if (this.highBeamDownAt === 0) {
          this.highBeamDownAt = performance.now()
          this.highBeamBeforeFlash = this.highBeam
          this.highBeam = true
          this.lighting.setHighBeam(true)
        }
        break
      case "KeyJ":
        this.cycleHorn()
        break
      case "KeyQ":
        this.pressIndicator("left")
        break
      case "KeyE":
        this.pressIndicator("right")
        break
      case "KeyY":
        this.cycleMirrors()
        break
      case "KeyV":
        this.toggleCruise()
        break
      case "BracketLeft":
        this.radio.command("previous")
        break
      case "BracketRight":
        this.radio.command("next")
        break
      case "KeyM":
        if (event.shiftKey) this.toggleMuteAll()
        else this.toggleRadioMute()
        break
      case "Minus":
        this.radioCommand("volumeDown")
        break
      case "Equal":
        this.radioCommand("volumeUp")
        break
      case "Slash":
        this.store.set({ keyHintsOpen: !this.store.getSnapshot().keyHintsOpen })
        break
    }
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "KeyA", "KeyD", "Space"].includes(event.code)) event.preventDefault()
  }

  private readonly onKeyUp = (event: KeyboardEvent): void => {
    const held = KEY_MAP[event.code as keyof typeof KEY_MAP]
    if (held) {
      this.input[held] = false
      if (held === "horn") this.audio.sfx?.setHorn(false)
      event.preventDefault()
      return
    }
    if (event.code === "KeyF" && this.highBeamDownAt !== 0) {
      const duration = performance.now() - this.highBeamDownAt
      this.highBeam = duration > 250 ? this.highBeamBeforeFlash : !this.highBeamBeforeFlash
      this.lighting.setHighBeam(this.highBeam)
      this.highBeamDownAt = 0
    }
  }

  private readonly onPointerDown = (event: PointerEvent): void => {
    this.inputActivity()
    const action = this.pickRadioButton(event)
    if (action) {
      this.radioCommand(action)
      return
    }
    this.cameraController.beginLook()
  }

  private readonly onPointerMove = (event: PointerEvent): void => {
    this.inputActivity()
    if (event.buttons !== 0) this.cameraController.drag(event.movementX, event.movementY)
    const action = this.pickRadioButton(event)
    this.canvas.style.cursor = action ? "pointer" : "default"
  }

  private readonly onPointerUp = (): void => {
    this.cameraController.endLook()
  }

  private pickRadioButton(event: PointerEvent): "previous" | "play" | "next" | "mute" | "volumeDown" | "volumeUp" | null {
    const rect = this.canvas.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) return null
    this.pointerNdc.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -(((event.clientY - rect.top) / rect.height) * 2 - 1))
    this.raycaster.setFromCamera(this.pointerNdc, this.cameraController.camera)
    const hits = this.raycaster.intersectObjects(this.cab.buttons, false)
    const action = hits[0]?.object.userData.radioAction
    return typeof action === "string" ? (action as "previous" | "play" | "next" | "mute" | "volumeDown" | "volumeUp") : null
  }

  private postPassNames(): string[] {
    if (this.native) return this.native.passes
    const names = ["render"]
    if (this.gtaoPass.enabled) names.push("gtao")
    if (this.windshieldRain.pass.enabled) names.push("rain")
    if (this.bloomPass.enabled) names.push("bloom")
    if (this.motionBlurPass.enabled) names.push("motionBlur")
    if (this.bokehPass?.enabled) names.push("dof")
    names.push("output")
    if (this.smaaPass.enabled) names.push("smaa")
    if (this.finishPass.enabled) names.push("finish")
    return names
  }

  private scheduleGltfLoading(): void {
    if (!this.quality.settings.glbProps) return
    const order = [
      "street_lamp_02",
      "concrete_road_barrier_02",
      "modular_electricity_poles",
      "shrub_sorrel_01",
      "grass_medium_02",
      "rock_09",
      "old_tyre",
      "barrel_03",
    ]
    const loadNext = (index: number) => {
      if (this.disposed || index >= order.length) return
      const id = order[index]
      const lowPromise = id === "modular_electricity_poles" ? Promise.resolve(null) : loadPropSet(`/models/lod/${id}.glb`)
      void Promise.all([loadPropSet(`/models/${id}.glb`), lowPromise]).then(([scene, lodScene]) => {
        if (this.disposed) return
        if (scene) {
          this.props.installGlbSet(id, scene, lodScene)
          this.propsLoaded += 1
        } else {
          this.propsFailed += 1
        }
        window.setTimeout(() => loadNext(index + 1), 30)
      })
    }
    requestAnimationFrame(() => requestAnimationFrame(() => window.setTimeout(() => loadNext(0), 40)))
  }

  private applyQuality(): void {
    const settings = this.quality.settings
    const pixelRatio = Math.min(window.devicePixelRatio || 1, settings.pixelRatio)
    const pixelRatioMin = Math.min(window.devicePixelRatio || 1, settings.pixelRatioMin)
    this.adaptiveRatio = new AdaptivePixelRatio(pixelRatioMin, pixelRatio, pixelRatio)
    this.currentPixelRatio = pixelRatio
    this.renderer.setPixelRatio(pixelRatio)
    this.composer?.setPixelRatio(pixelRatio)
    this.renderer.shadowMap.enabled = settings.shadowMap > 0
    this.lighting.configureSunShadows(settings.shadowMap)
    this.lighting.configureHeadlightShadows(settings.headlightShadows)
    this.lighting.configureDust(settings.particleCap >= 256 ? 150 : settings.particleCap > 0 ? 60 : 0)
    this.roadChunks.setNormalMapsEnabled(this.quality.tier !== "low")
    this.props.setDetailScale(this.quality.tier === "medium" ? 0.4 : 1)
    this.blurAllowed = settings.motionBlur
    this.props.trees.tier = this.quality.tier
    this.trafficRenderer.detailRange = this.quality.tier === "low" ? 0 : this.quality.tier === "medium" ? 0.35 : 1
    this.props.trees.update(this.world.road, this.world.vehicle.s)
    this.particles.setCap(settings.particleCap)
    this.environmentFeatures.setWaterEnabled(settings.water)
    this.ambientLife.setSwitches(settings.animals, settings.birds, settings.plane)
    setSwayEnabled(settings.sway)
    setBlobShadowsEnabled(this.playerTruck, settings.shadowMap === 0)
    for (const object of [...this.trafficRenderer.group.children]) if (object instanceof THREE.Group) setBlobShadowsEnabled(object, true)
    if (this.composer) {
      this.bloomPass.enabled = settings.bloom
      this.gtaoPass.enabled = settings.gtao
      if (this.bokehPass) this.bokehPass.enabled = settings.dof
      this.smaaPass.enabled = settings.smaa
      this.finishPass.enabled = settings.finish
    }
    this.windshieldRain.pass.enabled = this.quality.tier !== "low" && this.world.rain.activeCount() > 0
    this.windshieldRain.overlay.visible = this.quality.tier === "low" && this.world.rain.activeCount() > 0
    this.mirrors.fps = settings.mirrorFps
    if (this.quality.tier === "low") this.mirrors.setMode("off")
    else this.mirrors.setMode(this.quality.tier === "medium" && this.mirrorMode === "high" ? "low" : this.mirrorMode)
    this.resize()
  }

  private manual = false
  private readonly frame = (): void => {
    if (this.manual) return
    if (this.disposed) return
    requestAnimationFrame(this.frame)
    this.advance()
  }

  private advance(step?: number): void {
    const now = performance.now()
    const rawDt = (now - this.lastFrameTime) / 1000
    this.lastFrameTime = now
    const dt = step ?? (preset && !this.engineRunning ? 0 : Math.min(0.05, Math.max(0, rawDt)))
    if (__H90_E2E__) {
      this.frameTimes.push(rawDt)
      if (this.frameTimes.length > 1200) this.frameTimes.shift()
    }

    let stroke = false
    if (!this.paused) {
      this.accumulator += dt
      let iterations = 0
      while (this.accumulator >= FIXED_STEP && iterations < 10) {
        this.previousS = this.world.vehicle.s
        this.latestSnapshot = this.world.step(FIXED_STEP, this.input)
        stroke ||= this.latestSnapshot.wiperThump
        this.currentS = this.world.vehicle.s
        if (this.engineRunning && this.trip.advance(this.currentS, FIXED_STEP)) {
          this.previousS = this.currentS
          this.setPaused(true)
          this.accumulator = 0
          break
        }
        this.input.shiftUp = false
        this.input.shiftDown = false
        this.accumulator -= FIXED_STEP
        iterations += 1
      }
      if (iterations === 10) this.accumulator = 0
    }
    this.latestSnapshot.wiperThump = stroke
    const alpha = Math.max(0, Math.min(1, this.accumulator / FIXED_STEP))
    const visualS = this.previousS + (this.currentS - this.previousS) * alpha
    this.renderer.info.reset()
    this.renderFrame(preset && !this.engineRunning && !this.manual ? 1 / 60 : dt, visualS, preset ? this.latestSnapshot.time : now / 1000)
    if (this.adaptiveRatio) {
      const forcedMaximum = Math.min(window.devicePixelRatio || 1, this.quality.settings.pixelRatio)
      const nextRatio = this.quality.forced ? forcedMaximum : this.adaptiveRatio.step(rawDt * 1000, dt, !document.hidden && !this.paused)
      if (Math.abs(nextRatio - this.currentPixelRatio) > 0.001) {
        this.currentPixelRatio = nextRatio
        this.renderer.setPixelRatio(nextRatio)
        this.composer?.setPixelRatio(nextRatio)
      }
    }
    this.quality.frame(dt, document.hidden, this.paused, this.adaptiveRatio?.atFloor)
  }

  private renderFrame(dt: number, visualS: number, now: number): void {
    const snapshot = this.latestSnapshot
    const centre = this.world.road.sample(visualS)
    this.worldGroup.position.set(-centre.x, -centre.y, -centre.z)
    const transition = Math.min(1, dt / 2.5)
    this.dayBlend += ((this.timeOfDay === "day" ? 1 : 0) - this.dayBlend) * transition
    this.goldenBlend += ((this.timeOfDay === "golden" ? 1 : 0) - this.goldenBlend) * transition
    this.nightBlend += ((this.timeOfDay === "night" ? 1 : 0) - this.nightBlend) * transition
    updateSwayTime(now)
    const fog = this.scene.fog as THREE.FogExp2
    const { dayFog, goldenFog, nightFog } = this
    const fogTotal = Math.max(0.001, this.dayBlend + this.goldenBlend + this.nightBlend)
    fog.color.setRGB(
      (dayFog.r * this.dayBlend + goldenFog.r * this.goldenBlend + nightFog.r * this.nightBlend) / fogTotal,
      (dayFog.g * this.dayBlend + goldenFog.g * this.goldenBlend + nightFog.g * this.nightBlend) / fogTotal,
      (dayFog.b * this.dayBlend + goldenFog.b * this.goldenBlend + nightFog.b * this.nightBlend) / fogTotal
    )
    this.monsoon?.(snapshot, this.wetness, this.dayBlend + .56 * this.goldenBlend, this.cameraController.mode === "chase", this.quality.settings.trafficCount)
    const wetTarget = this.input.rainOn ? 1 : 0
    this.wetness += (wetTarget - this.wetness) * Math.min(1, dt / 1.25)
    fog.density = ((0.001 * this.dayBlend + 0.0014 * this.goldenBlend + 0.008 * this.nightBlend) / fogTotal) * (1 + this.wetness * 1.6)
    this.scene.environmentIntensity = (1.0 * this.dayBlend + 0.45 * this.goldenBlend + 0.08 * this.nightBlend) / fogTotal
    const tunnel = insideTunnel(visualS)
    const underFlyover = tunnel ? 1 : this.environmentFeatures.flyoverAmount(visualS, snapshot.x)
    const wasDim = this.flyoverDim
    this.flyoverDim += ((underFlyover > 0.05 ? 1 : 0) - this.flyoverDim) * Math.min(1, dt / (underFlyover > 0.05 ? 0.18 : 1.2))
    if (wasDim > 0.55 && underFlyover <= 0.05 && this.quality.settings.bloom) this.bloomPulse = 0.12
    this.bloomPulse = Math.max(0, this.bloomPulse - (dt / 1.2) * 0.12)
    const exposureTarget = ((1.12 * this.dayBlend + 1.25 * this.goldenBlend + 1.55 * this.nightBlend) / fogTotal) * (1 - (tunnel ? .62 : .12) * this.flyoverDim)
    this.renderer.toneMappingExposure += (exposureTarget - this.renderer.toneMappingExposure) * Math.min(1, dt * 1.5)
    this.roadChunks.setWetness(this.wetness)
    this.roadChunks.update(this.world.vehicle.s)
    this.trafficRenderer.updateShoulder(this.world.traffic.shoulder, this.world.vehicle.s)
    this.roadDust.update(this.world.road, visualS, snapshot.time,
      this.quality.tier === "low" ? 0 : (1 - this.wetness) * (this.dayBlend + this.goldenBlend),
      snapshot.trafficSame, this.quality.settings.trafficCount)
    this.props.update(this.world.vehicle.s, dt, 1 - this.dayBlend * 0.88)
    this.signs.update(this.world.vehicle.s, this.headlightsOn)
    this.environmentFeatures.update(this.world.vehicle.s, dt)
    this.ambientLife.update(dt, this.world.vehicle.s, this.dayBlend, this.goldenBlend, this.nightBlend)
    this.trafficRenderer.update(snapshot.trafficSame, snapshot.trafficOncoming, this.quality.settings.trafficCount, dt, this.nightBlend > 0.35 || this.goldenBlend > 0.55 || this.wetness > 0.3, now, this.world.vehicle.s)
    this.cameraController.update(dt, snapshot, visualS)
    if (preset === "cab-closeup") this.cameraController.camera.rotation.x -= 0.52
    updateVehicleWheels(this.playerTruck, snapshot.speed, dt, snapshot.steering)
    setVehicleLamps(this.playerTruck, {
      night: this.nightBlend > 0.35 || this.goldenBlend > 0.55,
      braking: snapshot.brake > 0.15,
      indicator: this.indicator === "hazard" ? 1 : this.indicator === "left" ? -1 : this.indicator === "right" ? 1 : 0,
      blinkOn: this.indicatorLampOn,
      headlights: this.headlightsOn,
    })
    if (this.indicator === "hazard") {
      setVehicleLamps(this.playerTruck, {
        night: this.nightBlend > 0.35 || this.goldenBlend > 0.55,
        braking: snapshot.brake > 0.15,
        indicator: 1,
        blinkOn: this.indicatorLampOn,
        headlights: this.headlightsOn,
      })
    }
    this.lighting.setHeadlights(this.headlightsOn)
    this.lighting.setHighBeam(this.highBeam)
    const darkEnoughForHeadlightShadows = this.nightBlend + this.goldenBlend * 0.55 > 0.25
    this.lighting.configureHeadlightShadows(this.quality.settings.headlightShadows && this.headlightsOn && darkEnoughForHeadlightShadows)
    this.lighting.update(dt, this.dayBlend, this.goldenBlend, this.nightBlend, this.wetness, snapshot.acceleration, now, snapshot.speed)
    this.lighting.updateSunShadowTarget(this.rig.position)
    this.sky.update(this.nightBlend, this.goldenBlend, this.dayBlend, fog.color, this.wetness, this.lighting.sunDirection, snapshot.time)
    for (let i = 0; i < 4; i += 1) {
      const source = this.props.lampPositions[i + 4]
      const target = this.pointLightPositions[i]
      if (source) {
        target.x = source.x + this.worldGroup.position.x
        target.y = source.y + this.worldGroup.position.y
        target.z = source.z + this.worldGroup.position.z
        target.intensity = 900
      }
    }
    this.lighting.assignPointLights(this.pointLightPositions)
    this.updateParticles(dt, snapshot)

    const radioState = this.radio.store.getSnapshot()
    const track = this.radio.currentTrack()
    this.cab.setSunGlare(this.dayBlend)
    this.cab.setDashGlow(this.nightBlend, this.goldenBlend, this.engineRunning)
    this.cab.update(
      dt,
      snapshot,
      {
        title: track.title,
        artist: track.artists,
        film: track.film,
        playing: radioState.status === "playing",
        muted: radioState.muted,
        status: radioState.status,
      },
      this.highBeam,
      this.headlightsOn,
      this.engineRunning,
      this.cameraController.reducedMotion,
      this.indicatorLampOn ? this.indicator : "off",
      this.input.cruiseTarget * 3.6
    )
    if (this.cameraController.mode !== "chase") this.windshieldRain.update(dt, this.world.rain)
    if (this.quality.tier === "low" || this.native) {
      this.windshieldRain.pass.enabled = false
      this.windshieldRain.overlay.visible = !this.native && this.world.rain.activeCount() > 0
    } else {
      this.windshieldRain.overlay.visible = false
    }
    this.native?.update(this.dayBlend, this.goldenBlend, this.wetness, snapshot.time, this.worldGroup.position,
      this.blurAllowed && !this.cameraController.reducedMotion ? snapshot.speedKmh : 0, this.cameraController.mode === "driver", this.world.rain.activeCount() > 0)
    if (this.cameraController.mode === "chase") this.windshieldRain.pass.enabled = this.windshieldRain.overlay.visible = false
    else this.mirrors.update(now)
    this.updateIndicators(snapshot)

    if (this.engineRunning) {
      this.audio.update(snapshot.rpm, snapshot.throttle, this.engineRunning && !this.paused, snapshot.speed, Math.abs(snapshot.x) > 5.3, snapshot.bumpVertical)
      if (snapshot.gearLabel !== this.lastGearLabel && snapshot.gearLabel === "N") this.audio.sfx?.shiftThunk()
      this.audio.sfx?.setHorn(this.input.horn)
      if (!this.paused && !this.mutedAll) {
        this.world.traffic.trafficHorns(snapshot.time, visualS, this.quality.settings.trafficCount, (v, double, duration) => {
          const id = v.kind === "bus" ? "bus" : v.kind === "auto" || v.kind === "bike" ? "bulb" : v.kind === "slowTruck" ? "deep" : "air"
          const distance = Math.hypot(v.s - visualS, v.x - snapshot.x)
          const pan = THREE.MathUtils.clamp((v.x - snapshot.x) / Math.max(6, distance), -1, 1)
          const closing = snapshot.speed + (v.oncoming ? v.speed : -v.speed)
          const play = (delay: number) => this.audio.sfx?.horns.play(id, { distance, pan, closing, duration, delay })
          play(0)
          if (double) play(id === "deep" ? 0.8 : duration + 0.22)
        })
      }
      this.audio.sfx?.updateRain(snapshot.rainIntensity, snapshot.speed, snapshot.wipers.phase)
      this.audio.sfx?.updateScrape(snapshot.scraping)
      if (snapshot.wiperThump) this.audio.sfx?.wiperThump(snapshot.rainIntensity > 0.2)
      this.trackBrakeEvents(snapshot)
      this.lastGearLabel = snapshot.gearLabel
    }

    if (this.composer) {
      this.bloomPass.strength = 0.045 * this.dayBlend + (0.14 + this.nightBlend * 0.19) * (this.goldenBlend + this.nightBlend) + this.bloomPulse
      this.bloomPass.threshold = 1.65 - this.nightBlend * 0.45
      const speedT = Math.max(0, Math.min(1, snapshot.speed / 27.8))
      this.motionBlurPass.enabled = this.blurAllowed && snapshot.speedKmh > 70 && !this.cameraController.reducedMotion
      this.motionBlurPass.uniforms.strength.value = Math.min(0.006, ((snapshot.speedKmh - 70) / 40) * 0.006)
      this.motionBlurPass.uniforms.cabMask.value = this.cameraController.mode === "driver" ? 1 : 0
      this.finishPass.uniforms.vignette.value = 0.12 + 0.05 * speedT
      this.finishPass.uniforms.grain.value = this.cameraController.reducedMotion ? 0 : 0.006
      this.finishPass.uniforms.wet.value = this.wetness
      this.finishPass.uniforms.seed.value = now * 61.7
      this.composer.render()
    } else this.native?.render()
    this.updateStore(dt, snapshot, radioState)
  }

  private emitParticles(accumulator: "tyreDustAccumulator" | "brakeDustAccumulator" | "exhaustAccumulator" | "sprayAccumulator", rate: number, dt: number, emit: () => void): void {
    this[accumulator] += rate * dt
    while (this[accumulator] >= 1) {
      this[accumulator] -= 1
      emit()
    }
  }

  private updateParticles(dt: number, snapshot: WorldSnapshot): void {
    if (this.quality.settings.particleCap > 0 && snapshot.speed > 0.8) {
      const speed = snapshot.speed
      const shoulder = Math.abs(snapshot.x) > 7.1 || snapshot.scraping
      if (shoulder && this.wetness < .3) {
        this.emitParticles("tyreDustAccumulator", 13 + speed * 1.3, dt, () => {
          const side = sceneryRandom() < 0.5 ? -1 : 1
          this.particles.emit(
            side * 1.05 + (sceneryRandom() - 0.5) * 0.25,
            0.2,
            2.75 + sceneryRandom() * 1.25,
            (sceneryRandom() - 0.5) * 1.5,
            0.7 + sceneryRandom() * 1.2,
            speed * (0.72 + sceneryRandom() * 0.22),
            1.4,
            7 + sceneryRandom() * 5,
            18,
            0.4,
            0.32,
            0.21,
            0.42
          )
        })
      }
      if (this.wetness < .3 && snapshot.brake > 0.6 && snapshot.speedKmh > 30) {
        this.emitParticles("brakeDustAccumulator", shoulder ? 28 : 10, dt, () => {
          const side = sceneryRandom() < 0.5 ? -1 : 1
          this.particles.emit(side * 1.05, 0.2, -4.45 + sceneryRandom() * 0.5, (sceneryRandom() - 0.5) * 0.8, 0.45 + sceneryRandom() * 0.5, speed * 0.82, 0.7, 5 + sceneryRandom() * 5, 14, 0.72, 0.7, 0.66, 0.2)
        })
      }
      if (snapshot.throttle > 0.6 && snapshot.acceleration > 0) {
        this.emitParticles("exhaustAccumulator", 15 + snapshot.throttle * 16, dt, () => {
          this.particles.emit(-1.18 + (sceneryRandom() - 0.5) * 0.12, 4.1, -3.55, (sceneryRandom() - 0.5) * 0.35, 1.7 + sceneryRandom(), speed * 0.82, 1.4, 5 + sceneryRandom() * 4, 24, 0.12, 0.13, 0.14, 0.22)
        })
      }
      if (this.wetness > 0.3) {
        this.emitParticles("sprayAccumulator", this.wetness * (12 + speed * 1.2), dt, () => {
          const side = sceneryRandom() < 0.5 ? -1 : 1
          this.particles.emit(side * 1.05, 0.14, 2.7 + sceneryRandom() * 1.2, (sceneryRandom() - 0.5) * 1.1, 0.5 + sceneryRandom() * 0.7, speed * 0.92, 0.85, 6 + sceneryRandom() * 6, 20, 0.76, 0.82, 0.88, 0.16)
        })
      }
    }
    const brightness = 0.28 + this.dayBlend * 0.72 + this.goldenBlend * 0.22
    this.particles.update(dt, brightness, brightness, brightness)
  }

  private updateIndicators(snapshot: WorldSnapshot): void {
    const selfCancel = indicatorSelfCancel(this.indicator, this.indicatorSteeringArmed, snapshot.steering)
    this.indicator = selfCancel.state
    this.indicatorSteeringArmed = selfCancel.armed
    const lampOn = this.indicator !== "off" && indicatorBlinkOn(snapshot.time)
    if (lampOn !== this.indicatorLampOn) {
      this.indicatorLampOn = lampOn
      if (this.engineRunning && !this.paused) this.audio.sfx?.indicatorTick(lampOn)
    }
  }

  private trackBrakeEvents(snapshot: WorldSnapshot): void {
    this.brakeHistory.push({ time: snapshot.time, brake: snapshot.brake, speedKmh: snapshot.speedKmh })
    if (this.brakeHistory.length > 180) this.brakeHistory.splice(0, this.brakeHistory.length - 300)
    if (this.brakeHistory.length >= 2) {
      const latest = this.brakeHistory[this.brakeHistory.length - 1]
      const previous = this.brakeHistory[this.brakeHistory.length - 2]
      if (previous.brake >= 0.15 && latest.brake < 0.15) {
        let held = 0
        for (let i = this.brakeHistory.length - 2; i > 0; i -= 1) {
          const sample = this.brakeHistory[i]
          if (sample.brake < 0.5) break
          held += sample.time - this.brakeHistory[i - 1].time
          if (held >= 0.6) {
            this.audio.sfx?.airBrake()
            break
          }
        }
      }
    }
  }

  private probeSample(includeMirror: boolean): { calls: number; triangles: number } {
    this.renderer.info.reset()
    if (includeMirror && this.cab.group.visible) this.mirrors.renderProbe()
    if (this.composer) this.composer.render()
    else this.native?.render()
    return {
      calls: this.native?.renderer.info.render.drawCalls ?? this.renderer.info.render.calls,
      triangles: this.renderer.info.render.triangles,
    }
  }

  private measureRenderBreakdown(): Record<string, { calls: number; triangles: number }> {
    const subtract = (before: { calls: number; triangles: number }, after: { calls: number; triangles: number }) => ({
      calls: before.calls - after.calls,
      triangles: before.triangles - after.triangles,
    })
    const hiddenRestores: Array<() => void> = []
    const hide = (object: THREE.Object3D): void => {
      const visible = object.visible
      object.visible = false
      hiddenRestores.push(() => {
        object.visible = visible
      })
    }
    const mirrorMode = this.mirrors.mode
    const gtaoEnabled = this.gtaoPass?.enabled
    const shadowMap = this.quality.settings.shadowMap
    const headlightShadows = this.quality.settings.headlightShadows
    try {
      const total = this.probeSample(true)
      this.mirrors.setMode("off")
      const withoutMirrors = this.probeSample(false)

      if (this.gtaoPass) this.gtaoPass.enabled = false
      const withoutGtao = this.probeSample(false)

      this.lighting.configureSunShadows(0)
      this.lighting.configureHeadlightShadows(false)
      const withoutShadows = this.probeSample(false)

      const glbMeshes: THREE.Object3D[] = []
      this.props.group.traverse((object) => {
        if (object.userData.h90GlbProp) glbMeshes.push(object)
      })
      for (const object of glbMeshes) hide(object)
      const withoutGlb = this.probeSample(false)

      hide(this.props.group)
      const withoutProceduralProps = this.probeSample(false)

      hide(this.roadChunks.group)
      const withoutRoad = this.probeSample(false)

      hide(this.trafficRenderer.group)
      const withoutTraffic = this.probeSample(false)

      hide(this.signs.group)
      hide(this.environmentFeatures.group)
      hide(this.ambientLife.group)
      const withoutFeatures = this.probeSample(false)

      hide(this.cab.group)
      const withoutCab = this.probeSample(false)

      return {
        total,
        mirrorPass: subtract(total, withoutMirrors),
        gtaoPass: subtract(withoutMirrors, withoutGtao),
        shadowPasses: subtract(withoutGtao, withoutShadows),
        glbPropsMain: subtract(withoutShadows, withoutGlb),
        proceduralPropsMain: subtract(withoutGlb, withoutProceduralProps),
        roadTerrainMain: subtract(withoutProceduralProps, withoutRoad),
        trafficMain: subtract(withoutRoad, withoutTraffic),
        signsFeaturesAmbientMain: subtract(withoutTraffic, withoutFeatures),
        cabMain: subtract(withoutFeatures, withoutCab),
        skyAndPost: withoutCab,
      }
    } finally {
      for (const restore of hiddenRestores.reverse()) restore()
      this.lighting.configureSunShadows(shadowMap)
      this.lighting.configureHeadlightShadows(headlightShadows)
      if (this.gtaoPass) this.gtaoPass.enabled = gtaoEnabled
      this.mirrors.setMode(mirrorMode)
      this.renderer.info.reset()
    }
  }

  private updateStore(dt: number, snapshot: WorldSnapshot, radioState: RadioState): void {
    this.storeTimer += dt
    if (this.storeTimer < 0.1) return
    this.storeTimer = 0
    const hudVisible = performance.now() / 1000 - this.lastInputAt < 5
    this.store.set({
      speedKmh: snapshot.speedKmh,
      rpm: snapshot.rpm,
      gearLabel: snapshot.gearLabel,
      tripKm: snapshot.tripKm,
      quality: this.quality.tier,
      rainOn: this.input.rainOn,
      wipersOn: this.input.wipersOn,
      headlightsOn: this.headlightsOn,
      highBeam: this.highBeam,
      night: this.timeOfDay === "night",
      timeOfDay: this.timeOfDay,
      cameraMode: this.cameraController.mode,
      laneAssist: this.input.laneAssist,
      indicator: this.indicator,
      cruiseTargetKmh: this.input.cruiseTarget * 3.6,
      manualGearbox: this.input.manual,
      mirrorsMode: this.mirrors.mode,
      hornType: this.audio.sfx?.hornType ?? "windtone",
      mutedAll: this.mutedAll,
      radioMuted: radioState.muted,
      hudVisible,
      paused: this.paused,
    })
  }

  private installDebugObject(): void {
    if (!__H90_E2E__) return
    // eslint-disable-next-line @typescript-eslint/no-this-alias
    const engine = this
    window.__H90__ = {
      get routeId() { return route.id },
      get routeProgress() { return THREE.MathUtils.clamp(engine.world.vehicle.s / lengthMetres(route),0,1) },
      get remainingKm() { return remaining(route, engine.world.vehicle.s) },
      get arrived() { return engine.trip.arrived },
      get elapsedTripSeconds() { return engine.trip.seconds },
      step(frames = 1) {
        engine.manual = true
        for (let i = 0; i < frames; i++) engine.advance(1 / 60)
      },
      get metrics() {
        const { render, memory } = engine.renderer.info
        return { calls: "drawCalls" in render ? render.drawCalls : render.calls, triangles: render.triangles, textures: memory.textures, ms: (engine.frameTimes.at(-1) ?? 0) * 1000 }
      },
      get speed() {
        return engine.world.vehicle.v
      },
      get speedKmh() {
        return engine.world.vehicle.v * 3.6
      },
      get rpm() {
        return engine.world.drivetrain.rpm
      },
      get gear() {
        return engine.world.drivetrain.gear + 1
      },
      get gearLabel() {
        return engine.world.drivetrain.gearLabel
      },
      get distance() {
        return engine.world.vehicle.s
      },
      get lateralOffset() {
        return engine.world.vehicle.x
      },
      get headingOffset() {
        const sample = engine.world.road.sample(engine.world.vehicle.s)
        const baseYaw = Math.atan2(-sample.tangentX, -sample.tangentZ)
        return engine.cameraController.rigYaw() - baseYaw
      },
      get laneAssist() {
        return engine.input.laneAssist
      },
      get timeOfDay() {
        return engine.timeOfDay
      },
      get indicator() {
        return engine.indicator
      },
      get indicatorLamp() {
        return engine.indicatorLampOn
      },
      get cruiseTarget() {
        return engine.input.cruiseTarget
      },
      get rainDropCount() {
        return engine.world.rain.activeCount()
      },
      get wiperAngle() {
        return engine.world.wipers.angle
      },
      get steeringVisual() {
        return engine.world.vehicle.sw * 450
      },
      get wetness() {
        return engine.wetness
      },
      get highBeam() {
        return engine.highBeam
      },
      get headlightsOn() {
        return engine.headlightsOn
      },
      get nightBlend() {
        return engine.nightBlend
      },
      get fogDensity() {
        return (engine.scene.fog as THREE.FogExp2).density
      },
      get cameraShakeAmplitude() {
        return engine.cameraController.reducedMotion ? 0 : engine.cameraController.shakeAmplitude
      },
      get mirrorMode() {
        return engine.mirrors.mode
      },
      get hornIds() {
        return DIRECT_HORNS
      },
      get hornSources() {
        return engine.audio.sfx?.horns.playerSources ?? 0
      },
      get hornType() {
        return engine.audio.sfx?.hornType ?? "windtone"
      },
      get hornChanges() {
        return engine.audio.sfx?.hornChanges ?? 0
      },
      get mirrorFrames() {
        return { left: engine.mirrors.leftFrames, right: engine.mirrors.rightFrames }
      },
      get rendererInfo() {
        return {
          render: { calls: engine.renderer.info.render.calls, triangles: engine.renderer.info.render.triangles },
          memory: { geometries: engine.renderer.info.memory.geometries, textures: engine.renderer.info.memory.textures },
        }
      },
      renderBreakdown() {
        return engine.measureRenderBreakdown()
      },
      glbStats() {
        const rows: Record<string, { calls: number; triangles: number; instances: number }> = {}
        engine.props.group.traverse((object) => {
          if (!(object instanceof THREE.InstancedMesh) || !object.userData.h90GlbProp) return
          const id = String(object.userData.propId ?? "unknown")
          const row = rows[id] ?? { calls: 0, triangles: 0, instances: 0 }
          const geometryTriangles = Math.floor((object.geometry.index ? object.geometry.index.count : object.geometry.attributes.position?.count ?? 0) / 3)
          row.calls += object.count > 0 && object.visible ? 1 : 0
          row.instances += object.count
          row.triangles += geometryTriangles * object.count
          rows[id] = row
        })
        return rows
      },
      get audioState() {
        return engine.audio.context?.state ?? "missing"
      },
      get audioCounters() {
        return {
          airBrake: engine.audio.sfx?.airBrakeCount ?? 0,
          hornGain: engine.audio.sfx?.hornGainValue ?? 0,
          wiperThump: engine.audio.sfx?.wiperThumpCount ?? 0,
          starter: engine.audio.sfx?.starterCount ?? 0,
        }
      },
      get radioState() {
        return engine.radio.store.getSnapshot()
      },
      get radioVideoId() {
        return engine.radio.currentVideoId()
      },
      get qualityTier() {
        return engine.quality.tier
      },
      get propsLoaded() {
        return engine.propsLoaded
      },
      get propsFailed() {
        return engine.propsFailed
      },
      get pixelRatio() {
        return engine.currentPixelRatio
      },
      get postPasses() {
        return engine.postPassNames()
      },
      get cameraFov() {
        return engine.cameraController.camera.fov
      },
      get particleCount() {
        return engine.particles.activeCount
      },
      get vehicleS() {
        return engine.world.vehicle.s
      },
      treeStats() {
        return engine.props.trees.meshes.map(mesh => mesh.count)
      },
      scatterStats() {
        return engine.props.scatterStats()
      },
      vehicleStats() {
        const measure = (group: THREE.Group) => {
          let drawCalls = 0
          let triangles = 0
          group.traverse((object) => {
            if (!(object instanceof THREE.Mesh)) return
            drawCalls += 1
            const geometry = object.geometry as THREE.BufferGeometry
            triangles += Math.floor((geometry.index ? geometry.index.count : geometry.attributes.position?.count ?? 0) / 3)
          })
          return { drawCalls, triangles }
        }
        return {
          truck: measure(engine.playerTruck),
          slowTruck: measure(engine.trafficRenderer.sameObjects[0]),
          car: measure(engine.trafficRenderer.sameObjects[2]),
          bus: measure(engine.trafficRenderer.oncomingObjects[0]),
        }
      },
      get photoMode() {
        return engine.photoMode
      },
      teleportLateral(x: number) {
        engine.world.vehicle.x = x
      },
      get paused() {
        return engine.paused
      },
      setThrottle(active: boolean) {
        engine.input.throttle = active
      },
      setSteer(value: number) {
        engine.input.steerLeft = value < 0
        engine.input.steerRight = value > 0
      },
      setBrake(active: boolean) {
        engine.input.brake = active
      },
      advance(metres: number) {
        const start = engine.world.vehicle.s
        engine.input.throttle = true
        let steps = 0
        while (!engine.trip.arrived && engine.world.vehicle.s - start < metres && steps < 60000) {
          engine.latestSnapshot = engine.world.step(FIXED_STEP, engine.input)
          steps += 1
          if (engine.engineRunning && engine.trip.advance(engine.world.vehicle.s,FIXED_STEP)) {
            engine.setPaused(true)
            break
          }
        }
        engine.input.throttle = false
        engine.previousS = engine.world.vehicle.s
        engine.currentS = engine.world.vehicle.s
        return { distance: engine.world.vehicle.s, steps }
      },
      teleportToKm(km: number) {
        engine.world.vehicle.s = km * 1000
        engine.previousS = engine.world.vehicle.s
        engine.currentS = engine.world.vehicle.s
      },
      frameStats() {
        const sorted = [...engine.frameTimes].sort((a, b) => a - b)
        const total = sorted.reduce((sum, value) => sum + value, 0)
        return {
          average: total / Math.max(1, sorted.length),
          p95: sorted[Math.floor(sorted.length * 0.95)] ?? 0,
          count: sorted.length,
        }
      },
      resetFrameStats() {
        engine.frameTimes = []
      },
      setDebugFeature(name: "gtao" | "motionBlur" | "shadows" | "particles", enabled: boolean) {
        if (name === "gtao" && engine.gtaoPass) engine.gtaoPass.enabled = enabled && engine.quality.settings.gtao
        else if (name === "motionBlur") engine.blurAllowed = enabled && engine.quality.settings.motionBlur
        else if (name === "shadows") {
          engine.lighting.configureSunShadows(enabled ? engine.quality.settings.shadowMap : 0)
          engine.lighting.configureHeadlightShadows(enabled && engine.quality.settings.headlightShadows)
        } else if (name === "particles") {
          engine.particles.setCap(enabled ? engine.quality.settings.particleCap : 0)
        }
      },
    }
  }
}

export function createTruckEngine(canvas: HTMLCanvasElement, radio: RadioController, native: NativeView | undefined, effects: Effects | undefined): { engine: TruckEngine | null; support: RendererSupport } {
  if (native) return { engine: new TruckEngine(canvas, radio, "WebGPU", native), support: { webgpu:true, webgl2:false, rendererString:"WebGPU" } }
  const support = checkRendererSupport(canvas)
  if (!support.webgl2) return { engine: null, support }
  return { engine: new TruckEngine(canvas, radio, support.rendererString, undefined, effects), support }
}
