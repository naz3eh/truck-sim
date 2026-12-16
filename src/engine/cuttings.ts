import * as THREE from "three"
import type { RoadPath } from "@/sim/road"
import { hash2 } from "@/sim/random"
import { route } from "./routes"
import { terrainOffset, ridgeHeight } from "./terrainHeight"

// One recycled strip per pair of verges. Shared profile samples keep adjoining
// ledges continuous even when the visible interval moves by one section.
export function cuttings(world:THREE.Group, path:RoadPath) {
  const basalt=route.terrain==="ghats"
  const beds=basalt ? [0x494940,0x373b39,0x54544a,0x323535] : [0x915d43,0xad7956,0x80563b,0xb48463]
  const count=90, layers=8, capacity=count*2*layers*6
  const geometry=new THREE.BufferGeometry()
  const points=new THREE.BufferAttribute(new Float32Array(capacity*3),3)
  const colors=new THREE.BufferAttribute(new Float32Array(capacity*3),3)
  geometry.setAttribute("position",points)
  geometry.setAttribute("color",colors)
  const material=new THREE.MeshStandardMaterial({vertexColors:true,flatShading:true,side:THREE.DoubleSide,roughness:.94})
  // Sample the unshifted mesh position so fissures stay fixed when the
  // renderer rebases its origin and when the strip is recycled.
  material.onBeforeCompile = shader => {
    shader.vertexShader = "varying vec3 stone;\n"+shader.vertexShader.replace(
      "#include <begin_vertex>", "#include <begin_vertex>\n stone=position;"
    )
    shader.fragmentShader = `
      varying vec3 stone;
      float grain(vec2 p) {
        vec3 q=fract(vec3(p.xyx)*.1031);
        q+=dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      float weathering(vec2 p) {
        vec2 i=floor(p),f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(grain(i),grain(i+vec2(1,0)),f.x),
                   mix(grain(i+vec2(0,1)),grain(i+1.),f.x),f.y);
      }
    `+shader.fragmentShader.replace("#include <color_fragment>",`
      #include <color_fragment>
      vec2 rock=vec2(stone.z+stone.x*.37,stone.y);
      float warp=weathering(rock*.52)+.3*weathering(rock*2.6);
      float bed=fract(rock.y*1.3+rock.x*.055+warp*.65);
      float seam=smoothstep(.0,.12,min(bed,1.-bed));
      float stain=weathering(rock*vec2(1.6,.25));
      float mottling=weathering(rock*5.)+.45*weathering(rock*19.);
      float fade=1.-smoothstep(60.,180.,length(vViewPosition));
      diffuseColor.rgb*=mix(1.,(.48+.32*mottling+.43*stain)*(.6+.4*seam),fade);
    `)
  }
  const face=new THREE.Mesh(geometry,material)
  face.frustumCulled=false
  face.userData.skipGtao=face.userData.mirrorHidden=true
  world.add(face)
  const tint=new THREE.Color()
  const profiles=Array.from({length:2},()=>Array.from({length:layers+1},()=>new THREE.Vector3()))
  function section(i:number,side:number) {
    const s=i*4
    const offset=(basalt ? 11 : 24)+3*Math.sin(s*.035+side)+hash2(i,side)*2
    const x=(side===1 ? 19 : -8)+side*offset
    const road=path.sample(s)
    const y=road.y+road.banking*x+terrainOffset(s,x)+ridgeHeight(s,x)-2.5
    const taper=THREE.MathUtils.smoothstep(Math.sin(s*.018+side*1.7)+.45*Math.sin(s*.054),-.85,-.31)
    const height=taper*(basalt ? 13 : 8)*(1+.32*Math.sin(s*.041+side)+.22*Math.sin(s*.107)+.18*hash2(i,24))
    const profile=profiles[i&1]
    for(let j=0;j<=layers;j++){
      const ledge=j%2===0
      const drift=j*.68+(ledge ? .8 : -.5)+hash2(i,17*j+side)*.85
      const lateral=x+side*drift
      const up=(Math.floor(j/2)+(ledge ? 0 : .87))/4
      profile[j].set(road.x-road.tangentZ*lateral,y+height*up,road.z+road.tangentX*lateral+hash2(i,j)*.55)
    }
    return profile
  }
  let last=-Infinity
  return (s:number)=>{
    const start=Math.floor(s/12)*3-12
    if(start===last) return
    last=start
    let used=0
    for(const side of [-1,1]){
      let a=section(start,side)
      for(let i=start+1;i<=start+count;i++){
        const b=section(i,side)
        const at=i*4
        const gap=Math.sin(at*.018+side*1.7)+.45*Math.sin(at*.054)
        if(at>(basalt ? 1850 : 2400) && at<(basalt ? 5660 : 16200) && gap>-.86) {
          for(let j=0;j<layers;j++){
            const moss=basalt && (j===7 || (j%2 && hash2(i,j)>.54))
            tint.setHex(moss ? 0x415328 : beds[Math.floor(j/2)])
            tint.multiplyScalar((.72+hash2(i,j+side)*.51)*(j%2 ? 1 : .82))
            for(const k of [0,1,2,2,1,3]){
              const v=(k<2?a:b)[j+k%2]
              points.setXYZ(used,v.x,v.y,v.z)
              colors.setXYZ(used++,tint.r,tint.g,tint.b)
            }
          }
        }
        a=b
      }
    }
    geometry.setDrawRange(0,used)
    face.visible=used>0
    points.needsUpdate=colors.needsUpdate=true
  }
}
