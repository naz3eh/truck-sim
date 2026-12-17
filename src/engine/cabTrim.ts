import { driverHands } from "./driver"
import * as THREE from "three"
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js"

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
  group.add(trim.mesh())
  const cover = new PaintedParts()
  for (let i=0;i<64;i++) {
    const a = Math.PI*i/32
    cover.add(new THREE.TorusGeometry(.25,.0205,8,3,.095).rotateZ(a),i%8===0 ? cream : i%4===0 ? gold : 0x702127,0,0,0)
  }
  wheel.add(cover.mesh())
  return driverHands(wheel)
}
