import * as THREE from "three"
import { mergeGeometries, mergeVertices } from "three/addons/utils/BufferGeometryUtils.js"
import type { QualityTier } from "@/config"
import { hash2 } from "@/sim/random"
import type { RoadPath } from "@/sim/road"
import { ridgeHeight, terrainOffset } from "./terrainHeight"
import { route, insideTunnel } from "./routes"
import { weatherMap } from "./weatherMap"
import { applySway } from "./wind"

const dryTint = new THREE.Color(1,.69,.52)
const greens = [0x4a6b2a, 0x3d5f2b, 0x587a30]

function tree(palm: boolean, banyan = false, paint = false) {
  const pieces: THREE.BufferGeometry[] = []
  function add(g: THREE.BufferGeometry, color: number, foliage = false) {
    g.deleteAttribute("uv")
    g.deleteAttribute("normal")
    const part = mergeVertices(g)
    const pos = part.attributes.position
    const colors = new Float32Array(pos.count * 3)
    const tint = new THREE.Color(color)
    for (let i = 0; i < pos.count; i++) {
      if (foliage && !palm) {
        const jitter = hash2(i, color) - .5
        pos.setXYZ(i, pos.getX(i) + jitter * .82, pos.getY(i) + (hash2(i, 43) - .5) * .95, pos.getZ(i) + jitter * .48)
      }
      const h = pos.getY(i)
      const value = foliage ? THREE.MathUtils.clamp(0.65 + (h - 3) * 0.16, 0.65, 1.2) * (0.61 + 0.43 * hash2(i, 82)) : 1
      tint.clone().multiplyScalar(value).toArray(colors, i * 3)
    }
    part.setAttribute("color", new THREE.BufferAttribute(colors, 3))
    if (palm) {
      const cross = new Float32Array(pos.count)
      if (foliage) {
        // Signed distance across the frond interpolates to zero along its spine.
        const a = (pieces.length - 1) * 2.4
        for (let i=0; i<pos.count; i++) cross[i] = (pos.getX(i)-1.4)*Math.sin(a) + pos.getZ(i)*Math.cos(a)
      }
      part.setAttribute("bladeOffset", new THREE.BufferAttribute(cross, 1))
    }
    pieces.push(part)
    g.dispose()
  }
  const radius = banyan ? 0.83 : 0.5
  if (palm) {
    const stem = new THREE.CylinderGeometry(0.15, 0.34, 11, 8, 6).translate(0, 5.5, 0)
    const p = stem.attributes.position
    for (let i = 0; i < p.count; i++) {
      const t = p.getY(i) / 11
      p.setX(i, p.getX(i) * (1 + 0.09 * Math.cos(t * 19)) + t * t * 1.4)
    }
    add(stem, 0x7a6a58)
    for (let i = 0; i < 11; i++) {
      const points: number[] = [], indices: number[] = []
      for (let j = 0; j <= 3; j++) {
        const t = j / 3
        for (const side of [-1, 1]) points.push(t * (3.8 + hash2(i, 1)), 1.8 * Math.sin(t * 3.5) - t * (i % 4), side * (0.03 + Math.sin(t * Math.PI) * 0.55))
        const n = j * 2
        if (j) indices.push(n - 2, n - 1, n, n, n - 1, n + 1)
      }
      const leaf = new THREE.BufferGeometry()
      leaf.setAttribute("position", new THREE.Float32BufferAttribute(points, 3))
      leaf.setIndex(indices)
      add(leaf.rotateY(i * 2.4).translate(1.4, 11, 0), i % 2 ? 0x3f7a2e : 0x6a8f3a)
    }
  } else {
    const wood = 0x675744
    const start = paint ? 1.25 : -0.45
    if (paint) {
      add(new THREE.CylinderGeometry(radius, radius * 1.2, 1.55, 10).translate(0, 0.325, 0), 0xf6f3df)
      add(new THREE.CylinderGeometry(radius, radius, 0.15, 10).translate(0, 1.175, 0), 0x171716)
    }
    add(new THREE.CylinderGeometry(radius * 0.65, radius, 3.6 - start, 10).translate(0, (start + 3.6) / 2, 0), wood)
    for (let i = 0; i < 5; i++) {
      const angle = i * Math.PI * 0.4
      add(new THREE.CylinderGeometry(0.09, 0.26, 3, 6).translate(0, 1.5, 0).rotateZ(0.91).rotateY(angle).translate(0, 2.7, 0), wood)
      if (banyan) {
        add(new THREE.CylinderGeometry(0.08, 0.08, 6, 5).translate(-4.1, 2.55, 0).rotateY(angle), wood)
        add(new THREE.CylinderGeometry(0.1, 0.48, 3, 5).rotateZ(0.28).translate(0.75, 1.1, 0).rotateY(angle), wood)
      }
    }
    for (let i = 0; i < 7; i++) {
      const angle = i * Math.PI / 3, ring = i ? 2.1 + hash2(i,51)*1.6 : 0
      const lobe = new THREE.IcosahedronGeometry(2.65 + hash2(i, 23) * 0.6, 2)
      lobe.scale(.8 + hash2(i,41)*.47, .4 + hash2(i,48)*.32, 1).translate(Math.cos(angle) * ring, i ? 4.8 + hash2(i, 5) : 6.4, Math.sin(angle) * ring)
      if (banyan) lobe.scale(1.38, 1.15, 1.38)
      add(lobe, greens[i % 3], true)
    }
  }
  const geometry = mergeGeometries(pieces)
  geometry.computeVertexNormals()
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: palm ? THREE.DoubleSide : THREE.FrontSide })
  applySway(material)
  const sway = material.onBeforeCompile
  if (palm) {
    material.onBeforeCompile = (shader, renderer) => {
      sway.call(material, shader, renderer)
      shader.vertexShader = "attribute float bladeOffset; varying vec3 frond;\n" + shader.vertexShader.replace("#include <begin_vertex>", `
        #include <begin_vertex>
        frond = vec3(position.x-1.4, bladeOffset, position.z);`)
      shader.fragmentShader = "varying vec3 frond;\n" + shader.fragmentShader.replace("#include <color_fragment>", `
        #include <color_fragment>
        float r = length(frond.xz);
        float blade = sin(r*37. - abs(frond.y)*13.);
        if (abs(frond.y) > .03 && vViewPosition.z < 75.) {
          if (blade < -.94 + abs(frond.y)) discard;
          diffuseColor.rgb *= .86 + blade*.32;
        }`)
    }
  } else {
    material.onBeforeCompile = (shader, renderer) => {
      sway.call(material, shader, renderer)
      shader.vertexShader = "varying vec3 leaf;\n" + shader.vertexShader.replace("#include <project_vertex>", `
        leaf = position;
        #include <project_vertex>`)
      shader.uniforms.patina = { value: weatherMap }
      shader.fragmentShader = "uniform sampler2D patina; varying vec3 leaf;\n" + shader.fragmentShader.replace("#include <normal_fragment_maps>", `
        vec2 canopy = vec2(leaf.x+leaf.z*.73,leaf.y-leaf.z*.62);
        vec2 grain = texture2D(patina,canopy*.088).ba-.5;
        vec3 cluster = sin(leaf * 13. + 3. * sin(leaf.yzx * 7.) + grain.x*7.) * cos(leaf.zxy * 19.);
        cluster = cluster*.58 + vec3(grain.x,grain.y,grain.x-grain.y)*1.9;
        float mask = smoothstep(3.1, 4., leaf.y) * (1. - smoothstep(36., 95., vViewPosition.z));
        float fleck = dot(cluster,vec3(.43,.35,.22));
        float rim = 1.-abs(dot(normal,normalize(vViewPosition)));
        if (mask*rim > .35 && fleck < -.55 + rim*.39) discard;
        normal = normalize(normal + mat3(viewMatrix) * cluster * mask * .31);
        diffuseColor.rgb *= 1. + mask * (.62 * fleck - .17);`)
    }
  }
  return new THREE.InstancedMesh(geometry, material, 64)
}

