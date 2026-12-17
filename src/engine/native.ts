import * as T from "three/webgpu"
import { dFdx, dFdy, pass, screenUV, attribute, cameraPosition, color, float, materialColor, mix, normalWorld, positionLocal, positionWorld, smoothstep, texture, uniform, uv, vec2, vec3 } from "three/tsl"
import type { RoadChunks } from "./roadChunks"
import type { WindshieldRain } from "./windshield"
import { route } from "./routes"
import { weatherMap } from "./weatherMap"

export async function openGPU(canvas: HTMLCanvasElement) {
  const adapter = await navigator.gpu.requestAdapter({ powerPreference:"high-performance" })
  if (!adapter || adapter.info?.isFallbackAdapter) return
  const device = await adapter.requestDevice()
  const renderer = new T.WebGPURenderer({ canvas, device, antialias:true, alpha:false })
  try {
    await renderer.init()
    if (!("isWebGPUBackend" in renderer.backend)) throw new Error("No native WebGPU backend")
    return new NativeView(renderer, device)
  } catch (error) {
    device.destroy()
    throw error
  }
}

export class NativeView {
  private readonly speed = uniform(0)
  private readonly driver = uniform(0)
  private frame!: ReturnType<typeof pass>
  private finish!: T.RenderPipeline
  private readonly drops = uniform(0)
  get passes() {
    const active = ["render","msaa"]
    if (this.speed.value > 0) active.push("motionBlur")
    if (this.drops.value) active.push("windshield")
    return [...active,"output"]
  }
  private scene!: T.Scene
  private camera!: T.PerspectiveCamera
  private readonly day = uniform(1)
  private readonly golden = uniform(0)
  private readonly wet = uniform(0)
  private readonly time = uniform(0)
  private readonly origin = uniform(new T.Vector3())
  private readonly updates: Array<() => void> = []

  readonly renderer: T.WebGPURenderer
  private readonly device: GPUDevice
  constructor(renderer:T.WebGPURenderer, device:GPUDevice) {
    this.renderer = renderer
    this.device = device
  }

