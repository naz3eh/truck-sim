import * as THREE from "three"
import { weatherMap } from "./weatherMap"
import { hash2, mulberry32 } from "@/sim/random"
import { PaintedParts } from "./cabTrim"
import { route, tunnels, lengthMetres } from "./routes"

const plaster = 0xf2dfb4
const timber = 0x503326
const shade = 0x243335

// All buildings face +X. The entire cluster is turned around on the far verge.
function pitchedRoof(row:PaintedParts, x:number,y:number,z:number, depth:number,tile:number) {
  for (const side of [-1,1]) {
    row.add(new THREE.BoxGeometry(5.65,.2,depth+1.5).rotateZ(-side*.41),tile,x+side*2.54,y+1,z)
    for (let j=1;j<5;j++) {
      row.box(.12,.14,depth+1.55,0x833f29,x+side*j,y+2.23-j*.435,z)
    }
  }
  row.box(.28,.24,depth+1.64,0x823f28,x,y+2.14,z)
  // Close the triangular gable at each end.
  for(const side of [-1,1]){
    const tri=new THREE.CylinderGeometry(1,1,.18,3).scale(4.6,1,1.33).rotateX(Math.PI/2)
    row.add(tri,plaster,x,y+.66,z+side*depth/2)
  }
}

function veranda(row:PaintedParts,x:number,z:number,depth:number,accent:number) {
  row.box(2.85,.33,depth+.5,0x93755b,x+5.3,.1,z)
  row.add(new THREE.BoxGeometry(3,.15,depth+.55).rotateZ(-.18),accent,x+5.35,2.89,z)
  for (const side of [-1,0,1]) {
    row.box(.17,2.65,.17,timber,x+6.45,1.35,z+side*(depth/2-.18))
    row.box(.34,.5,.34,plaster,x+6.45,.48,z+side*(depth/2-.18))
  }
}

function haveli(row:PaintedParts,x:number,z:number,h:number,depth:number,wall:number) {
  row.box(8.6,.32,depth+.6,plaster,x,h,z)
  for (const side of [-1,1]) {
    const corner=z+side*(depth/2-.8)
    for (let i=0;i<4;i++) {
      row.box(.18,1.45,.18,wall,x+3.3+(i%2)*1.22,h+.8,corner+(i<2 ? -.6 : .6))
    }
    row.box(1.95,.2,1.95,plaster,x+3.9,h+1.58,corner)
    row.add(new THREE.SphereGeometry(.85,8,4,0,Math.PI*2,0,Math.PI/2),0xb26042,x+3.9,h+1.7,corner)
    row.box(.13,.56,.13,0xd3903f,x+3.9,h+2.6,corner)
  }
  for(let j=-3;j<=3;j++) row.box(.3,.7,.64,wall,x+4,h+.37,z+j*.86)
}

function mill(row:PaintedParts,x:number,z:number,h:number,depth:number) {
  row.box(9,.4,depth+.7,0x48786a,x,h,z)
  row.add(new THREE.CylinderGeometry(.6,.98,h+9,10),0x9c4e36,x-3,(h+9)/2,z-2)
  for(let j=0;j<3;j++) row.add(new THREE.CylinderGeometry(.7,.72,.6,10),plaster,x-3,h+8-j*1.35,z-2)
  for(const offset of [-1.6,1.6]) {
    row.add(new THREE.CylinderGeometry(1.45,1.45,5,12),0xb1b8ab,x+1,2.5,z+depth/2+offset+3.5)
    row.add(new THREE.ConeGeometry(1.58,1,12),0x59776e,x+1,5.5,z+depth/2+offset+3.5)
  }
}

