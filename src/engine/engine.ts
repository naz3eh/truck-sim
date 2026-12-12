import * as THREE from "three"
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js"
import { RenderPass } from "three/addons/postprocessing/RenderPass.js"
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js"
import { OutputPass } from "three/addons/postprocessing/OutputPass.js"
import { AudioEngine } from "@/audio/audioEngine"
import type { QualityTier } from "@/config"
import { currentTrackIndex, type RadioState } from "@/radio/radioMachine"
import type { RadioController } from "@/radio/radio"
import { TRACKS } from "@/radio/tracks"
import { neutralInput, KEY_MAP, type InputState } from "@/sim/input"
import { World, type WorldSnapshot } from "@/sim/world"
import { CabInterior } from "./cab"
import { CameraController } from "./camera"
import { checkRendererSupport, type RendererSupport } from "./fallback"
import { LightingRig } from "./lighting"
import { MirrorSystem } from "./mirrors"
import { RoadsideProps } from "./props"
import { QualityManager } from "./quality"
import { RoadChunks } from "./roadChunks"
import { createEnvironment, createScene } from "./scene"
import { SignPool } from "./signs"
import { SkyDome } from "./sky"
import { ExternalStore } from "./store"
import { TrafficRenderer } from "./trafficRenderer"
import { buildTruck } from "./truckModel"
import { WindshieldRain } from "./windshield"