function cards() {
  const canvas = document.createElement("canvas")
  canvas.width = canvas.height = 128
  const ctx = canvas.getContext("2d")!
  ctx.fillStyle = "#655445"
  ctx.fillRect(60, 68, 8, 60)
  for (let i = 0; i < 48; i++) {
    const x = hash2(i, 4) - 0.5
    ctx.fillStyle = "#" + greens[i % 3].toString(16)
    ctx.beginPath()
    ctx.ellipse(64 + x * 88, 62 - i + x * x * 100, 19, 14, 0, 0, Math.PI * 2)
    ctx.fill()
  }
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  const material = new THREE.MeshLambertMaterial({ map, alphaTest: 0.34 })
  material.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader.replace("#include <project_vertex>", `
      vec4 mvPosition = modelViewMatrix * instanceMatrix[3];
      mvPosition.xy += position.xy * vec2(instanceMatrix[0].x, instanceMatrix[1].y);
      gl_Position = projectionMatrix * mvPosition;`)
  }
  return new THREE.InstancedMesh(new THREE.PlaneGeometry(11, 8).translate(0, 4, 0), material, 256)
}

export class RoadTrees {
  readonly neem = tree(false)
  readonly painted = tree(false, false, true)
  readonly banyan = tree(false, true)
  readonly palm = tree(true)
  readonly far = cards()
  readonly meshes = [this.neem, this.painted, this.banyan, this.palm, this.far]
  private readonly tint = new THREE.Color()
  private readonly dummy = new THREE.Object3D()
  tier: QualityTier = "high"

