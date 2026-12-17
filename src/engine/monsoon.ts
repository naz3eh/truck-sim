import type { NativeView } from "./native"
export { loadCanopies } from "./canopies"
import { shoulderGrass } from "./shoulderGrass"
import { weatherMap } from "./weatherMap"
import { route, tunnels } from "./routes"
import { expressway } from "./expressway"
import type { RoadPath } from "@/sim/road"
export { fitCoachwork } from "./coachwork"
export { decorateCab } from "./cabTrim"
import * as THREE from "three"
import type { WorldSnapshot } from "@/sim/world"
import type { RoadChunks } from "./roadChunks"

// The reflected eye ray intersects a billboard at each vehicle and the
// actual gantry plane. All positions share the floating render origin.
const film = `
  // Road-relative tracks stay fixed when the floating origin moves.
  float station = originZ - pavement.z;
  outgoingLight *= lightThroughCloud(pavement.xz - vec2(originX,originZ));
  float x = lane.x + .045*sin(station*.24) + .09*sin(station*.051);
  float track = abs(abs(mod(x+1.75,3.5)-1.75)-.94);
  float rut = 1.-smoothstep(.06,.38,track);
  vec4 wear = texture2D(atmosphere,vec2(x,station)/12.);
  float aggregate = texture2D(map, lane * vec2(.037,.021)).g;
  outgoingLight *= 1. + (wear.b-.5)*.27 + (wear.a-.5)*.23;
  outgoingLight *= .95 + clamp(aggregate*.44,0.,.19) - rut*.13;
  if (weather.x > .001) {
    vec3 ray = pavement - cameraPosition;
    float distanceXZ = max(.1, length(ray.xz));
    vec2 direction = ray.xz / distanceXZ;
    float slope = max(.001, -ray.y / distanceXZ);
    float s = station;
    float breakup = sin(s*17. + sin(x*14.)) + .58*sin(s*31.+x*5.);
    float ripple = breakup * (.036+.022*sin(s*2.+x*3.)) * (1.-smoothstep(18.,80.,distanceXZ));
    float water = smoothstep(.46,1.54,sin(x*2.3+s*.53)+cos(s*1.31-x)+ripple+aggregate*1.4+(wear.a-.5)*1.65);
    ripple += (aggregate-.18)*.17*(1.-smoothstep(16.,42.,distanceXZ));
    float grazing = pow(1.-clamp(slope,0.,1.),3.);
    float gloss = (.12+.22*grazing+.2*water)*(.6+.4*smoothstep(.0,.52,track));
    vec3 reflected = vec3(.42,.51,.60)*(.055+.945*weather.y);
    float kerb = 1.-smoothstep(.0,.55,abs(x-5.34+ripple));
    reflected *= 1.-kerb*(.4+.32*sin(s*2.094));

    vec2 eyeToGate = gate.xy - cameraPosition.xz;
    float t = dot(eyeToGate,gate.zw) / max(.1,dot(direction,gate.zw));
    if (t>distanceXZ && t<170.) {
      float lateral = dot(direction*t-eyeToGate,vec2(-gate.w,gate.z));
      float height = slope*(t-distanceXZ) + pavement.y-weather.z + ripple*6.;
      vec2 uv = vec2((lateral+.9)/13.4,(height-7.35)/2.52)+.5;
      vec3 sign = textureLod(boardMap,clamp(uv,0.,1.),3.+water).rgb;
      float edge = max(abs(uv.x-.5),abs(uv.y-.5));
      float strength = .84*(1.-smoothstep(85.,170.,t));
      reflected = mix(reflected,sign*(.28+1.05*weather.y),strength*(1.-smoothstep(.44,.57,edge)));
      reflected *= 1.-.62*strength*(1.-smoothstep(.1,.33,abs(abs(lateral+1.)-6.98)))*(1.-smoothstep(8.,9.,height));
    }
    for (int i=0;i<4;i++) {
      vec4 vehicle = vehicles[i];
      vec2 toVehicle = vehicle.xy-cameraPosition.xz;
      float ahead = dot(toVehicle,direction)-distanceXZ;
      if (vehicle.z==0. || ahead<0. || ahead>65.) continue;
      float width = abs(vehicle.z);
      float side = abs(dot(toVehicle,vec2(-direction.y,direction.x))+ripple);
      float h = slope*ahead + ripple*2.;
      float tall = step(1.,width);
      float silhouette = (1.-smoothstep(width*.8,width*1.15,side)) *
                         (1.-smoothstep(1.1+tall*1.5,1.8+tall*2.,h));
      float fade = 1.-smoothstep(35.,85.,ahead+distanceXZ);
      reflected *= 1.-.87*silhouette*fade;
      float lamp = abs(side-width*.69);
      float streak = exp(-lamp*lamp*36.-abs(h-.78)*1.24);
      vec3 tint = vehicle.z<0. ? vec3(1.6,1.38,1.02) : vec3(1.,.032,.008);
      reflected += tint * fade * streak * vehicle.w * (1.+ripple*3.);
    }
    vec2 cell = fract(lane*1.5)-.5;
    float ring = abs(length(cell)-fract(weather.w*1.6+sin(dot(floor(lane*1.5),vec2(5.,13.))))*.4);
    reflected += .15*water*(1.-smoothstep(.0,.035,ring))*(1.-smoothstep(6.,18.,distanceXZ));
    outgoingLight = mix(outgoingLight,outgoingLight*.55 + reflected*gloss*(.85+ripple),weather.x);
  }
  if (station > bore.x && station < bore.y) {
    float at = station - bore.x;
    float phase = abs(mod(at,10.)-5.);
    float offset = abs(mod(lane.x+8.9,14.4)-7.2);
    float pool = exp(-phase*phase*.095);
    float fade = smoothstep(0.,9.,min(at,bore.y-station));
    vec3 tint = mix(vec3(.77,.9,1.),vec3(1.,.68,.32),bore.z);
    float streak = exp(-pow(abs(offset-4.1),2.)*3.)*weather.x;
    outgoingLight = mix(outgoingLight,outgoingLight*.38 + tint*pool*(.027+.12*streak),fade);
  }
  #include <opaque_fragment>`