  setup(scene:T.Scene, camera:T.PerspectiveCamera, road:RoadChunks, rain:WindshieldRain) {
    this.scene = scene
    this.camera = camera
    this.frame = pass(scene,camera)
    const source = this.frame.getTextureNode()
    const radial = screenUV.sub(vec2(.5,.48))
    const mask = smoothstep(.55,.72,screenUV.y).max(smoothstep(.34,.44,radial.x.abs()))
    const offset = radial.mul(this.speed).mul(mask.mul(this.driver).oneMinus())
    // Share the resolved colour buffer between both effects. Screen UVs
    // run downwards while the wiper simulation paints a flipped canvas.
    const drop = texture(rain.texture,vec2(screenUV.x,screenUV.y.oneMinus())).b.mul(this.drops)
    const slope = vec2(dFdx(drop),dFdy(drop))
    const coord = screenUV.add(slope.mul(.084))
    const blurred = source.sample(coord).rgb.mul(.4).add(source.sample(coord.add(offset)).rgb.mul(.3))
      .add(source.sample(coord.sub(offset)).rgb.mul(.3))
    const rim = slope.length().mul(5).min(1)
    const glint = vec3(.72,.84,1).mul(slope.y.negate().max(0).mul(2.3).add(drop.mul(.09)))
    this.finish = new T.RenderPipeline(this.renderer, blurred.mul(rim.mul(.54).oneMinus()).add(glint))
    const adapt = (object:T.Object3D) => {
      if (object instanceof T.Mesh && object.userData.facades) {
        const finish = new T.MeshStandardNodeMaterial({vertexColors:true,roughness:.86})
        const wall = vec2(positionLocal.x.add(positionLocal.z),positionLocal.y)
        const paint = texture(weatherMap,wall.mul(vec2(.16,.052)))
        const base = smoothstep(.1,1.6,wall.y.add(paint.a.mul(.5)))
        finish.colorNode = materialColor.rgb.mul(base.mul(.52).add(.48)).mul(paint.b.mul(.28).add(.81))
        const pane = attribute("color","vec3").sub(color(0x243335).rgb).length().lessThan(.004)
        const room = wall.div(3).floor().dot(vec2(36,72)).sin().mul(487).fract()
        const light = this.day.add(this.golden.mul(.65)).oneMinus().clamp(0,1).pow(3)
        const blind = wall.y.mul(35).sin().mul(.19).add(.78)
        finish.emissiveNode = vec3(.93,.48,.16).mul(blind).mul(light).mul(float(pane))
          .mul(smoothstep(.31,.33,room)).mul(smoothstep(.65,.8,wall.y))
        object.material.dispose()
        object.material = finish
        return
      }
      if (!(object instanceof T.Mesh || object instanceof T.Points) || !(object.material instanceof T.ShaderMaterial)) return
      const original = object.material
      const u = original.uniforms
      if (u.horizonColor) {
        const sky = new T.MeshBasicNodeMaterial({ side:T.BackSide, depthWrite:false, fog:false })
        const ray = positionLocal.normalize()
        const height = ray.y.clamp(0,1)
        const gradient = mix(mix(uniform(u.horizonColor.value as T.Color),uniform(u.midColor.value as T.Color),smoothstep(0,.32,height)),
          uniform(u.zenithColor.value as T.Color),smoothstep(.12,.52,height))
        const clouds = texture(weatherMap, ray.xz.mul(.12).div(height.add(.085)).add(vec2(this.time.mul(.0018),0)))
        const sun = uniform(u.sun.value as T.Vector3)
        const angle = float(1).sub(ray.dot(sun)).max(0)
        const glow = vec3(1,.52,.21).mul(this.golden).div(angle.mul(19).add(.45))
        const disc = vec3(8,5,3).mul(this.day.add(this.golden)).mul(float(1).sub(smoothstep(.000012,.00006,angle)))
        const light = this.day.add(this.golden.mul(.52)).add(.013)
        const cloudColour = vec3(.68,.76,.88).mul(clouds.g.mul(.85).add(.42)).mul(light)
        sky.colorNode = mix(gradient.add(glow).add(disc), cloudColour, clouds.r.mul(.68).add(this.wet.mul(.46)).min(.94))
        object.material = sky
      } else if (object instanceof T.Points) {
        const points = new T.PointsNodeMaterial({transparent:true, depthWrite:false, blending:original.blending})
        if (u.tint) {
          points.colorNode = attribute("aColor","vec3").mul(uniform(u.tint.value as T.Color))
          points.opacityNode = attribute("aAlpha","float")
        } else {
          points.colorNode = uniform(u.color.value as T.Color)
          const alpha = uniform(0)
          points.opacityNode = alpha
          this.updates.push(()=>{ alpha.value = u.opacity.value })
        }
        object.material = Object.assign(points,{ uniforms:u })
      } else {
        const mist = new T.MeshBasicNodeMaterial({transparent:true, side:T.DoubleSide, depthWrite:false, blending:original.blending})
        const alpha = uniform(0)
        mist.colorNode = u.color ? uniform(u.color.value as T.Color) : vec3(.58,.68,.75)
        mist.opacityNode = alpha.mul(float(1).sub(uv().sub(.5).length().mul(2)).max(0).pow(2))
        this.updates.push(()=>{alpha.value = (u.level ?? u.opacity).value})
        object.material = Object.assign(mist,{ uniforms:u })
      }
    }
    scene.traverse(adapt)
    // Spray is streamed with the roadside scene after the first draw.
    road.group.parent?.addEventListener("childadded", event=>adapt(event.child))
    this.surfaces(road)
  }

  private sheen = vec3(0).mul(1)
  private readonly pavement = new T.MeshStandardNodeMaterial()