  constructor() {
    for (const m of this.meshes) {
      m.frustumCulled = false
      m.userData.skipGtao = m === this.far
      m.userData.mirrorHidden = m === this.far
      m.receiveShadow = m !== this.far
    }
  }

  update(road: RoadPath, player: number) {
    for (const mesh of this.meshes) {
      mesh.count = 0
      mesh.castShadow = mesh !== this.far && this.tier === "high"
    }
    const limit = this.tier === "high" ? 120 : this.tier === "medium" ? 70 : 0
    const plant = (s: number, x: number, type: THREE.InstancedMesh) => {
      if (insideTunnel(s)) return
      if (s < player - 40 || s > player + 960) return
      if (s > 2900 && Math.abs((s + 1500) % 3000 - 1500) < 85) return
      const sample = road.sample(s)
      const mesh = type===this.palm && route.script==="kn" && s-player<180 ? type : Math.hypot(s - player, x) > limit ? this.far : type
      const d = this.dummy
      d.position.set(sample.x - sample.tangentZ * x, sample.y + terrainOffset(s, x) + ridgeHeight(s,x) + Math.sin(sample.banking) * x, sample.z + sample.tangentX * x)
      d.rotation.y = mesh === this.far ? 0 : hash2(s, x) * 6.28
      const width = .72 + hash2(x, s)*.46
      d.scale.set(width, .72 + hash2(s, 94)*.66, width*(.84 + hash2(s, 39)*.28))
      if (route.script==="hi") d.scale.multiplyScalar(.85-Math.max(0,s)*.000011)
      const tone = hash2(s, 91)
      this.tint.setRGB(.54+tone*.52, .68+tone*.32, .64+hash2(s, 85)*.36)
      if (route.script==="hi") this.tint.multiply(dryTint)
      if (route.script==="kn" && type===this.palm) d.scale.y=.73+hash2(s,42)*.27
      mesh.setColorAt(mesh.count, this.tint)
      d.updateMatrix()
      mesh.setMatrixAt(mesh.count++, d.matrix)
    }
    for (let i = Math.floor((player - 80) / 24); i * 24 < player + 960; i++) {
      const x = 12 + hash2(i, 2) * 5
      const species = hash2(i, 31)
      if (route.script==="kn") {
        const grove = Math.floor(i/5)
        if (hash2(i,81)>.13) plant(i*24+hash2(i,7)*6, -13-hash2(grove,22)*6, this.palm)
        if (hash2(i,82)>.16) plant(i*24+9+hash2(i,10)*6, 25+hash2(grove,24)*8, this.palm)
        continue
      }
      if (route.script==="hi") {
        if (species>.36) plant(i*24+hash2(i,46)*15,species>.65 ? -x : 24+hash2(i,8)*7,this.neem)
        continue
      }
      if (i>70 && i<270) {
        plant(24*i+9,-21,this.neem)
        plant(24*i+15,34,this.banyan)
      }
      if (species>.1) plant(24*i + hash2(i,5)*19, -x, species>.83 ? this.palm : x<14 ? this.painted : this.neem)
      plant(24*i + hash2(i,6)*20, 26+hash2(i,7)*16, hash2(i,46)>.74 ? this.palm : this.neem)
    }
    for (let i = Math.floor((player - 120) / 400); i * 400 < player + 960; i++) {
      if (route.script!=="hi") for (let j = 0; j < 4; j++) plant(i * 400 + 33 + j * 9, -32 - hash2(i, j) * 9, this.palm)
    }
    for (let i = Math.floor((player - 1100) / 1200); i * 1200 < player + 960; i++) {
      const dhaba = i * 1200 + 520 + hash2(i, 77) * 520
      if (route.script!=="hi") for (let j = 0; j < 3; j++) plant(dhaba + 13 + j * 6, -25 - hash2(i, j) * 6, this.palm)
    }
    for (let i = Math.floor((player - 200) / 600); i * 600 < player + 960; i++) plant(i * 600 + 96, 29, this.banyan)
    for (const m of this.meshes) {
      m.instanceMatrix.needsUpdate = true
      if (m.instanceColor) m.instanceColor.needsUpdate = true
    }
  }
}
