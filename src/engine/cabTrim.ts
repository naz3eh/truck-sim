import { driverHands } from "./driver"
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js"
import * as THREE from "three"
import { mergeGeometries, mergeVertices } from "three/addons/utils/BufferGeometryUtils.js"

export class PaintedParts {
  private parts: THREE.BufferGeometry[] = []

  add(shape: THREE.BufferGeometry, tint: number, x: number, y: number, z: number) {
    const color = new THREE.Color(tint)
    const count = shape.attributes.position.count
    const rgb = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) color.toArray(rgb, i * 3)
    shape.setAttribute("color", new THREE.BufferAttribute(rgb, 3))
    this.parts.push(shape.translate(x, y, z))
  }

  box(w: number, h: number, d: number, color: number, x: number, y: number, z: number) {
    this.add(new THREE.BoxGeometry(w,h,d), color,x,y,z)
  }

  mesh() {
    const mesh = new THREE.Mesh(mergeGeometries(this.parts), new THREE.MeshStandardMaterial({vertexColors:true, roughness:.86}))
    mesh.userData.skipGtao = true
    mesh.userData.mirrorHidden = true
    return mesh
  }
}

export function decorateCab(group: THREE.Group, wheel: THREE.Group) {
  const trim = new PaintedParts()
  const red = 0x912631, gold = 0xecaf47, cream = 0xffe3aa
  trim.box(3.6,.19,.055,red,.25,2.97,-1.32)
  trim.box(3.6,.013,.06,gold,.25,2.88,-1.32)
  for (let i = 0; i < 43; i++) {
    const x = -1.45 + i*.08
    trim.add(new THREE.BoxGeometry(.046,.046,.009).rotateZ(Math.PI/4),i%2 ? cream : gold,x,2.922,-1.285)
    trim.add(new THREE.BoxGeometry(.023,.023,.01).rotateZ(Math.PI/4),0x591b36,x,2.922,-1.28)
    const y = 2.867 - .13*Math.sin(Math.PI*(i%14)/14)
    trim.add(new THREE.SphereGeometry(.044,9,6),i%4 ? 0xff9112 : 0xffcb22,x,y,-1.29)
    trim.add(new THREE.SphereGeometry(.028,8,5),i%2 ? 0xd94d16 : 0xffbd11,x+.036,y-.013,-1.268)
  }
  // Pleated side cloth and a blue fabric rim around the mirror.
  for (let i=0;i<6;i++) trim.box(.026,1.38,.055,i%2 ? red : 0x551621,1.77+i*.025,2.47,-1.18)
  trim.add(new THREE.BoxGeometry(.414,.305,.033).rotateY(-.28),0x275789,1.72,2,-1.673)
  for (let i=0;i<10;i++) trim.add(new THREE.SphereGeometry(.011,6,4),cream,1.54+.039*i,1.85,-1.69+i*.011)
  // Small caged fan on the left end of the dashboard.
  const steel = 0x50585b
  trim.box(.2,.035,.12,steel,-.64,1.708,-1)
  trim.box(.032,.22,.032,steel,-.64,1.8,-1)
  for (let i=0;i<5;i++) {
    const a = i*Math.PI*2/5
    trim.add(new THREE.SphereGeometry(.039,8,5).scale(1,1.72,.25).rotateZ(a),0x345c69,-.64-.076*Math.sin(a),1.91+.076*Math.cos(a),-.985)
    trim.add(new THREE.TorusGeometry(.04+i*.027,.003,4,28),steel,-.64,1.91,-.96)
    trim.add(new THREE.BoxGeometry(.005,.29,.005).rotateZ(a),steel,-.64,1.91,-.955)
  }
  trim.add(new THREE.SphereGeometry(.034,10,7),gold,-.64,1.91,-.95)
  // Raised bezels, rolled dash edging and recessed demister vents share the trim draw.
  for (const x of [.281,.656]) {
    trim.add(new THREE.TorusGeometry(.166,.009,8,48),0x171815,x,1.66,-.816)
    trim.add(new THREE.TorusGeometry(.162,.003,6,48),0xb0a589,x,1.66,-.808)
  }
  for (const x of [.064,.876]) {
    trim.box(.027,.36,.15,0x232121,x,1.672,-.90)
    for (const y of [1.54,1.805]) {
      trim.add(new THREE.CylinderGeometry(.006,.006,.005,8).rotateX(Math.PI/2),steel,x,y,-.821)
    }
  }
  trim.add(new THREE.CylinderGeometry(.019,.019,.84,12).rotateZ(Math.PI/2),0x262322,.47,1.86,-.798)
  trim.box(.82,.004,.009,0x977e5e,.47,1.855,-.779)
  for (const x of [-.13,1.04]) {
    trim.box(.24,.006,.105,0x141312,x,1.698,-1.065)
    for (let i=-2;i<=2;i++) trim.box(.232,.008,.007,steel,x,1.704,-1.065+i*.019)
  }
  // The glovebox surround, door card and dash controls share the cab trim buffer.
  const leather = 0x382e27, edge = 0x151516
  const pad = (w:number,h:number,d:number,tint:number,x:number,y:number,z:number) =>
    trim.add(mergeVertices(new RoundedBoxGeometry(w,h,d,1,Math.min(.025,d*.45))),tint,x,y,z)
  pad(.526,.265,.053,edge,-.89,1.315,-.82)
  pad(.505,.244,.056,leather,-.89,1.315,-.813)
  pad(.145,.048,.023,edge,-.89,1.39,-.78)
  trim.box(.116,.012,.018,0x999380,-.89,1.398,-.765)
  for (const x of [-1.06,-.72]) trim.box(.083,.022,.024,steel,x,1.2,-.78)
  for (const side of [-1,1]) {
    const x = side*1.165
    pad(.052,.44,1.32,leather,x,1.31,-.11)
    pad(.13,.073,.65,edge,x*.958,1.27,-.21)
    trim.box(.039,.024,.184,0x998e7d,x*.968,1.45,-.44)
    for(let j=0;j<5;j++) trim.box(.016,.011,.31,edge,x*.974,1.34+j*.029,-.1)
  }
  for (let i=0;i<3;i++) {
    const x = .762+i*.084
    trim.add(new THREE.CylinderGeometry(.034,.04,.043,16).rotateX(Math.PI/2),edge,x,1.32,-.82)
    trim.add(new THREE.CylinderGeometry(.026,.029,.036,16).rotateX(Math.PI/2),steel,x,1.32,-.79)
    trim.box(.004,.017,.003,cream,x,1.334,-.77)
  }
  // Bellows around the shifter narrow toward the shaft.
  for (let i=0;i<5;i++) {
    const r = .129-i*.015
    trim.add(new THREE.CylinderGeometry(r-.023,r,.033,16),edge,-.04,.78+i*.03,-.34)
  }
  for (const side of [-1,1]) {
    trim.add(new THREE.CylinderGeometry(.009,.009,.28,10).rotateZ(Math.PI/2),edge,.38+side*.19,1.555,-.655)
    trim.add(new THREE.CylinderGeometry(.019,.019,.095,10).rotateZ(Math.PI/2),steel,.38+side*.32,1.555,-.655)
  }
  group.add(trim.mesh())
  const cover = new PaintedParts()
  for (let i=0;i<64;i++) {
    const a = Math.PI*i/32
    cover.add(new THREE.TorusGeometry(.25,.0205,8,3,.095).rotateZ(a),i%8===0 ? cream : i%4===0 ? gold : 0x702127,0,0,0)
  }
  // Horn cap and grip stitches stay in wheel space while steering.
  cover.add(new THREE.CylinderGeometry(.074,.081,.029,32).rotateX(Math.PI/2),edge,0,0,.025)
  cover.add(new THREE.TorusGeometry(.069,.003,6,40),0x998e7d,0,0,.04)
  cover.add(new THREE.CylinderGeometry(.036,.04,.008,24).rotateX(Math.PI/2),0x752225,0,0,.042)
  for (const y of [-.012,0,.012]) cover.box(.052-1.1*Math.abs(y),.005,.004,gold,0,y,.047)
  for (let i=0;i<112;i++) {
    const a = i*Math.PI/56
    cover.add(new THREE.BoxGeometry(.0025,.009,.003).rotateZ(a+.32),0xd29563,
      .237*Math.cos(a),.237*Math.sin(a),.0157)
  }
  wheel.add(cover.mesh())
  return driverHands(wheel)
}
