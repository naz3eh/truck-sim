import * as THREE from "three"
import { hash2 } from "@/sim/random"
import type { RoadPath } from "@/sim/road"
import { PaintedParts } from "./cabTrim"
import { route, tunnels } from "./routes"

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
    }
    const mesh = parts.mesh()
    mesh.receiveShadow = true
    world.add(mesh)
  }
}
