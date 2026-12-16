import * as THREE from "three"
import type { RoadPath } from "@/sim/road"
import { hash2 } from "@/sim/random"
import { boreCentre, boreRadius, route, tunnels } from "./routes"

// Lateral offset and height in a cross section normal to the road.
type Section = [number, number]

function arch(radius: number, rise: number): Section[] {
  const points: Section[] = [[-radius,-1],[-radius,.65],[-radius,1],[-radius,2.6]]
  for (let j=0;j<=20;j++) {
    const angle = Math.PI*j/20
    points.push([-radius*Math.cos(angle),5.4+rise*Math.sin(angle)])
  }
  return [...points,[radius,2.6],[radius,1],[radius,.65],[radius,-1]]
}

function lining(path: RoadPath, start: number, end: number, warm: boolean) {
  const xyz: number[] = [], uv: number[] = [], rgb: number[] = []
  const paint = new THREE.Color()
  // UVs carry distance along the bore and signed distance around the lining.
  // Negative stations indicate the exposed portal and rock above it.
  function vertex(s:number, centre:number, point:Section, tint:number, band:number) {
    const road = path.sample(s)
    const x = point[0]+centre
    xyz.push(road.x-road.tangentZ*x,road.y+point[1]+road.banking*x,road.z+road.tangentX*x)
    paint.setHex(tint)
    rgb.push(paint.r,paint.g,paint.b)
    uv.push(band<0 ? -1 : s-start,band)
  }
  function strip(s:number,t:number,c:number,a:Section[],b:Section[],color:(j:number)=>number,inside=false) {
    for(let j=0;j<a.length-1;j++) {
      const tint=color(j)
      for(const k of [0,1,2,2,1,3]) {
        const n=j+k%2
        vertex(k<2?s:t,c,(k<2?a:b)[n],tint,inside?n:-1)
      }
    }
  }
  const inner = arch(boreRadius, warm ? 4.4 : 4.9)
  const lip = arch(7.15,warm ? 5.05 : 5.55)
  for(const c of [boreCentre,12.7]) {
    for(let s=start;s<end;s+=5) {
      strip(s,s+5,c,inner,inner,j=>{
        const i=Math.min(j,inner.length-2-j)
        return [0x292d30,0xffbe44,0xd6d3be,0x757773][i] ?? 0x484c50
      },true)
    }
    for(const s of [start,end]) {
      const front=s+(s===start ? -.7 : .7)
      strip(s,front,c,inner,lip,j=>j<4||j>=24 ? (j%2 ? 0xffc237 : 0x24272a) : 0xbcb5a4)
      const cap:Section[]=lip.map(([x,y])=>[x,y<5 ? y : 12])
      strip(front,front,c,lip,cap,j=>j%3===0 ? 0x716f68 : 0x858580)
    }
  }
  for (const s of [start,end]) {
    const dir=s===start ? 1 : -1
    const ledge:Section[]=[], slope:Section[]=[], crest:Section[]=[]
    for(let j=0;j<=24;j++){
      const x=-24+j*2
      ledge.push([x,Math.abs(x)>14 ? -2 : 11.9])
      slope.push([x,14+hash2(j,s)*5])
      crest.push([x,22+hash2(j+41,s)*9])
    }
    strip(s-.7*dir,s+2*dir,5.5,ledge,slope,j=>hash2(j,s)>.6 ? 0x454841 : 0x57584b)
    strip(s+2*dir,s+18*dir,5.5,slope,crest,j=>hash2(j,s)>.5 ? 0x3d552a : 0x293e22)
  }
  const g=new THREE.BufferGeometry()
  g.setAttribute("position",new THREE.Float32BufferAttribute(xyz,3))
  g.setAttribute("color",new THREE.Float32BufferAttribute(rgb,3))
  g.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2))
  const material=new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide})
  material.onBeforeCompile=shader=>{
    shader.vertexShader="varying vec2 lining;\n"+shader.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\n lining=uv;")
    shader.fragmentShader="varying vec2 lining;\n"+shader.fragmentShader.replace("#include <opaque_fragment>",`
      if(lining.x>=0.) {
        float wall=min(lining.y,28.-lining.y);
        float phase=abs(mod(lining.x,10.)-5.);
        float daylight=1.-smoothstep(0.,24.,min(lining.x,${end-start}. - lining.x));
        float socket=abs(wall-9.);
        float spread=exp(-.085*phase*phase-.055*socket*socket);
        vec3 lamp=${warm ? "vec3(1.,.68,.32)" : "vec3(.77,.9,1.)"};
        float joint=smoothstep(.018,.08,abs(mod(lining.x+2.5,5.)-2.5));
        float grain=fract(sin(dot(floor(lining*72.),vec2(12.9898,78.233)))*4375.);
        outgoingLight*= (.12+.11*grain+.5*daylight+spread*lamp)*(.62+.38*joint);
        outgoingLight+=lamp*(.065*spread+3.8*(1.-smoothstep(.1,.24,socket))*(1.-smoothstep(.91,1.12,phase)));
        if(wall<2. && wall>1.) outgoingLight+=vec3(.24,.085,.008);
      }
      #include <opaque_fragment>`)
  }
  material.customProgramCacheKey=()=>String(start)
  const mesh=new THREE.Mesh(g,material)
  mesh.userData.skipGtao=mesh.userData.mirrorHidden=true
  return mesh
}

export function portals(world:THREE.Group,path:RoadPath) {
  if(route.terrain!=="ghats") return
  tunnels.forEach(([a,b],i)=>world.add(lining(path,a,b,i===0)))
}