declare global {
  interface Window {
    __H90__?: unknown
  }
}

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
  cameraMode: "driver" | "chase"
  laneAssist: boolean
  manualGearbox: boolean
  mirrorsMode: "off" | "low" | "high"
  hornType: string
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
    cameraMode: "driver",
    laneAssist: true,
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
  private readonly renderer: THREE.WebGLRenderer
  private readonly scene: THREE.Scene
  private readonly composer: EffectComposer
  private readonly bloomPass: UnrealBloomPass
  private readonly worldGroup = new THREE.Group()
  private readonly rig = new THREE.Group()
  private readonly roadChunks: RoadChunks
  private readonly props: RoadsideProps
  private readonly signs: SignPool
  private readonly sky = new SkyDome()
  private readonly cab = new CabInterior()
  private readonly playerTruck = buildTruck("player")
  private readonly cameraController: CameraController
  private readonly lighting: LightingRig
  private readonly trafficRenderer: TrafficRenderer
  private readonly windshieldRain = new WindshieldRain()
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
  private wetness = 0
  private nightTarget = 0
  private nightBlend = 0
  private disposed = false
  private engineRunning = false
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

  constructor(canvas: HTMLCanvasElement, radio: RadioController, rendererString: string) {
    this.canvas = canvas
    this.radio = radio
    this.latestSnapshot = this.world.snapshot(this.input)
    const captureParams = new URLSearchParams(window.location.search)
    const captureMode = captureParams.get("capture") === "1"
    const captureStart = captureMode ? Number(captureParams.get("captureStart") ?? "0") : 0
    const captureSpeed = captureMode ? Number(captureParams.get("captureSpeed") ?? "0") : 0
    if (captureMode) {
      this.nightTarget = 1
      this.nightBlend = 1
    }
    if ((Number.isFinite(captureStart) && captureStart > 0) || (Number.isFinite(captureSpeed) && captureSpeed > 0)) {
      if (Number.isFinite(captureStart) && captureStart > 0) {
        this.world.vehicle.s = captureStart
        for (const vehicle of [...this.world.traffic.sameDirection, ...this.world.traffic.oncoming]) vehicle.s += captureStart
        this.previousS = captureStart
        this.currentS = captureStart
      }
      if (Number.isFinite(captureSpeed) && captureSpeed > 0) this.world.vehicle.v = captureSpeed
      this.latestSnapshot = this.world.snapshot(this.input)
    }
    this.quality = new QualityManager(rendererString, window.location.href)
    this.quality.onTierChange = () => this.applyQuality()
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" })
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 0.82
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    this.scene = createScene()
    this.scene.environment = createEnvironment(this.renderer)
    this.scene.environmentIntensity = 0.35

    this.cameraController = new CameraController(this.rig, this.world.road, window.innerWidth / Math.max(1, window.innerHeight))
    this.cameraController.setReducedMotion(window.matchMedia("(prefers-reduced-motion: reduce)").matches)
    this.roadChunks = new RoadChunks(this.world.road)
    this.props = new RoadsideProps(this.world.road)
    this.signs = new SignPool(this.world.road)
    this.trafficRenderer = new TrafficRenderer(this.world.road, this.world.traffic.sameDirection.length, this.world.traffic.oncoming.length)
    this.worldGroup.add(this.roadChunks.group, this.props.group, this.signs.group, this.trafficRenderer.group)
    this.scene.add(this.worldGroup)
    this.scene.add(this.sky.group)
    this.playerTruck.visible = false
    this.rig.add(this.playerTruck)
    this.rig.add(this.cab.group)
    this.scene.add(this.rig)
    this.lighting = new LightingRig(this.worldGroup, this.rig)
    this.mirrors = new MirrorSystem(this.renderer, this.scene, this.rig, this.cab.mirrorLeft, this.cab.mirrorRight)
    this.cameraController.camera.add(this.windshieldRain.overlay)

    const renderPass = new RenderPass(this.scene, this.cameraController.camera)
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(window.innerWidth / 2, window.innerHeight / 2), 0.55, 0.6, 0.85)
    const outputPass = new OutputPass()
    this.composer = new EffectComposer(this.renderer)
    this.composer.addPass(renderPass)
    this.composer.addPass(this.windshieldRain.pass)
    this.composer.addPass(this.bloomPass)
    this.composer.addPass(outputPass)

    this.applyQuality()
    this.resize()
    this.attachListeners()
    this.installDebugObject()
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

  cycleHorn(): void {
    const hornType = this.audio.sfx?.cycleHorn() ?? "windtone"
    this.store.set({ hornType })
    this.inputActivity()
  }

  cycleMirrors(): void {
    this.mirrorMode = this.mirrorMode === "off" ? "low" : this.mirrorMode === "low" ? "high" : "off"
    this.mirrors.setMode(this.mirrorMode)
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
    if (!this.engineRunning || this.paused === paused) return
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
    this.renderer.dispose()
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
    this.composer.setSize(width, height)
  }

  private readonly onVisibilityChange = (): void => {
    if (document.hidden) this.setPaused(true, true)
    else if (this.autoPaused) this.setPaused(false)
  }

  private inputActivity(): void {
    this.lastInputAt = performance.now() / 1000
  }

  private readonly onKeyDown = (event: KeyboardEvent): void => {
    if (event.repeat && !["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "KeyS", "Space", "KeyH"].includes(event.code)) return
    this.inputActivity()
    if (!this.engineRunning) return
    if (this.paused) {
      this.setPaused(false)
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
      case "KeyA":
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
        this.nightTarget = this.nightTarget > 0.5 ? 0 : 1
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
        this.cycleMirrors()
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
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(event.code)) event.preventDefault()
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

  private applyQuality(): void {
    const settings = this.quality.settings
    const pixelRatio = Math.min(window.devicePixelRatio || 1, settings.pixelRatio)
    this.renderer.setPixelRatio(pixelRatio)
    this.bloomPass.enabled = settings.bloom
    this.windshieldRain.pass.enabled = this.quality.tier !== "low" && this.world.rain.activeCount() > 0
    this.windshieldRain.overlay.visible = this.quality.tier === "low" && this.world.rain.activeCount() > 0
    if (this.quality.tier === "low") this.mirrors.setMode("off")
    else this.mirrors.setMode(this.mirrorMode)
    this.resize()
  }

  private readonly frame = (): void => {
    if (this.disposed) return
    requestAnimationFrame(this.frame)
    const now = performance.now()
    const rawDt = (now - this.lastFrameTime) / 1000
    this.lastFrameTime = now
    const dt = Math.min(0.05, Math.max(0, rawDt))
    this.frameTimes.push(rawDt)
    if (this.frameTimes.length > 1200) this.frameTimes.splice(0, this.frameTimes.length - 1200)

    if (!this.paused) {
      this.accumulator += dt
      let iterations = 0
      while (this.accumulator >= FIXED_STEP && iterations < 10) {
        this.previousS = this.world.vehicle.s
        this.latestSnapshot = this.world.step(FIXED_STEP, this.input)
        this.currentS = this.world.vehicle.s
        this.input.shiftUp = false
        this.input.shiftDown = false
        this.accumulator -= FIXED_STEP
        iterations += 1
      }
      if (iterations === 10) this.accumulator = 0
    }
    const alpha = Math.max(0, Math.min(1, this.accumulator / FIXED_STEP))
    const visualS = this.previousS + (this.currentS - this.previousS) * alpha
    this.renderFrame(dt, visualS, now / 1000)
    this.quality.frame(dt, document.hidden, this.paused)
  }

  private renderFrame(dt: number, visualS: number, now: number): void {
    const snapshot = this.latestSnapshot
    const centre = this.world.road.sample(visualS)
    this.worldGroup.position.set(-centre.x, -centre.y, -centre.z)
    this.nightBlend += (this.nightTarget - this.nightBlend) * Math.min(1, dt / 2.2)
    this.sky.update(this.nightBlend)
    const fog = this.scene.fog as THREE.FogExp2
    const duskFog = new THREE.Color(0x101936)
    const nightFog = new THREE.Color(0x020610)
    fog.color.copy(duskFog).lerp(nightFog, this.nightBlend)
    const wetTarget = this.input.rainOn ? 1 : 0
    this.wetness += (wetTarget - this.wetness) * Math.min(1, dt / 3)
    fog.density = (0.0095 + this.nightBlend * 0.0035) * (1 + this.wetness * 0.2)
    this.roadChunks.setWetness(this.wetness)
    this.roadChunks.update(this.world.vehicle.s)
    this.props.update(this.world.vehicle.s)
    this.signs.update(this.world.vehicle.s, this.headlightsOn)
    this.trafficRenderer.update(snapshot.trafficSame, snapshot.trafficOncoming, this.quality.settings.trafficCount)
    this.cameraController.update(dt, snapshot, visualS)
    this.lighting.setHeadlights(this.headlightsOn)
    this.lighting.setHighBeam(this.highBeam)
    this.lighting.update(dt, this.nightBlend, this.wetness, snapshot.acceleration)
    for (let i = 0; i < 4; i += 1) {
      const source = this.props.lampPositions[i + 4]
      const target = this.pointLightPositions[i]
      if (source) {
        target.x = source.x
        target.y = source.y
        target.z = source.z
        target.intensity = 900
      }
    }
    this.lighting.assignPointLights(this.pointLightPositions)

    const radioState = this.radio.store.getSnapshot()
    const track = TRACKS[currentTrackIndex(radioState)]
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
      this.cameraController.reducedMotion
    )
    this.windshieldRain.update(dt, this.world.rain)
    if (this.quality.tier === "low") {
      this.windshieldRain.pass.enabled = false
      this.windshieldRain.overlay.visible = this.world.rain.activeCount() > 0
    } else {
      this.windshieldRain.overlay.visible = false
    }
    this.mirrors.update(now)

    if (this.engineRunning) {
      this.audio.update(snapshot.rpm, snapshot.throttle, this.engineRunning && !this.paused)
      this.audio.sfx?.setHorn(this.input.horn)
      this.audio.sfx?.updateRain(snapshot.rainIntensity, snapshot.speed)
      this.audio.sfx?.updateScrape(snapshot.scraping)
      if (snapshot.wiperThump) this.audio.sfx?.wiperThump(snapshot.rainIntensity > 0.2)
      this.trackBrakeEvents(snapshot)
    }

    this.bloomPass.strength = 0.5 + this.nightBlend * 0.22
    this.composer.render()
    this.updateStore(dt, snapshot, radioState)
  }

  private trackBrakeEvents(snapshot: WorldSnapshot): void {
    this.brakeHistory.push({ time: snapshot.time, brake: snapshot.brake, speedKmh: snapshot.speedKmh })
    if (this.brakeHistory.length > 180) this.brakeHistory.splice(0, this.brakeHistory.length - 180)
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
      night: this.nightTarget > 0.5,
      cameraMode: this.cameraController.mode,
      laneAssist: this.input.laneAssist,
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
      get rainDropCount() {
        return engine.world.rain.activeCount()
      },
      get wiperAngle() {
        return engine.world.wipers.angle
      },
      get steeringVisual() {
        return engine.world.vehicle.sw * 400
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
        while (engine.world.vehicle.s - start < metres && steps < 60000) {
          engine.world.step(FIXED_STEP, engine.input)
          steps += 1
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
    }
  }
}

export function createTruckEngine(canvas: HTMLCanvasElement, radio: RadioController): { engine: TruckEngine | null; support: RendererSupport } {
  const support = checkRendererSupport(canvas)
  if (!support.webgl2) return { engine: null, support }
  return { engine: new TruckEngine(canvas, radio, support.rendererString), support }
}