export function settlement(index:number, urban:boolean) {
  const row=new PaintedParts()
  const ghats=route.terrain==="ghats", dry=route.terrain==="ridge"
  const random=mulberry32(9048+index*317+(ghats?0:dry?79:251))
  const palette=dry ? [0xd89665,0xc77457,0xf3ce94,0xd3917e] :
    ghats ? [0x82b6b0,0xd4a24a,0xf1dbb0,0xcd8167] : [0x7eac9c,0xf0d57e,0x90afcd,0xdd9e90]
  const count=urban ? 4 : 1+Math.floor(random()*3)
  let z=0
  for(let i=0;i<count;i++){
    const feature=i===0 || random()<.34
    const workshop=!dry && !ghats && feature && (index+i)%3===0
    const h=workshop ? 5 : feature && dry ? 6 : urban ? 3+3*Math.floor(random()*3) : 3
    const x=random()*4-2, depth=8+random()*4
    const wall=palette[Math.floor(random()*palette.length)]
    const accent=dry ? 0x8f3827 : ghats ? 0x824331 : 0x28595b
    row.box(8,h+2,depth,wall,x,h/2-1,z)
    row.box(8.14,1.7,depth+.12,accent,x,-.45,z)
    for(let y=0;y<h-1;y+=3){
      for(const side of [-1,0,1]){
        const at=z+side*depth*.31
        const door=!side && !y
        row.box(.14,door?2.5:1.58,1.64,shade,x+4,door?1.25:y+1.62,at)
        row.box(1.55,1.5,.15,shade,x+side*2.6,y+1.58,z+depth/2)
        row.box(.39,.13,1.94,plaster,x+4.14,y+2.48,at)
        row.box(1.73,.12,.34,plaster,x+side*2.6,y+2.42,z+depth/2+.08)
        row.box(.065,1.51,.08,timber,x+side*2.6,y+1.58,z+depth/2+.104)
        row.box(1.56,.06,.08,timber,x+side*2.6,y+1.86,z+depth/2+.105)
        if (!door) row.box(.12,.072,1.65,timber,x+4.085,y+1.86,at)
        if(dry) row.box(.58,.18,2,accent,x+4.22,y+.83,at)
        else if(!door) row.box(.16,1.6,.09,plaster,x+4.05,y+1.62,at)
      }
      if(y>0 && random()>.32) {
        row.box(1.36,.18,depth,plaster,x+4.58,y,z)
        row.box(.14,.76,depth,accent,x+5.2,y+.4,z)
      }
    }
    if (dry && feature) {
      // Projecting window hoods and pierced terracotta balcony screens.
      for(const side of [-1,1]){
        const bay=z+side*depth*.31
        row.box(1.12,.18,2.28,plaster,x+4.48,3.12,bay)
        for(let j=-3;j<=3;j++) row.box(.12,.85,.15,accent,x+4.94,3.6,bay+j*.29)
      }
    } else if (ghats && feature) {
      for(const side of [-1,1]) {
        row.add(new THREE.CylinderGeometry(.07,.07,h+1,6),0x40595a,x+4.12,(h-1)/2,z+side*(depth/2-.12))
      }
    } else if (!dry && !ghats && !workshop) {
      for(const side of [-1,1]) row.box(.24,2.65,.24,0x34766b,x+4.17,1.34,z+side*1.12)
      row.box(.32,.36,2.6,plaster,x+4.21,2.68,z)
    }
    if(workshop) mill(row,x,z,h,depth)
    else if(dry && feature) haveli(row,x,z,h,depth,wall)
    else if(ghats || (!dry && !urban)) pitchedRoof(row,x,h,z,depth,random()>.5?0xad4a28:0xcb6336)
    else {
      row.box(8.5,.35,depth+.45,plaster,x,h,z)
      row.add(new THREE.CylinderGeometry(.8,.86,1.6,10),0x394849,x-1,h+.95,z)
    }
    if(feature || !urban) veranda(row,x,z,depth,accent)
    z-=depth+5+random()*9+(workshop ? 4 : 0)
  }
  const mesh = row.mesh()
  // Project in metres so the plaster scale stays constant across storeys.
  const {position,normal,uv} = mesh.geometry.attributes
  for (let i=0;i<position.count;i++) {
    const x = position.getX(i), y = position.getY(i), z = position.getZ(i)
    if (Math.abs(normal.getY(i))>.7) uv.setXY(i,x/5,z/5)
    else uv.setXY(i,(Math.abs(normal.getX(i))>.7 ? z : x)/5,y/5)
  }
  return mesh
}

