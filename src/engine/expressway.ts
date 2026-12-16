import * as THREE from "three"
import type { RoadPath } from "@/sim/road"
import { PaintedParts } from "./cabTrim"

function boards() {
  const canvas = document.createElement("canvas")
  canvas.width = 1024
  canvas.height = 192
  const ctx = canvas.getContext("2d")!
  ctx.textAlign = "center"
  for (const [i, [hindi, english]] of [["रोहतक", "Rohtak"], ["भिवानी", "Bhiwani 35"], ["टोल", "TOLL"]].entries()) {
    const x = i * 402
    const w = i === 2 ? 220 : 402
    ctx.fillStyle = i === 2 ? "#174388" : "#006449"
    ctx.fillRect(x,0,w,192)
    ctx.strokeStyle = ctx.fillStyle = "#fffdf1"
    ctx.lineWidth = 4
    ctx.strokeRect(x+5,5,w-10,182)
    ctx.font = 'bold 60px "Noto Sans Devanagari", sans-serif'
    ctx.fillText(hindi,x+w*.5,76)
    ctx.font = "bold 49px sans-serif"
    ctx.fillText(english,x+w*.5,137,w-32)
    ctx.font = "bold 43px sans-serif"
    ctx.fillText(["↑","↗","↑"][i],x+w*.5,175)
  }
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 8
  const board = new THREE.Mesh(new THREE.PlaneGeometry(13.4,2.52), new THREE.MeshStandardMaterial({map,emissiveMap:map,emissive:0xffffff,emissiveIntensity:.18,roughness:.8}))
  board.position.set(-.9,7.35,.24)
  return board
}

export function expressway(world: THREE.Group, road: RoadPath) {
  const gantry = new THREE.Group()
  const steel = new PaintedParts()
  for (const x of [-7.96,5.99]) {
    steel.box(.38,9,.38,0x667177,x,4,0)
    steel.box(.68,1.7,.68,0x8a8880,x,.33,0)
    for (let i=0;i<5;i++) steel.box(.41,.25,.41,i%2 ? 0x202226 : 0xf8c347,x,1.33+i*.25,0)
  }
  for (const h of [6.05,8.6]) steel.box(14.55,.19,.36,0x687277,-1,h,0)
  for (let i=0;i<12;i++) steel.add(new THREE.BoxGeometry(.09,2.86,.09).rotateZ(i%2 ? .43 : -.43),0x7b8284,-7.42+i*1.16,7.32,0)
  gantry.add(steel.mesh(),boards())
  const row = new PaintedParts()
  for (let i=0;i<5;i++) {
    const z = 13*i
    const h = i%2 ? 9 : 6
    row.box(8,h+2,10,[0xf6c6a2,0x9acbc2,0xe4bc85,0xe9c6cb,0xabbdd7][i],0,h/2-1,z)
    for (let y=0;y<=h;y+=3) {
      row.box(8.6,.22,10.6,0xac4436,0,y,z)
      if (y===h) break
      for (let j=-1;j<=1;j++) {
        row.box(.18,1.7,1.76,0xffecd1,4,y+1.6,z+j*3)
        row.box(.2,1.4,1.44,0x304153,4.02,y+1.6,z+j*3)
        row.box(1.46,1.4,.16,0x304153,j*2.6,y+1.6,z+5)
      }
      row.box(8.3,.16,.8,0xffe7c5,0,y+2.43,z+5.2)
    }
    row.add(new THREE.CylinderGeometry(.77,.81,1.3,10),0x374450,-1,h+.75,z)
  }
  const houses = row.mesh()
  const kerb = new THREE.InstancedMesh(new THREE.BoxGeometry(.38,.36,1.51),new THREE.MeshStandardMaterial({roughness:.74}),144)
  kerb.frustumCulled = false
  kerb.userData.skipGtao = true
  const pose = new THREE.Object3D()
  const colors = [new THREE.Color(0x24262b),new THREE.Color(0xf1ede3)]
  for (let i=0;i<144;i++) kerb.setColorAt(i,colors[i%2])
  world.add(gantry,houses,kerb)
  function place(object: THREE.Object3D, s: number, x: number, lift = 0) {
    const r = road.sample(s)
    object.position.set(r.x-r.tangentZ*x,r.y+Math.sin(r.banking)*x+lift,r.z+r.tangentX*x)
    object.rotation.set(0,Math.atan2(-r.tangentX,-r.tangentZ),r.banking)
  }
  let last = -Infinity
  return (s: number, gate: number) => {
    place(gantry,gate,0)
    place(houses,gate+11,-24)
    gantry.visible = houses.visible = gate-s < 350
    const start = Math.floor(s/3)*3-36
    if (start !== last) {
      for (let i=0;i<144;i++) {
        place(pose,start+i*1.5,5.57,.14)
        pose.updateMatrix()
        kerb.setMatrixAt(i,pose.matrix)
      }
      kerb.instanceMatrix.needsUpdate = true
      last = start
    }
  }
}