export function installMonsoon(road: RoadChunks, world: THREE.Group, path: RoadPath, native?: NativeView) {
  const weather = new THREE.Vector4()
  const grass = shoulderGrass(world,path)
  const roadside = expressway(world, path, weather)
  const spray = wheelMist(world,path)
  const gatePlane = new THREE.Vector4()
  const traffic = Array.from({length: 4}, () => new THREE.Vector4())
  const bore = new THREE.Vector3()
  native?.connectRoad(gatePlane, roadside.map, traffic, weather, bore)
  const originZ = {value:0}
  const originX = {value:0}
  const shade = `
    uniform sampler2D atmosphere;
    uniform vec4 weather;
    float lightThroughCloud(vec2 world) {
      vec2 field = texture2D(atmosphere, world/780. + vec2(weather.w*.0018,0.)).rg;
      return 1. - field.x*(1.-field.y)*weather.y*(.33-.24*weather.x);
    }`
  const material = road.asphaltMaterial
  material.onBeforeCompile = shader => {
    shader.uniforms.atmosphere = { value: weatherMap }
    shader.uniforms.weather = { value: weather }
    shader.uniforms.originZ = originZ
    shader.uniforms.originX = originX
    shader.uniforms.bore = {value:bore}
    shader.uniforms.boardMap = { value: roadside.map }
    shader.uniforms.gate = { value: gatePlane }
    shader.uniforms.vehicles = { value: traffic }
    shader.vertexShader = "varying vec2 lane; varying vec3 pavement;\n" + shader.vertexShader.replace("#include <begin_vertex>", `
      #include <begin_vertex>
      pavement = (modelMatrix * vec4(position,1.)).xyz;
      lane = vec2(uv.x * 72. - 36., uv.y * 192.);`)
    shader.fragmentShader = `
      varying vec2 lane;
      ${shade}
      varying vec3 pavement;
      uniform float originX;
      uniform sampler2D boardMap;
      uniform float originZ;
      uniform vec3 bore;
      uniform vec4 gate;
      uniform vec4 vehicles[4];
    ` + shader.fragmentShader.replace("#include <opaque_fragment>", film)
  }
  material.needsUpdate = true
  const soil = road.terrainMaterial
  const terrain = soil.onBeforeCompile
  soil.onBeforeCompile = (shader,renderer) => {
    terrain.call(soil,shader,renderer)
    shader.uniforms.atmosphere = {value:weatherMap}
    shader.uniforms.weather = {value:weather}
    shader.fragmentShader = shade + shader.fragmentShader.replace("#include <opaque_fragment>",`
      vec2 p = vTerrainWorld.xz;
      outgoingLight *= lightThroughCloud(p);
      vec4 soilDetail = texture2D(atmosphere,p/19.);
      outgoingLight *= 1.+(soilDetail.a-.5)*.53+(soilDetail.b-.5)*.29;
      float basin = sin(p.x*.23+sin(p.y*.19)) + cos(p.y*.4+sin(p.x*.12)) + .06*sin(p.y*10.);
      float pool = smoothstep(.83,1.,basin)*weather.x*smoothstep(.94,.995,vTerrainNormal.y);
      outgoingLight = mix(outgoingLight*(1.-weather.x*.32),vec3(.33,.39,.44)*weather.y,pool*.8);
      #include <opaque_fragment>`)
  }
  soil.needsUpdate = true
  return (snapshot: WorldSnapshot, wet: number, light: number, chase: boolean, count: number) => {
    originZ.value = world.position.z
    originX.value = world.position.x
    if (route.terrain==="ghats") {
      const first = snapshot.distance < tunnels[0][1]+80
      const [a,b] = tunnels[first ? 0 : 1]
      bore.set(a,b,first ? 1 : 0)
    }
    spray(snapshot,wet,light,count)
    grass(snapshot.distance, light, count > 4)
    const gate = roadside.update(snapshot.distance)
    const base = path.sample(gate)
    gatePlane.set(base.x + world.position.x, base.z + world.position.z, base.tangentX, base.tangentZ)
    weather.set(wet, light, base.y + world.position.y, snapshot.time)
    if (wet < .001) return
    let used = 0
    for (const list of [snapshot.trafficSame, snapshot.trafficOncoming]) {
      const limit = list === snapshot.trafficSame ? count : Math.max(2, Math.ceil(count*.7))
      for (let i=0; i<limit && used<traffic.length; i++) {
        const car = list[i]
        const face = car.s - car.length*.5
        if (!car.active || face < snapshot.distance - (chase ? 11 : 0) || face > snapshot.distance + 86) continue
        const r = path.sample(face)
        traffic[used++].set(
          r.x-r.tangentZ*car.x+world.position.x, r.z+r.tangentX*car.x+world.position.z,
          (car.oncoming ? -1 : 1) * car.width*.48, car.braking ? 2.4 : .95
        )
      }
    }
    while (used<traffic.length) traffic[used++].set(0,0,0,0)
  }
}

