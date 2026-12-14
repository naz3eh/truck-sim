import * as THREE from "three"
import type { RoadPath } from "@/sim/road"

const CHUNK_COUNT = 7
const CHUNK_LENGTH = 192
const ROWS = 17
const COLS = 14
const ROW_STEP = 12
const OFFSETS = [-36, -7.75, -5.25, -3.5, -1.75, 0, 1.75, 3.5, 5.25, 6.75, 8.25, 13.5, 18.75, 36]

function roadXToU(x: number): number {
  return (x + 36) / 72
}

function makeAsphaltFallbackTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas")
  canvas.width = 256
  canvas.height = 256
  const ctx = canvas.getContext("2d")
  if (ctx) {
    ctx.fillStyle = "#3d3f43"
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    for (let i = 0; i < 4500; i += 1) {
      const shade = 48 + Math.floor(Math.random() * 35)
      ctx.fillStyle = `rgba(${shade}, ${shade}, ${shade + 3}, 0.24)`
      ctx.fillRect(Math.random() * canvas.width, Math.random() * canvas.height, 1.4, 1.4)
    }
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.wrapS = THREE.RepeatWrapping
  texture.wrapT = THREE.RepeatWrapping
  texture.repeat.set(24, 16)
  texture.anisotropy = 4
  return texture
}

function makeTerrainFallbackTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas")
  canvas.width = 256
  canvas.height = 256
  const ctx = canvas.getContext("2d")
  if (ctx) {
    ctx.fillStyle = "#6b6046"
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    for (let i = 0; i < 3200; i += 1) {
      const r = 78 + Math.floor(Math.random() * 55)
      const g = 66 + Math.floor(Math.random() * 42)
      const b = 42 + Math.floor(Math.random() * 25)
      ctx.fillStyle = `rgba(${r}, ${g}, ${b}, 0.28)`
      ctx.fillRect(Math.random() * canvas.width, Math.random() * canvas.height, 2, 2)
    }
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.wrapS = THREE.RepeatWrapping
  texture.wrapT = THREE.RepeatWrapping
  texture.repeat.set(18, 12)
  texture.anisotropy = 4
  return texture
}

function makePaintTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas")
  canvas.width = 1024
  canvas.height = 1024
  const ctx = canvas.getContext("2d")
  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.fillStyle = "rgba(5, 6, 7, 0.16)"
    for (const x of [-4.8, -2.7, 1.0, 3.2, 10.1, 12.8, 15.7, 17.6]) {
      const px = roadXToU(x) * canvas.width
      ctx.fillRect(px - 10, 0, 20, canvas.height)
    }
    ctx.fillStyle = "rgba(16, 15, 14, 0.2)"
    for (let i = 0; i < 18; i += 1) {
      const x = canvas.width * (0.39 + Math.random() * 0.34)
      const y = Math.random() * canvas.height
      ctx.fillRect(x, y, 30 + Math.random() * 90, 10 + Math.random() * 34)
    }
    const paint = (x: number, color: string, width: number, dashed: boolean) => {
      const px = roadXToU(x) * canvas.width
      ctx.fillStyle = color
      if (!dashed) {
        ctx.fillRect(px - width / 2, 0, width, canvas.height)
      } else {
        for (let y = 24; y < canvas.height; y += 128) ctx.fillRect(px - width / 2, y, width, 58)
      }
    }
    paint(-5.25, "rgba(225,225,214,0.88)", 5, false)
    paint(5.25, "rgba(224,194,65,0.88)", 5, false)
    paint(8.25, "rgba(224,194,65,0.88)", 5, false)
    paint(18.75, "rgba(225,225,214,0.82)", 5, false)
    paint(-1.75, "rgba(225,225,214,0.8)", 4, true)
    paint(1.75, "rgba(225,225,214,0.8)", 4, true)
    paint(11.5, "rgba(220,220,212,0.72)", 4, true)
    paint(15.1, "rgba(220,220,212,0.72)", 4, true)
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.wrapS = THREE.ClampToEdgeWrapping
  texture.wrapT = THREE.ClampToEdgeWrapping
  texture.anisotropy = 4
  return texture
}

interface TextureSet {
  diff: THREE.Texture
  nor: THREE.Texture
  rough: THREE.Texture
}

export class RoadChunks {
  private readonly road: RoadPath
  readonly group = new THREE.Group()
  readonly asphaltMaterial: THREE.MeshStandardMaterial
  readonly terrainMaterial: THREE.MeshStandardMaterial
  private readonly paintMaterial: THREE.MeshStandardMaterial
  private readonly chunks: Array<{ mesh: THREE.Mesh; decal: THREE.Mesh; geometry: THREE.BufferGeometry; start: number }> = []
  private readonly totalLength = CHUNK_COUNT * CHUNK_LENGTH
  private asphaltTextures: TextureSet | null = null
  private gravelTextures: TextureSet | null = null
  private normalMapsEnabled = true