export function neighbourhoods(weather: THREE.Vector4) {
  const end=lengthMetres(route)
  const sites=[route.terrain==="ridge" ? 54 : route.terrain==="fields" ? 69 : 58]
  for(let i=1;i*450<end-350;i++) {
    const s=i*450+hash2(i,Math.round(route.km*10))*230
    const section=Math.floor(s/1200)
    const stop=section*1200+520+hash2(section,77)*520
    if(s>end-320 || Math.abs(s-stop)<145 || Math.abs(s-end/2)<180) continue
    if(route.terrain==="ghats" && (tunnels.some(([a,b])=>s>a-120 && s<b+60) || (s>1850 && s<5660))) continue
    if(s-sites[sites.length-1]>310) sites.push(s)
  }
  sites.push(end-18)
  const houses=settlement(0,true)
  houses.receiveShadow = true
  houses.userData.facades = true
  const loader = new THREE.TextureLoader()
  for (const layer of ["diff","nor_gl"]) {
    loader.load("/textures/plaster_"+layer+".webp", map=>{
      map.wrapS = map.wrapT = THREE.RepeatWrapping
      const material = houses.material
      if (layer==="diff") {
        map.colorSpace = THREE.SRGBColorSpace
        material.map = map
        material.color.setRGB(2.05,2.15,2.2)
      } else {
        material.normalMap = map
        material.normalScale.setScalar(.68)
      }
      material.needsUpdate = true
    })
  }
  houses.material.onBeforeCompile = shader => {
    shader.uniforms.weather = {value:weather}
    shader.uniforms.patina = {value:weatherMap}
    shader.vertexShader = "varying vec3 facade;\n" + shader.vertexShader.replace("#include <begin_vertex>", `
      #include <begin_vertex>
      facade = position;`)
    shader.fragmentShader = "varying vec3 facade; uniform sampler2D patina; uniform vec4 weather;\n" + shader.fragmentShader.replace("#include <opaque_fragment>", `
      vec2 wall = vec2(facade.x+facade.z,facade.y);
      vec4 paint = texture2D(patina,wall*vec2(.16,.052));
      float base = 1.-smoothstep(.1,1.6,wall.y+paint.a*.5);
      outgoingLight *= (.8+.24*paint.b+.16*paint.a)*(1.-base*.52);
      // The dark blue window paint doubles as a night emission mask.
      if (length(vColor.rgb-vec3(.01764,.0331,.0356))<.004 && wall.y>.75) {
        float room = fract(sin(dot(floor(wall/vec2(3.,3.)),vec2(36.,72.)))*487.);
        float blind = .78+.19*sin(wall.y*35.);
        outgoingLight += vec3(.93,.48,.16)*blind*step(.33,room)*pow(1.-weather.y,3.);
      }
      #include <opaque_fragment>`)
  }
  let current=0
  function update(s:number) {
    const next=sites.findIndex(at=>at>s-100)
    if(next<0) { houses.visible=false; return }
    const at=sites[next]
    const urban=next===0 || next===sites.length-1
    const far=!urban && hash2(next,19)>.55
    houses.visible=at-s<290
    if(houses.visible && next!==current){
      const replacement=settlement(next,urban)
      houses.geometry.dispose()
      houses.geometry=replacement.geometry
      replacement.material.dispose()
      current=next
    }
    return {at,far,offset:(far ? 35 : -22)+(far ? 1 : -1)*hash2(next,22)*5}
  }
  return {houses,update}
}
