import { portals, verge } from "./landmarks"
import * as THREE from "three"
import type { RoadPath } from "@/sim/road"
import { hash2, mulberry32 } from "@/sim/random"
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
function settlement(index: number) {
  const row = new PaintedParts()
  const random = mulberry32(index + 9048)
  const walls = route.script==="hi" ? [0xe1ad75,0xce8155,0xcd9984] : route.script==="kn" ? [0x71b7a2,0xd6b27a,0xb1a8cf] : [0xd89771,0x72b9ad,0xe3af62,0xcd8b93,0x849bbd,0xeabf93]
  const trim = [0x953a32,0x38625c,0x634447,0x985921]
  let z = 0
  const count = 3 + Math.floor(random()*3)
  for (let i=0;i<count;i++) {
    const h = 3 * (1 + Math.floor(random()*3))
    const x = random()*4 - 2
    const depth = 8 + random()*3
    const wall = walls[Math.floor(random()*walls.length)]
    const accent = trim[Math.floor(random()*trim.length)]
    const balcony = random() > .45
    row.box(8,h+3,depth,wall,x,h/2-1.5,z)
    for (let y=0;y<=h;y+=3) {
      row.box(8.5,.22,depth+.55,accent,x,y,z)
      if (y===h) break
      for (let j=-1;j<=1;j++) {
        const window = random()>.7 ? 0x657473 : 0x263944
        const offset = z+j*depth*.31
        row.box(.18,1.7,1.76,0xffecd1,x+4,y+1.6,offset)
        row.box(.2,1.4,1.44,window,x+4.02,y+1.6,offset)
        row.box(1.46,1.4,.16,window,x+j*2.6,y+1.6,z+depth/2)
        row.box(.24,1.45,.072,accent,x+4.04,y+1.6,offset)
      }
      if (balcony && y>0) {
        row.box(1.3,.2,depth,0xded4ba,x+4.6,y,z)
        row.box(.13,.77,depth,wall,x+5.14,y+.42,z)
      } else {
        row.box(.86,.15,depth,accent,x+4.32,y+2.52,z)
      }
    }
    if (random()>.45) row.add(new THREE.CylinderGeometry(.77,.81,1.3,10),0x374450,x-1,h+.75,z)
    else row.box(3.4,1.6,3,wall,x-1,h+.8,z-1)
    z += depth + 4 + random()*7
  }
  return row.mesh()
}

export function expressway(world: THREE.Group, road: RoadPath) {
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
  const houses = settlement(0)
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
      const replacement = settlement(index)
      houses.geometry.dispose()
      houses.geometry = replacement.geometry
      replacement.material.dispose()
      paintBoard(canvas, gate)
      map.needsUpdate = true
    }
    place(gantry,gate,0)
    place(houses,gate + (index ? 17+hash2(index,27)*32 : 4), -24-hash2(index,22)*4)
    gantry.visible = gate-s < 350
    houses.visible = gantry.visible && (gate >= end || (index%4 !== 2 && Math.abs(gate-end/2)>100))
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
