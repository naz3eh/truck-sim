import * as THREE from "three"
import { terrainOffset, ridgeHeight } from "./terrainHeight"
import { hash2 } from "@/sim/random"
import type { RoadPath } from "@/sim/road"
import { cuttings } from "./cuttings"
import { route, lengthMetres } from "./routes"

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

// Group the cane into seeded plots with gaps between harvests.
export function verge(world: THREE.Group, path: RoadPath) {
  if (route.terrain !== "fields") return cuttings(world,path)
  const shape = caneClump()
  const batch = new THREE.InstancedMesh(shape, new THREE.MeshStandardMaterial({roughness:.96,flatShading:true,side:THREE.DoubleSide}), 480)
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
      if (i<20 || i*12>lengthMetres(route)-175) continue
      for(const side of [-1,1]) {
        if (hash2(Math.floor(i/4),side*31)<.22) continue
        for(let j=0;j<8;j++){
          const seed = side*(8*i+j)
          const at = 12*i+j*1.5
          const road = path.sample(at)
          const offset = 6+hash2(Math.floor(i/3),side)*8
          const x = (side<0 ? -8 : 19)+side*offset
          const y = terrainOffset(at,x)+ridgeHeight(at,x)
          pose.position.set(road.x-road.tangentZ*x,road.y+y+Math.sin(road.banking)*x,road.z+road.tangentX*x)
          const h = hash2(seed,8)
          const cane = hash2(Math.floor(i/3),side)>.62
          pose.scale.set(2.6,(cane ? 1.6 : .58)+h*.55,2.1)
          pose.rotation.set(0,h,.18-h*.36)
          tint.setHex(cane ? 0x54852c : 0x91b629)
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
