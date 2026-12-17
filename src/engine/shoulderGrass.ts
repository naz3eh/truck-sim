import * as THREE from "three"
import type { RoadPath } from "@/sim/road"
import { hash2 } from "@/sim/random"
import { insideTunnel, route } from "./routes"
import { ridgeHeight, terrainOffset } from "./terrainHeight"

// A single instanced strip. Quantise placement to road stations so the plants
// stay rooted as the truck moves and the world origin shifts.
export function shoulderGrass(world: THREE.Group, path: RoadPath) {
  const vertices: number[] = [], colours: number[] = []
  for (let i=0;i<18;i++) {
    const x = hash2(i,80) - .5
    const z = hash2(i,48) - .5
    const h = .25 + hash2(i,64)*.62
    vertices.push(x,-.12,z, x+.065,-.12,z+.035, x*1.5+.12,h,z*1.38)
    colours.push(.19,.16,.13, .32,.25,.14, 1,.96,.73)
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute("position",new THREE.Float32BufferAttribute(vertices,3))
  geometry.setAttribute("color",new THREE.Float32BufferAttribute(colours,3))
  const material = new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide})
  const grass = new THREE.InstancedMesh(geometry,material,256)
  grass.frustumCulled = false
  grass.userData.skipGtao = grass.userData.mirrorHidden = true
  world.add(grass)
  const pose = new THREE.Object3D()
  const tint = new THREE.Color()
  const dry = route.terrain === "ridge"
  let last = -Infinity
  return (distance:number, light:number, enabled:boolean) => {
    grass.visible = enabled
    if (!enabled) return
    material.color.setScalar(.015+.7*light)
    const start = Math.floor(distance/3)
    if (last === start) return
    last = start
    let n = 0
    for (let i=start-6;i<start+58;i++) {
      const s = i*3
      if (insideTunnel(s)) continue
      const road = path.sample(s)
      for (const side of [-1,1]) {
        if (hash2(Math.floor(i/3),side*14)<.24) continue
        for (let j=0;j<2;j++) {
          const seed = (i*2+j)*side
          const x = (side<0 ? -7.75 : 18.75) + side*(.6+hash2(seed,17)*2.8)
          const ground = terrainOffset(s,x)+ridgeHeight(s,x)+Math.sin(road.banking)*x
          pose.position.set(road.x-road.tangentZ*x,road.y+ground,road.z+road.tangentX*x+j*1.25)
          pose.rotation.y = hash2(seed,13)*6.28
          pose.scale.set(1.55,(dry ? .42 : .85)*(.38+hash2(seed,35)),1.8)
          pose.updateMatrix()
          grass.setMatrixAt(n,pose.matrix)
          tint.setHex(dry ? 0xd3994c : route.rain ? 0x728738 : 0x929b46)
          grass.setColorAt(n++,tint.multiplyScalar(.54+hash2(seed,37)*.69))
        }
      }
    }
    grass.count = n
    grass.instanceMatrix.needsUpdate = true
    if (grass.instanceColor) grass.instanceColor.needsUpdate = true
  }
}
