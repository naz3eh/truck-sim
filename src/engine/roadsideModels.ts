import * as THREE from "three"
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js"

const tyre = 0x161719
const cream = 0xffecca

export class PaintedParts {
  private parts: THREE.BufferGeometry[] = []

  add(g: THREE.BufferGeometry, color: number, x: number, y: number, z: number) {
    const colors = new Float32Array(g.attributes.position.count * 3)
    const tint = new THREE.Color(color)
    for (let i = 0; i < colors.length; i += 3) tint.toArray(colors, i)
    g.setAttribute("color", new THREE.BufferAttribute(colors, 3))
    this.parts.push(g.translate(x, y, z))
  }

  box(color: number, w: number, h: number, d: number, x: number, y: number, z: number) {
    this.add(new THREE.BoxGeometry(w, h, d), color, x, y, z)
  }

  instances(count: number) {
    const mesh = new THREE.InstancedMesh(mergeGeometries(this.parts), new THREE.MeshStandardMaterial({ vertexColors: true }), count)
    mesh.frustumCulled = false
    mesh.userData.skipGtao = true
    mesh.userData.mirrorHidden = true
    mesh.count = 0
    return mesh
  }
}

export function shoulderVehicle(auto: boolean) {
  const parts = new PaintedParts()
  const wheel = (x: number, z: number) => parts.add(new THREE.CylinderGeometry(0.31, 0.31, 0.16, 12).rotateZ(Math.PI / 2), tyre, x, 0.31, z)
  wheel(0, auto ? -0.99 : -0.64)
  if (auto) {
    for (const side of [-1, 1]) {
      wheel(side * 0.62, 0.78)
      parts.box(0xf02d19, 0.15, 0.14, 0.05, side * 0.51, 0.75, 1.24)
      parts.box(tyre, 0.07, 0.8, 0.1, side * 0.57, 1.35, -0.81)
    }
    parts.box(tyre, 1.34, 0.71, 2.12, 0, 0.68, 0.16)
    parts.box(0xffbc05, 1.39, 0.24, 2.12, 0, 1.01, 0.16)
    parts.box(tyre, 1.36, 0.72, 0.33, 0, 1.42, 1.06)
    parts.box(0x4e6466, 0.97, 0.38, 0.05, 0, 1.45, 1.23)
    parts.box(0xffba00, 1.44, 0.27, 2.18, 0, 1.79, 0.16)
    parts.box(cream, 0.36, 0.12, 0.03, 0, 0.56, 1.23)
  } else {
    wheel(0, 0.64)
    parts.box(tyre, 0.36, 0.42, 1.47, 0, 0.6, 0)
    parts.box(0xe93019, 0.24, 0.13, 0.08, 0, 0.7, 0.76)
    for (const z of [-0.24, 0.26]) {
      parts.box(z < 0 ? 0x227eb8 : 0xe68024, 0.46, 0.58, 0.36, 0, 1.06, z)
      parts.add(new THREE.SphereGeometry(0.19, 8, 6), z < 0 ? tyre : 0x713f25, 0, 1.52, z)
      for (const x of [-0.22, 0.22]) parts.box(0x273347, 0.14, 0.52, 0.18, x, 0.6, z)
    }
  }
  return parts.instances(3)
}

export function livestock(goat = false) {
  const p = new PaintedParts()
  p.box(cream, 0.7, 0.74, 1.63, 0, 0.94, 0)
  p.box(0x894420, 0.72, 0.65, 0.65, 0, 1, 0.26)
  p.box(0x95532a, 0.46, 0.55, 0.57, 0, 1.32, -0.92)
  for (const x of [-0.23, 0.23]) {
    for (const z of [-0.61, 0.61]) p.box(cream, 0.15, 0.68, 0.15, x, 0.34, z)
    p.add(new THREE.CylinderGeometry(0.01, 0.065, goat ? 0.5 : 0.32, 5).rotateZ(-x * 2), tyre, x, 1.67, -0.83)
  }
  return p.instances(goat ? 5 : 3)
}

export function chaiStall() {
  const p = new PaintedParts()
  p.box(0x905433, 3.4, 2.38, 1.8, 0, 1.19, 0)
  p.box(0x939da0, 4, 0.14, 2.3, 0, 2.48, 0)
  p.box(0x0875cc, 4.6, 0.18, 2.4, 0, 2.33, 1.6)
  p.box(0x382119, 2.8, 1.1, 0.1, 0, 1.58, 0.92)
  p.box(0xf4ab43, 3.1, 0.13, 0.5, 0, 1, 1.16)
  p.box(0xbd874a, 1.95, 0.12, 0.82, 0, 0.46, 3.45)
  for (const side of [-1, 1]) {
    p.box(0x734226, 0.08, 2.36, 0.08, side * 2, 1.18, 2.65)
    p.box(0xd5301b, 0.53, 0.1, 0.52, side, 0.48, 2)
    p.box(0xd5301b, 0.53, 0.61, 0.08, side, 0.75, 1.76)
    for (const x of [-1, 1]) {
      p.box(0x644126, 0.09, 0.46, 0.09, x * 0.91, 0.23, 3.45 + side * 0.35)
      for (const z of [-0.2, 0.2]) p.box(0xd5301b, 0.07, 0.48, 0.07, side + x * 0.2, 0.24, 2 + z)
    }
  }
  return p.instances(3)
}
