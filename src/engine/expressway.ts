import { neighbourhoods } from "./settlements"
import { portals } from "./tunnel"
import { verge } from "./landmarks"
import * as THREE from "three"
import type { RoadPath } from "@/sim/road"
import { hash2 } from "@/sim/random"
import { PaintedParts } from "./cabTrim"

import { route, tunnels, lengthMetres, remaining, boardFont, destination } from "./routes"

function paintBoard(canvas: HTMLCanvasElement, s: number) {
  const towns = route.towns
  const progress = Math.min(1,s/lengthMetres(route))
  const next = Math.min(towns.length-2, 1+Math.floor(progress*(towns.length-2)))
  const directions = progress >= .94 ? [destination()] : [towns[next-1], towns[next], destination()]
  canvas.width = 1024
  canvas.height = 192
  const ctx = canvas.getContext("2d")!
  ctx.textAlign = "center"
  for (const [i, [local, english]] of directions.entries()) {
    if (directions.length===1) {
      ctx.fillStyle="#006449"
      ctx.fillRect(0,0,1024,192)
      ctx.strokeStyle=ctx.fillStyle="#fffdf1"
      ctx.lineWidth=6
      ctx.strokeRect(6,6,1012,180)
      ctx.font=`700 75px "${boardFont()}", sans-serif`
      ctx.fillText(local,380,88,660)
      ctx.font="bold 74px sans-serif"
      ctx.fillText(english,380,166,660)
      ctx.fillText(Math.ceil(remaining(route,s))+" km",834,125,315)
      return
    }
    const x = i * 340
    const w = i === 2 ? 344 : 340
    ctx.fillStyle = "#006449"
    ctx.fillRect(x,0,w,192)
    ctx.strokeStyle = ctx.fillStyle = "#fffdf1"
    ctx.lineWidth = 4
    ctx.strokeRect(x+5,5,w-10,182)
    ctx.font = `700 55px "${boardFont()}", sans-serif`
    ctx.fillText(local,x+w*.5,72,w-22)
    ctx.font = "bold 49px sans-serif"
    ctx.fillText(english,x+w*.5,137,w-32)
    ctx.font = "bold 43px sans-serif"
    ctx.fillText(i===2 ? Math.ceil(remaining(route,s))+" km" : i ? "↑" : "←",x+w*.5,181)
  }
}

function boards() {
  const canvas = document.createElement("canvas")
  paintBoard(canvas, 0)
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 8
  const board = new THREE.Mesh(new THREE.PlaneGeometry(13.4,2.52), new THREE.MeshStandardMaterial({map,emissiveMap:map,emissive:0xffffff,emissiveIntensity:.18,roughness:.8}))
  board.position.set(-.9,7.35,.24)
  return { board, canvas, map }
}

// Combine a settlement into one draw and replace it while behind the cab.
export function expressway(world: THREE.Group, road: RoadPath, weather: THREE.Vector4) {
  const updateVerge = verge(world,road)
  portals(world,road)
  const gantry = new THREE.Group()
  const steel = new PaintedParts()
  for (const x of [-7.96,5.99]) {
    steel.box(.38,9,.38,0x667177,x,4,0)
    steel.box(.68,1.7,.68,0x8a8880,x,.33,0)
    for (let i=0;i<5;i++) steel.box(.41,.25,.41,i%2 ? 0x202226 : 0xf8c347,x,1.33+i*.25,0)
  }
  for (const h of [6.05,8.6]) steel.box(14.55,.19,.36,0x687277,-1,h,0)
  for (let i=0;i<12;i++) steel.add(new THREE.BoxGeometry(.09,2.86,.09).rotateZ(i%2 ? .43 : -.43),0x7b8284,-7.42+i*1.16,7.32,0)
  const { board, canvas, map } = boards()
  gantry.add(steel.mesh(), board)
  const village = neighbourhoods(weather)
  const { houses } = village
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
  let index = -1
  // Leave room for each existing rest stop and its approach signs.
  const position = (i: number) => {
    const candidate = i === 0 ? 61 : 61 + 620*i + Math.round(hash2(i,48)*200-100)
    const section = Math.floor(candidate / 1200)
    const stop = section*1200 + 520 + hash2(section,77)*520
    if (Math.abs(candidate - stop) >= 175) return candidate
    return stop + (candidate < stop ? -175 : 175)
  }
  const end = lengthMetres(route)
  const markers = [end/2+42,end]
  for (let i=0;position(i)<end;i++) {
    const s = position(i)
    if (route.rain && tunnels.some(([a,b])=>s>a-24 && s<b+40)) continue
    if (markers.every(m=>Math.abs(m-s)>230)) markers.push(s)
  }
  markers.sort((a,b)=>a-b)
  void document.fonts.load(`700 55px "${boardFont()}"`).then(()=>{index=-1})
  const update = (s: number) => {
    updateVerge(s)
    const next = markers.findIndex(m=>m>s-20)
    const gate = markers[next] ?? end
    if (index!==next) {
      index = next
      paintBoard(canvas, gate)
      map.needsUpdate = true
    }
    place(gantry,gate,0)
    gantry.visible = gate-s < 350
    const site = village.update(s)
    if (site && houses.visible) {
      place(houses,site.at,site.offset)
      if (site.far) houses.rotateY(Math.PI)
    }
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
    return gate
  }
  return { update, map }
}