  constructor(road: RoadPath, maxAnisotropy = 4) {
    this.road = road
    this.asphaltMaterial = new THREE.MeshStandardMaterial({
      map: makeAsphaltFallbackTexture(),
      roughness: 0.88,
      metalness: 0.02,
      color: 0xffffff,
    })
    this.terrainMaterial = new THREE.MeshStandardMaterial({
      map: makeTerrainFallbackTexture(),
      roughness: 0.96,
      metalness: 0,
      color: 0xffffff,
      vertexColors: true,
    })
    this.paintMaterial = new THREE.MeshStandardMaterial({
      map: makePaintTexture(),
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      roughness: 0.78,
      metalness: 0,
    })
    for (let i = 0; i < CHUNK_COUNT; i += 1) {
      const geometry = this.createGeometry()
      const mesh = new THREE.Mesh(geometry, [this.terrainMaterial, this.asphaltMaterial])
      mesh.frustumCulled = true
      mesh.receiveShadow = true
      const decal = new THREE.Mesh(geometry, this.paintMaterial)
      decal.frustumCulled = true
      decal.receiveShadow = true
      decal.renderOrder = 2
      this.group.add(mesh, decal)
      const start = -96 + i * CHUNK_LENGTH
      const chunk = { mesh, decal, geometry, start }
      this.chunks.push(chunk)
      this.rewriteChunk(chunk, start)
    }
    this.loadTextures(maxAnisotropy)
  }

  private loadTextures(maxAnisotropy: number): void {
    const loader = new THREE.TextureLoader()
    const loadOne = (path: string, srgb: boolean, repeatX: number, repeatY: number) => new Promise<THREE.Texture>((resolve, reject) => {
      loader.load(path, (texture) => {
        texture.wrapS = THREE.RepeatWrapping
        texture.wrapT = THREE.RepeatWrapping
        texture.repeat.set(repeatX, repeatY)
        texture.anisotropy = Math.min(8, maxAnisotropy)
        if (srgb) texture.colorSpace = THREE.SRGBColorSpace
        resolve(texture)
      }, undefined, reject)
    })
    const loadSet = async (prefix: "asphalt" | "gravel", repeatX: number, repeatY: number): Promise<TextureSet> => {
      const [diff, nor, rough] = await Promise.all([
        loadOne(`/textures/${prefix}_diff.webp`, true, repeatX, repeatY),
        loadOne(`/textures/${prefix}_nor.webp`, false, repeatX, repeatY),
        loadOne(`/textures/${prefix}_rough.webp`, false, repeatX, repeatY),
      ])
      return { diff, nor, rough }
    }
    void loadSet("asphalt", 24, 16).then((textures) => {
      this.asphaltTextures = textures
      this.asphaltMaterial.map = textures.diff
      this.asphaltMaterial.roughnessMap = textures.rough
      if (this.normalMapsEnabled) this.asphaltMaterial.normalMap = textures.nor
      this.asphaltMaterial.normalScale.set(1, 1)
      this.asphaltMaterial.needsUpdate = true
    }).catch(() => undefined)
    void loadSet("gravel", 18, 12).then((textures) => {
      this.gravelTextures = textures
      this.terrainMaterial.map = textures.diff
      this.terrainMaterial.roughnessMap = textures.rough
      if (this.normalMapsEnabled) this.terrainMaterial.normalMap = textures.nor
      this.terrainMaterial.normalScale.set(0.75, 0.75)
      this.terrainMaterial.needsUpdate = true
    }).catch(() => undefined)
  }

  setNormalMapsEnabled(enabled: boolean): void {
    this.normalMapsEnabled = enabled
    this.asphaltMaterial.normalMap = enabled ? this.asphaltTextures?.nor ?? null : null
    this.terrainMaterial.normalMap = enabled ? this.gravelTextures?.nor ?? null : null
    this.asphaltMaterial.needsUpdate = true
    this.terrainMaterial.needsUpdate = true
  }

