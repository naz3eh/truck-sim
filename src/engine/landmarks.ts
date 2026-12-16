import * as THREE from "three"
import { terrainOffset, ridgeHeight } from "./terrainHeight"
import { hash2 } from "@/sim/random"
import type { RoadPath } from "@/sim/road"
import { PaintedParts } from "./cabTrim"
import { route, tunnels, lengthMetres } from "./routes"

// Follow both the grade and the bend, overlapping the individual lining sections.
export function portals(world: THREE.Group, path: RoadPath) {
  if (route.terrain !== "ghats") return
  for (const [start,end] of tunnels) {
    const parts = new PaintedParts()
    for (let s=start;s<end;s+=10) {
      const a = path.sample(s+5)
      const yaw = Math.atan2(-a.tangentX,-a.tangentZ)
      function block(x:number,y:number,w:number,h:number,d:number,tint:number,tilt=0) {
        const shape = new THREE.BoxGeometry(w,h,d).rotateZ(tilt).rotateY(yaw)
        parts.add(shape,tint,a.x-a.tangentZ*x,a.y+y,a.z+a.tangentX*x)
      }
      block(5.5,12,34,4,10.7,0x363732)
      for (const side of [-1,1]) {
        const x = 5.5+side*15
        block(x,4,2,12,10.8,0x45443e)
        block(x-side*2,9,6,2,10.8,0x272a2a,side*.7)
        block(x-side*1.1,1,.16,.24,10,0xe3b744)
        block(x-side*5,9.6,.4,.5,4,0xffedbb)
        if (s===start || s===end-10) {
          for(let j=0;j<9;j++){
            block(x+side*(j+3),7,5,13+hash2(j,s)*12,13,0x5c5547,side*.25)
          }
        }
      }
      block(5,14.5,42,3+hash2(s,12)*3,12,0x42522a)
      for(let j=0;j<8;j++) {
        const shape = new THREE.SphereGeometry(1,5,4).scale(7,5+hash2(s,j)*7,10)
        parts.add(shape,j%3===0 ? 0x344422 : 0x465931,a.x-19+j*7,a.y+16,a.z)
      }
    }
    const mesh = parts.mesh()
    mesh.receiveShadow = true
    world.add(mesh)
  }
}

function caneClump() {
  const points: number[] = []
  for (let i=0; i<14; i++) {
    const x = hash2(i,10)-.5
    const z = hash2(i,7)-.5
    const h = .64+hash2(i,11)*.56
    points.push(x-.11,-.13,z, x+.11,-.13,z+.16, x*1.4,h,z*1.4)
  }
  const blades = new THREE.BufferGeometry()
  blades.setAttribute("position",new THREE.Float32BufferAttribute(points,3))
  blades.computeVertexNormals()
  return blades
}

// A single near-field pool follows the road. Fixed world indices keep every
// clump and outcrop in the same place as the leading edge advances.
export function verge(world: THREE.Group, path: RoadPath) {
  const fields = route.terrain === "fields"
  const ghats = route.terrain === "ghats"
  const shape = fields ? caneClump() : new THREE.IcosahedronGeometry(1)
  const batch = new THREE.InstancedMesh(shape, new THREE.MeshStandardMaterial({roughness:.96,flatShading:true,side:fields ? THREE.DoubleSide : THREE.FrontSide}), 480)
  batch.userData.skipGtao = batch.userData.mirrorHidden = true
  batch.frustumCulled = false
  world.add(batch)
  const pose = new THREE.Object3D()
  const tint = new THREE.Color()
  let last = -Infinity
  return (s:number) => {
    const start = Math.floor(s/12)
    if (start === last) return
    last = start
    let n=0
    for(let i=start-3;i<start+27;i++){
      if (fields && (i<20 || i*12>lengthMetres(route)-175)) continue
      if (!fields && (i*12 < (ghats ? 1850 : 2400) || i*12 > (ghats ? 5660 : 16200))) continue
      for(const side of [-1,1]) {
        for(let j=0;j<8;j++){
          const seed = side*(8*i+j)
          const at = 12*i+j*1.5
          const road = path.sample(at)
          const offset = fields ? 6+hash2(Math.floor(i/3),side)*8 : (ghats ? 11 : 28)+hash2(seed,2)*17
          const x = (side<0 ? -8 : 19)+side*offset
          const y = terrainOffset(at,x)+ridgeHeight(at,x)
          pose.position.set(road.x-road.tangentZ*x,road.y+y+Math.sin(road.banking)*x,road.z+road.tangentX*x)
          const h = hash2(seed,8)
          if(fields) {
            const cane = hash2(Math.floor(i/3),side)>.62
            pose.scale.set(2.6,(cane ? 1.6 : .58)+h*.55,2.1)
            pose.rotation.set(0,h,.18-h*.36)
            tint.setHex(cane ? 0x54852c : 0x91b629)
          } else {
            pose.scale.set(2+h*4,2+hash2(seed,5)*6,3+h*6)
            pose.rotation.set(.35*h,h*3,.42*h)
            tint.setHex(ghats ? (h>.54 ? 0x354b20 : 0x504c42) : (h>.42 ? 0x946044 : 0x755a4b))
          }
          pose.updateMatrix()
          batch.setMatrixAt(n,pose.matrix)
          batch.setColorAt(n++,tint.multiplyScalar(.75+h*.45))
        }
      }
    }
    batch.count = n
    batch.visible = n>0
    batch.instanceMatrix.needsUpdate = true
    if(batch.instanceColor) batch.instanceColor.needsUpdate = true
  }
}
