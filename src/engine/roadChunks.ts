import * as THREE from "three"
import type { RoadPath } from "@/sim/road"

const CHUNK_COUNT = 26
const CHUNK_LENGTH = 48
const ROWS = 9
const COLS = 14
const ROW_STEP = 6
const OFFSETS = [-36, -7.75, -5.25, -3.5, -1.75, 0, 1.75, 3.5, 5.25, 6.75, 8.25, 13.5, 18.75, 36]

function roadXToU(x: number): number {
  return (x + 36) / 72
}

function makeAsphaltTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas")
  canvas.width = 512
  canvas.height = 1024
  const ctx = canvas.getContext("2d")
  if (ctx) {
    ctx.fillStyle = "#202127"
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    for (let i = 0; i < 9000; i += 1) {
      const shade = 24 + Math.floor(Math.random() * 28)
      ctx.fillStyle = `rgba(${shade}, ${shade}, ${shade + 4}, 0.18)`
      ctx.fillRect(Math.random() * canvas.width, Math.random() * canvas.height, 1.5, 1.5)
    }
    ctx.fillStyle = "rgba(10, 10, 12, 0.18)"
    for (const x of [-3.9, -3.0, 0.6, 1.4, 11.8, 15.8]) {
      const px = roadXToU(x) * canvas.width
      ctx.fillRect(px - 8, 0, 16, canvas.height)
    }
    ctx.fillStyle = "rgba(82, 78, 72, 0.18)"
    for (let i = 0; i < 18; i += 1) {
      const x = Math.random() * canvas.width
      const y = Math.random() * canvas.height
      ctx.fillRect(x, y, 20 + Math.random() * 60, 8 + Math.random() * 30)
    }
    const paint = (x: number, color: string, width: number, dashed: boolean) => {
      const px = roadXToU(x) * canvas.width
      ctx.fillStyle = color
      if (!dashed) {
        ctx.fillRect(px - width / 2, 0, width, canvas.height)
      } else {
        for (let y = 20; y < canvas.height; y += 128) ctx.fillRect(px - width / 2, y, width, 58)
      }
    }
    paint(-5.25, "rgba(190,190,182,0.62)", 4, false)
    paint(5.25, "rgba(205,185,65,0.62)", 4, false)
    paint(8.25, "rgba(205,185,65,0.62)", 4, false)
    paint(18.75, "rgba(190,190,182,0.56)", 4, false)
    paint(-1.75, "rgba(190,190,182,0.54)", 3, true)
    paint(1.75, "rgba(190,190,182,0.54)", 3, true)
    paint(11.5, "rgba(185,185,178,0.44)", 3, true)
    paint(15.1, "rgba(185,185,178,0.44)", 3, true)
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.wrapS = THREE.RepeatWrapping
  texture.wrapT = THREE.RepeatWrapping
  texture.anisotropy = 4
  return texture
}

function makeRoughnessTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas")
  canvas.width = 256
  canvas.height = 512
  const ctx = canvas.getContext("2d")
  if (ctx) {
    ctx.fillStyle = "#c8c8c8"
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    for (let i = 0; i < 2600; i += 1) {
      const v = 135 + Math.floor(Math.random() * 95)
      ctx.fillStyle = `rgb(${v},${v},${v})`
      ctx.fillRect(Math.random() * canvas.width, Math.random() * canvas.height, 2, 2)
    }
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.wrapS = THREE.RepeatWrapping
  texture.wrapT = THREE.RepeatWrapping
  return texture
}

export class RoadChunks {
  private readonly road: RoadPath
  readonly group = new THREE.Group()
  readonly asphaltMaterial: THREE.MeshStandardMaterial
  private readonly chunks: Array<{ mesh: THREE.Mesh; geometry: THREE.BufferGeometry; start: number }> = []
  private readonly totalLength = CHUNK_COUNT * CHUNK_LENGTH

  constructor(road: RoadPath) {
    this.road = road
    const asphalt = makeAsphaltTexture()
    const roughness = makeRoughnessTexture()
    this.asphaltMaterial = new THREE.MeshStandardMaterial({
      map: asphalt,
      roughnessMap: roughness,
      roughness: 0.85,
      metalness: 0.02,
      color: 0xffffff,
    })
    const grassMaterial = new THREE.MeshStandardMaterial({ color: 0x071009, roughness: 0.95, metalness: 0 })
    for (let i = 0; i < CHUNK_COUNT; i += 1) {
      const geometry = this.createGeometry()
      const mesh = new THREE.Mesh(geometry, [grassMaterial, this.asphaltMaterial])
      mesh.frustumCulled = true
      this.group.add(mesh)
      const start = -96 + i * CHUNK_LENGTH
      this.chunks.push({ mesh, geometry, start })
      this.rewriteChunk(this.chunks[i], start)
    }
  }

  private createGeometry(): THREE.BufferGeometry {
    const vertexCount = ROWS * COLS
    const positions = new Float32Array(vertexCount * 3)
    const normals = new Float32Array(vertexCount * 3)
    const uvs = new Float32Array(vertexCount * 2)
    for (let i = 0; i < vertexCount; i += 1) normals[i * 3 + 1] = 1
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
    geometry.setIndex(indices)
    for (const group of groups) geometry.addGroup(group.start, group.count, group.materialIndex)
    return geometry
  }

  private rewriteChunk(chunk: { mesh: THREE.Mesh; geometry: THREE.BufferGeometry; start: number }, start: number): void {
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
        positions.setXYZ(
          vertex,
          sample.x + normalX * lateral - origin.x,
          sample.y + bankingLift + edgeLift - origin.y,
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
  }

  update(playerS: number): void {
    for (const chunk of this.chunks) {
      while (chunk.start + CHUNK_LENGTH < playerS - 100) {
        this.rewriteChunk(chunk, chunk.start + this.totalLength)
      }
      while (chunk.start > playerS + 1100) {
        this.rewriteChunk(chunk, chunk.start - this.totalLength)
      }
    }
  }

  setWetness(wet: number): void {
    this.asphaltMaterial.roughness = 0.85 - wet * 0.6
    const shade = 1 - wet * 0.25
    this.asphaltMaterial.color.setRGB(shade, shade, shade)
  }
}