  // Project the view ray reflected by the road onto the nearest sign and
  // vehicle planes. The same world coordinates work in both side mirrors.
  connectRoad(plane:T.Vector4,map:T.Texture,vehicles:T.Vector4[],state:T.Vector4,tunnel:T.Vector3) {
    const gate = uniform(plane)
    const weather = uniform(state)
    const bore = uniform(tunnel)
    const ray = positionWorld.sub(cameraPosition)
    const distance = ray.xz.length().max(.1)
    const dir = ray.xz.div(distance)
    const slope = ray.y.negate().div(distance).max(.001)
    const station = this.origin.z.sub(positionWorld.z)
    const ripple = texture(weatherMap,attribute("fieldXZ","vec2").div(1.4)).b.sub(.5)
      .mul(.24).mul(smoothstep(12,64,distance).oneMinus())
    const to = gate.xy.sub(cameraPosition.xz)
    const t = to.dot(gate.zw).div(dir.dot(gate.zw).max(.1))
    const delta = dir.mul(t).sub(to)
    const lateral = delta.y.mul(gate.z).sub(delta.x.mul(gate.w))
    const height = slope.mul(t.sub(distance)).add(positionWorld.y).sub(weather.z).add(ripple.mul(6))
    const coord = vec2(lateral.add(.9).div(13.4),height.sub(7.35).div(2.52))
    const weight = smoothstep(.44,.57,coord.x.abs().max(coord.y.abs())).oneMinus()
      .mul(smoothstep(85,170,t).oneMinus()).mul(smoothstep(0,1,t.sub(distance)))
    const sign = texture(map,coord.add(.5).clamp(0,1)).level(float(3)).rgb
    let reflection = sign.mul(weight).mul(weather.y.add(.28))
    for (const vehicle of vehicles) {
      const v = uniform(vehicle)
      const toward = v.xy.sub(cameraPosition.xz)
      const ahead = toward.dot(dir).sub(distance)
      const cross = toward.y.mul(dir.x).sub(toward.x.mul(dir.y)).add(ripple)
      const lamp = cross.abs().sub(v.z.abs().mul(.69))
      const h = slope.mul(ahead).add(ripple.mul(2))
      const streak = lamp.mul(lamp).mul(-36).sub(h.sub(.78).abs().mul(1.24)).exp()
      const fade = smoothstep(0,.35,ahead).mul(smoothstep(35,85,ahead.add(distance)).oneMinus())
      const tint = mix(vec3(1.6,1.38,1.02),vec3(1,.032,.008),smoothstep(-.1,.1,v.z))
      reflection = reflection.add(tint.mul(streak).mul(fade).mul(v.w))
    }
    const along = station.sub(bore.x)
    const phase = along.mod(10).sub(5)
    const pool = phase.mul(phase).mul(-.095).exp().mul(smoothstep(0,9,along.min(bore.y.sub(station))))
    const lamps = mix(vec3(.77,.9,1),vec3(1,.68,.32),bore.z).mul(pool).mul(this.wet.mul(.04).add(.027))
    const gloss = slope.clamp(0,1).oneMinus().pow(3).mul(.24).add(.11).add(ripple)
    this.pavement.emissiveNode = this.sheen.add(reflection.mul(gloss).mul(this.wet)).add(lamps)
    this.pavement.needsUpdate = true
  }