  private createGeometry(): THREE.BufferGeometry {
    const vertexCount = ROWS * COLS
    const positions = new Float32Array(vertexCount * 3)
    const normals = new Float32Array(vertexCount * 3)
    const uvs = new Float32Array(vertexCount * 2)
    const colors = new Float32Array(vertexCount * 3)
    for (let i = 0; i < vertexCount; i += 1) normals[i * 3 + 1] = 1
    for (let row = 0; row < ROWS; row += 1) {
      for (let col = 0; col < COLS; col += 1) {
        const vertex = row * COLS + col
        const lateral = Math.abs(OFFSETS[col])
        const dusty = Math.max(0, 1 - lateral / 16)
        const green = Math.min(1, Math.max(0, (lateral - 10) / 18))
        colors[vertex * 3] = 0.78 + dusty * 0.22 - green * 0.2
        colors[vertex * 3 + 1] = 0.72 + dusty * 0.18 + green * 0.02
        colors[vertex * 3 + 2] = 0.55 + dusty * 0.12 - green * 0.14
      }
    }
    const indices: number[] = []
    const groups: Array<{ start: number; count: number; materialIndex: number }> = []
    const pushCell = (row: number, col: number) => {
      const a = row * COLS + col
      const b = a + 1
      const c = a + COLS
      const d = c + 1
      indices.push(a, b, c, b, d, c)
    }
    let cursor = 0
    const addSection = (colStart: number, colEnd: number, materialIndex: number) => {
      const start = cursor
      for (let row = 0; row < ROWS - 1; row += 1) {
        for (let col = colStart; col < colEnd; col += 1) {
          pushCell(row, col)
          cursor += 6
        }
      }
      groups.push({ start, count: cursor - start, materialIndex })
    }
    addSection(0, 1, 0)
    addSection(1, 12, 1)
    addSection(12, 13, 0)
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3))
    geometry.setAttribute("normal", new THREE.BufferAttribute(normals, 3))
    geometry.setAttribute("uv", new THREE.BufferAttribute(uvs, 2))
    geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3))
    geometry.setIndex(indices)
    for (const group of groups) geometry.addGroup(group.start, group.count, group.materialIndex)
    return geometry
  }

  private riverDepth(s: number, lateral: number): number {
    const cycle = 3000
    const half = cycle / 2
    const distance = Math.abs(((s + half) % cycle) - half)
    if (distance > 85 || Math.abs(lateral) < 8.2) return 0
    const longitudinal = 1 - Math.min(1, Math.max(0, (distance - 38) / 47))
    const bank = Math.min(1, Math.max(0, (Math.abs(lateral) - 8.2) / 7))
    return -4 * longitudinal * bank
  }

  private rewriteChunk(chunk: { mesh: THREE.Mesh; decal: THREE.Mesh; geometry: THREE.BufferGeometry; start: number }, start: number): void {
    chunk.start = start
    const origin = this.road.sample(start)
    const positions = chunk.geometry.attributes.position as THREE.BufferAttribute
    const uvs = chunk.geometry.attributes.uv as THREE.BufferAttribute
    let vertex = 0
    for (let row = 0; row < ROWS; row += 1) {
      const s = start + row * ROW_STEP
      const sample = this.road.sample(s)
      const normalX = -sample.tangentZ
      const normalZ = sample.tangentX
      for (let col = 0; col < COLS; col += 1) {
        const lateral = OFFSETS[col]
        const edgeLift = col === 0 || col === COLS - 1 ? Math.sin((s + lateral) * 0.025) * 1.6 + 0.4 : 0
        const bankingLift = Math.sin(sample.banking) * lateral
        const shoulderLift = col === 0 || col === COLS - 1 ? 0 : Math.max(0, Math.abs(lateral) - 7.75) * -0.012
        positions.setXYZ(
          vertex,
          sample.x + normalX * lateral - origin.x,
          sample.y + bankingLift + edgeLift + shoulderLift + this.riverDepth(s, lateral) - origin.y,
          sample.z + normalZ * lateral - origin.z
        )
        uvs.setXY(vertex, roadXToU(lateral), row / (ROWS - 1))
        vertex += 1
      }
    }
    positions.needsUpdate = true
    uvs.needsUpdate = true
    chunk.geometry.computeVertexNormals()
    chunk.geometry.computeBoundingSphere()
    chunk.mesh.position.set(origin.x, origin.y, origin.z)
    chunk.decal.position.copy(chunk.mesh.position)
    chunk.decal.position.y += 0.012
  }

  update(playerS: number): void {
    for (const chunk of this.chunks) {
      while (chunk.start + CHUNK_LENGTH < playerS - 100) {
        this.rewriteChunk(chunk, chunk.start + this.totalLength)
      }
      while (chunk.start > playerS + 1100) {
        this.rewriteChunk(chunk, chunk.start - this.totalLength)
      }
      const centerDistance = chunk.start + CHUNK_LENGTH / 2 - playerS
      const skipGtao = centerDistance > 180 || centerDistance < -80
      chunk.mesh.userData.skipGtao = skipGtao
      chunk.decal.userData.skipGtao = skipGtao
    }
  }

  setWetness(wet: number): void {
    this.asphaltMaterial.roughness = 0.88 - wet * 0.62
    const shade = 1 - wet * 0.22
    const asphaltShade = 0.52 * shade
    this.asphaltMaterial.color.setRGB(asphaltShade, asphaltShade, asphaltShade)
    this.terrainMaterial.roughness = 0.96 - wet * 0.25
  }
}