function wheelMist(world: THREE.Group, path: RoadPath) {
  const mist = new THREE.InstancedMesh(new THREE.PlaneGeometry(), new THREE.ShaderMaterial({
    transparent:true, depthWrite:false, uniforms:{ level:{value:0} },
    vertexShader:`
      varying vec2 coord;
      void main(){
        coord = uv*2.-1.;
        vec4 center = modelViewMatrix*instanceMatrix[3];
        center.xy += position.xy*vec2(instanceMatrix[0].x,instanceMatrix[1].y);
        gl_Position = projectionMatrix*center;
      }`,
    fragmentShader:`
      varying vec2 coord;
      uniform float level;
      void main(){
        float alpha = max(0.,1.-dot(coord,coord));
        gl_FragColor=vec4(.58,.68,.75,level*alpha*alpha);
      }`
  }),120)
  mist.userData.skipGtao = mist.userData.mirrorHidden = true
  mist.frustumCulled = false
  world.add(mist)
  const pose = new THREE.Object3D()
  return (snapshot: WorldSnapshot, wet: number, light: number, count: number) => {
    mist.count = 0
    mist.visible = wet > .05
    if (!mist.visible) return
    mist.material.uniforms.level.value = wet*(.065 + .145*light)
    for (const list of [snapshot.trafficSame,snapshot.trafficOncoming]) {
      for (let i=0;i<Math.min(list.length,count);i++) {
        const v = list[i]
        const d = v.s-snapshot.distance
        if (!v.active || d<4 || d>92 || v.speed<2) continue
        const direction = v.oncoming ? 1 : -1
        for (let j=0;j<30 && mist.count<120;j++) {
          const age = (snapshot.time*(1.25+.17*(j%3))+j*.618)%1
          const width = Math.min(1,v.speed/16)
          const r = path.sample(v.s+direction*(v.length*.42+age*5*width))
          const x = v.x+(j%2 ? 1 : -1)*(v.width*.37+age*(.18+j%5*.15))
          pose.position.set(r.x-r.tangentZ*x,r.y+.18+age*.69*width,r.z+r.tangentX*x)
          const size = Math.sin(Math.PI*age)*width
          pose.scale.set(size*1.64,size*1.1,1)
          pose.updateMatrix()
          mist.setMatrixAt(mist.count++,pose.matrix)
        }
      }
    }
    mist.instanceMatrix.needsUpdate = true
    mist.visible = mist.count>0
  }
}
