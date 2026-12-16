import { expressway } from "./expressway"
import type { RoadPath } from "@/sim/road"
export { decorateCab } from "./cabTrim"
import * as THREE from "three"
import type { WorldSnapshot } from "@/sim/world"
import type { RoadChunks } from "./roadChunks"

// Stretch the nearest silhouettes over the water film in road coordinates.
export function installMonsoon(road: RoadChunks, world: THREE.Group, path: RoadPath) {
  const updateRoadside = expressway(world, path)
  const spray = wheelMist(world,path)
  const weather = new THREE.Vector4()
  const traffic = Array.from({length: 4}, () => new THREE.Vector3())
  const material = road.asphaltMaterial
  material.onBeforeCompile = shader => {
    shader.uniforms.weather = { value: weather }
    shader.uniforms.vehicles = { value: traffic }
    shader.vertexShader = "varying vec2 lane;\n" + shader.vertexShader.replace("#include <begin_vertex>", `
      #include <begin_vertex>
      lane = vec2(uv.x * 72. - 36., uv.y * 192.);`)
    shader.fragmentShader = `
      varying vec2 lane;
      uniform vec4 weather;
      uniform vec3 vehicles[4];
    ` + shader.fragmentShader.replace("#include <opaque_fragment>", `
      if (weather.x > .001) {
        float d = vViewPosition.z;
        float x = lane.x;
        float ripple = sin(lane.y*18. + sin(x*14.))*.045 + sin(lane.y*33.+x*4.)*.035;
        float water = smoothstep(.58,1.5,sin(x*2.3+lane.y*.53)+cos(lane.y*1.31-x)+ripple);
        float track = abs(abs(mod(x+1.75,3.5)-1.75)-.94);
        float film = .12 + .085*smoothstep(.0,.55,track) + .13*water;
        vec3 sky = vec3(.50,.59,.68) * (.10+.90*weather.y);
        float kerb = 1.-smoothstep(.0,.65,abs(x-5.34+ripple));
        sky *= 1.-kerb*(.4+.32*sin(lane.y*2.094));
        float gate = weather.z-d+4.*ripple;
        sky = mix(sky, vec3(.018,.115,.095)*weather.y, .8*smoothstep(0.,3.,gate)* (1.-smoothstep(7.,15.,gate)));
        for (int i=0;i<4;i++) {
          vec3 car = vehicles[i];
          float gap = car.y-d;
          float side = abs(x-car.x+ripple);
          float fade = smoothstep(0.,1.,gap)*(1.-smoothstep(3.,car.z*10.,gap));
          sky *= 1.-.91*fade*(1.-smoothstep(car.z*.8,car.z*1.16,side));
          sky += vec3(.85,.045,.012)*fade*(1.-smoothstep(.0,.2,abs(side-car.z*.7)));
        }
        vec2 cell = fract(lane*1.5)-.5;
        float ring = abs(length(cell)-fract(weather.w*1.6+sin(dot(floor(lane*1.5),vec2(5.,13.))))*.4);
        sky += .15*water*(1.-smoothstep(.0,.035,ring))*(1.-smoothstep(6.,18.,d));
        outgoingLight = mix(outgoingLight, outgoingLight*.54 + sky*film*(.87+ripple), weather.x);
      }
      #include <opaque_fragment>`)
  }
  material.needsUpdate = true
  const soil = road.terrainMaterial
  const terrain = soil.onBeforeCompile
  soil.onBeforeCompile = (shader,renderer) => {
    terrain.call(soil,shader,renderer)
    shader.uniforms.weather = {value:weather}
    shader.fragmentShader = "uniform vec4 weather;\n"+shader.fragmentShader.replace("#include <opaque_fragment>",`
      vec2 p = vTerrainWorld.xz;
      float basin = sin(p.x*.23+sin(p.y*.19)) + cos(p.y*.4+sin(p.x*.12)) + .06*sin(p.y*10.);
      float pool = smoothstep(.83,1.,basin)*weather.x;
      outgoingLight = mix(outgoingLight*(1.-weather.x*.32),vec3(.33,.39,.44)*weather.y,pool*.8);
      #include <opaque_fragment>`)
  }
  soil.needsUpdate = true
  return (snapshot: WorldSnapshot, wet: number, light: number, chase: boolean, count: number) => {
    spray(snapshot,wet,light,count)
    const offset = chase ? 11 : 0
    const gate = 61 + Math.floor((snapshot.distance + 30)/520)*520
    updateRoadside(snapshot.distance, gate)
    weather.set(wet, light, gate - snapshot.distance + offset, snapshot.time)
    for (let i = 0; i < traffic.length; i++) {
      const car = snapshot.trafficSame[i]
      traffic[i].set(car.x, car.active && i<count ? car.s - snapshot.distance + offset - car.length / 2 : -100, car.kind === "car" ? .88 : 1.35)
    }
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