  private surfaces(road:RoadChunks) {
    const pavement = this.pavement
    const field = new T.MeshStandardNodeMaterial()
    const ground = attribute("fieldXZ","vec2")
    const edge = attribute("edge","float")
    const wear = texture(weatherMap,ground.div(14))
    const gravel = texture(weatherMap,ground.div(2))
    const shadow = texture(weatherMap,ground.div(780).add(vec2(this.time.mul(.0018),0)))
    const illumination = float(1).sub(shadow.r.mul(shadow.g.oneMinus()).mul(.32).mul(this.day))
    const x = uv().x.mul(72).sub(36)
    const band = x.add(1.75).mod(3.5).sub(1.75).abs().sub(.94).abs()
    const rut = smoothstep(.03,.46,band).oneMinus()
    const water = smoothstep(.32,.76,wear.a.add(gravel.b.sub(.5).mul(.24))).mul(this.wet)
    const facing = cameraPosition.sub(positionWorld).normalize().dot(normalWorld).abs()
    pavement.colorNode = materialColor.rgb.mul(illumination).mul(float(1).sub(rut.mul(.19))).mul(wear.b.mul(.36).add(.82))
    const surfaceRoughness = float(.84).sub(this.wet.mul(.41)).sub(water.mul(.34)).add(rut.mul(.08)).clamp(.08,1)
    pavement.roughnessNode = surfaceRoughness
    this.sheen = vec3(.065,.09,.125).mul(this.wet).mul(facing.oneMinus().pow(4)).mul(this.day.add(.04)).mul(water.add(.32))
    pavement.emissiveNode = this.sheen
    const grass = color(route.terrain==="ridge" ? 0x998050 : route.rain ? 0x496331 : 0x859344)
    const soil = color(route.terrain==="ridge" ? 0x976641 : 0x76513a)
    const groundColour = mix(soil,grass,smoothstep(1.3,5,edge.add(wear.a.mul(2))))
    field.colorNode = groundColour.mul(illumination).mul(wear.a.mul(.85).add(.53)).mul(gravel.b.add(.5))
    let terrainReady = false
    field.roughnessNode = float(.95).sub(water.mul(.54))
    road.group.traverse(obj=>{
      if (obj instanceof T.Mesh && Array.isArray(obj.material)) obj.material = obj.material.map(m=>m===road.terrainMaterial ? field : m===road.asphaltMaterial ? pavement : m)
    })
    this.updates.push(()=>{
      const layers = road.terrainTextures
      if (layers && !terrainReady) {
        const grassDetail = texture(layers.grass,ground.div(7)).rgb
        const dirt = texture(layers.soil,ground.div(4)).rgb
        const mud = texture(layers.mud,ground.div(5)).rgb
        const track = smoothstep(.6,3.6,edge.add(wear.a.mul(.9)))
        const till = texture(layers.dry,ground.div(11)).rgb
        const patch = smoothstep(.42,.66,texture(weatherMap,ground.div(170)).r)
        const pasture = mix(grassDetail.mul(grass).mul(1.85),till.mul(soil).mul(1.28),patch.mul(route.terrain === "ridge" ? .92 : .44))
        const verge = mix(mud,dirt,wear.a)
        field.colorNode = mix(verge,pasture,track).mul(illumination).mul(wear.a.mul(.75).add(.5))
        field.needsUpdate = true
        terrainReady = true
      }
      const base = road.asphaltMaterial
      pavement.color.copy(base.color)
      if (pavement.map !== base.map || pavement.normalMap !== base.normalMap) {
        if (base.roughnessMap) {
          const pores = texture(base.roughnessMap).g.sub(.5)
          pavement.roughnessNode = surfaceRoughness.add(pores.mul(.18)).clamp(.08,1)
        }
        pavement.map = base.map
        pavement.normalMap = base.normalMap
        pavement.normalScale.set(.48,.48)
        pavement.needsUpdate = true
      }
    })
  }

  update(day:number,golden:number,wet:number,seconds:number,origin:T.Vector3,kmh:number,driver:boolean,raining:boolean) {
    this.drops.value = Number(driver && raining)
    this.speed.value = Math.max(0,Math.min(.006,(kmh-70)*.00015))
    this.driver.value = Number(driver)
    this.origin.value.copy(origin)
    this.day.value = day
    this.golden.value = golden
    this.wet.value = wet
    this.time.value = seconds
    for (const update of this.updates) update()
  }

  render() {
    if (this.speed.value > 0 || this.drops.value) this.finish.render()
    else this.renderer.render(this.scene,this.camera)
  }

  dispose() {
    // Initialization can be cancelled before setup. Three leaves externally
    // supplied devices alive, so release ours after renderer teardown.
    this.finish?.dispose()
    this.frame?.dispose()
    this.updates.length = 0
    void Promise.resolve(this.renderer.dispose()).finally(() => this.device.destroy())
  }
}
