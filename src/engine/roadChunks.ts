import { route } from "./routes"
import { mulberry32 } from "@/sim/random"
import { sceneryRandom } from "./preset"
import * as THREE from "three"
import type { RoadPath } from "@/sim/road"
import { edgeDistance, ridgeHeight, terrainOffset } from "./terrainHeight"

const CHUNK_COUNT = 7
const CHUNK_LENGTH = 192
const ROWS = 17
const ROW_STEP = 12
const OFFSETS = [-700, -480, -320, -210, -130, -70, -36, -14, -8.1, -8.05, -7.8, -7.75, -5.25, -3.5, -1.75, 0, 1.75, 3.5, 5.25, 6.75, 8.25, 13.5, 18.75, 18.8, 19.05, 19.1, 25, 28, 40, 70, 130, 210, 320, 480, 700]
const COLS = OFFSETS.length
const ASPHALT_START = OFFSETS.indexOf(-7.75)
const ASPHALT_END = OFFSETS.indexOf(18.75)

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
      const shade = 48 + Math.floor(sceneryRandom() * 35)
      ctx.fillStyle = `rgba(${shade}, ${shade}, ${shade + 3}, 0.24)`
      ctx.fillRect(sceneryRandom() * canvas.width, sceneryRandom() * canvas.height, 1.4, 1.4)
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
      const r = 78 + Math.floor(sceneryRandom() * 55)
      const g = 66 + Math.floor(sceneryRandom() * 42)
      const b = 42 + Math.floor(sceneryRandom() * 25)
      ctx.fillStyle = `rgba(${r}, ${g}, ${b}, 0.28)`
      ctx.fillRect(sceneryRandom() * canvas.width, sceneryRandom() * canvas.height, 2, 2)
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
  // Allocate the atlas to the paved strip, leaving the terrain UVs unchanged.
  const paintU = (x:number) => (x + 8) / 28
  const random = mulberry32(9071)
  const canvas = document.createElement("canvas")
  canvas.width = 1024
  canvas.height = 1024
  const ctx = canvas.getContext("2d")
  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    for (const lane of [-3.5, 0, 3.5, 10, 13.5, 17]) {
      for (const side of [-1, 1]) {
        const x = paintU(lane + side * 0.94) * canvas.width
        const track = ctx.createLinearGradient(x - 14, 0, x + 14, 0)
        track.addColorStop(0, "transparent")
        track.addColorStop(0.5, "rgba(21,18,15,0.38)")
        track.addColorStop(1, "transparent")
        ctx.fillStyle = track
        ctx.fillRect(x - 14, 0, 28, canvas.height)
      }
      for (let i = 0; i < 9; i++) {
        const x = paintU(lane) * canvas.width + sceneryRandom() * 26 - 13
        const y = i === 0 && lane === -3.5 ? 458 : sceneryRandom() * 990
        // Broken sealant and irregular asphalt patches, baked once at startup.
        const w = 7 + random()*27, h = 2 + random()*7
        ctx.beginPath()
        for (let j=0;j<24;j++) {
          const theta = j*Math.PI/12
          ctx.lineTo(x+Math.cos(theta)*w*(.81+random()*.3),y+Math.sin(theta)*h*(.8+random()*.3))
        }
        ctx.closePath()
        ctx.fillStyle = "rgba(38,34,31,.29)"
        ctx.fill()
        ctx.strokeStyle = "rgba(18,15,12,.52)"
        ctx.lineWidth = .7
        ctx.stroke()
        ctx.beginPath()
        ctx.moveTo(x,y)
        let cx=x, cy=y
        for (let j=0;j<18;j++) {
          cx += random()*5-1
          cy += random()*2-.8
          ctx.lineTo(cx,cy)
        }
        ctx.stroke()
      }
    }
    for (const edge of [-5.5, 5.4, 8.1, 19]) {
      const x = paintU(edge) * canvas.width
      const shade = ctx.createLinearGradient(x - 9, 0, x + 9, 0)
      shade.addColorStop(0, "transparent")
      shade.addColorStop(0.5, "rgba(42,29,15,0.62)")
      shade.addColorStop(1, "transparent")
      ctx.fillStyle = shade
      ctx.fillRect(x - 9, 0, 18, canvas.height)
    }
    // Transverse repair at metre 64 of each 192 m cycle.
    ctx.fillStyle = "rgba(15,13,12,0.55)"
    ctx.fillRect(paintU(-5.25) * 1024, 170, 384, 2)
    const paint = (x: number, color: string, width: number, dashed: boolean) => {
      const px = paintU(x) * canvas.width
      const pixels = width*canvas.width/28
      for (let y=0;y<canvas.height;y++) {
        if (dashed && (y%64 < 16 || y%64 >= 38)) continue
        const left = px-pixels/2+random()*.54-.27
        ctx.fillStyle = color
        ctx.globalAlpha = .81+.19*random()
        ctx.fillRect(left,y,pixels+random()*.5,1)
        if (random()<.32) ctx.clearRect(left+random()*pixels,y,.4+random(),1)
      }
      ctx.globalAlpha = 1
    }
    paint(-5.25, "rgba(225,225,214,0.72)", .16, false)
    paint(5.25, "rgba(224,194,65,0.72)", .16, false)
    paint(8.25, "rgba(224,194,65,0.72)", .16, false)
    paint(18.75, "rgba(225,225,214,0.82)", .16, false)
    paint(-1.75, "rgba(225,225,214,0.69)", .16, true)
    paint(1.75, "rgba(225,225,214,0.69)", .16, true)
    paint(11.75, "rgba(220,220,212,0.72)", .16, true)
    paint(15.25, "rgba(220,220,212,0.72)", .16, true)
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.wrapS = THREE.ClampToEdgeWrapping
  texture.wrapT = THREE.ClampToEdgeWrapping
  texture.anisotropy = 4
  texture.repeat.x = 72/28
  texture.offset.x = -1
  return texture
}

interface TextureSet {
  diff: THREE.Texture
  nor: THREE.Texture
  rough: THREE.Texture
}

interface TerrainTextures {
  grass: THREE.Texture
  soil: THREE.Texture
  mud: THREE.Texture
  dry: THREE.Texture
  normal: THREE.Texture
  rough: THREE.Texture
}

const TERRAIN_VERTEX_PARS = /* glsl */ `
  attribute float edge;
  attribute vec2 fieldXZ;
  varying float roadMetres;
  varying vec3 vTerrainWorld;
  varying vec3 vTerrainNormal;
  varying float vTerrainEdge;
  varying float vTerrainViewZ;
`

const TERRAIN_VERTEX_MAIN = /* glsl */ `
  #include <begin_vertex>
  vTerrainEdge = edge;
`

const terrainFragment = () => /* glsl */ `
  uniform sampler2D uGrassDiff;
  varying float roadMetres;
  uniform sampler2D uSoil;
  uniform vec3 uDeep, uFresh, uStraw, uCanopy;
  uniform sampler2D uMudDiff;
  uniform sampler2D uDryDiff;
  uniform sampler2D uMudNormal;
  uniform sampler2D uMudRough;
  uniform float uTexReady;
  uniform float uTerrainDetail;
  uniform float uNormalStrength;
  varying vec3 vTerrainWorld;
  varying vec3 vTerrainNormal;
  varying float vTerrainEdge;
  varying float vTerrainViewZ;

  float terrainHash( vec2 p ) {
    p = fract( p * vec2( 123.34, 456.21 ) );
    p += dot( p, p + 45.32 );
    return fract( p.x * p.y );
  }

  float terrainNoise( vec2 p ) {
    vec2 i = floor( p );
    vec2 f = fract( p );
    vec2 u = f * f * ( 3.0 - 2.0 * f );
    float a = terrainHash( i );
    float b = terrainHash( i + vec2( 1.0, 0.0 ) );
    float c = terrainHash( i + vec2( 0.0, 1.0 ) );
    float d = terrainHash( i + vec2( 1.0, 1.0 ) );
    return mix( mix( a, b, u.x ), mix( c, d, u.x ), u.y );
  }

  float terrainFbm( vec2 p ) {
    return terrainNoise( p ) * 0.6 + terrainNoise( p * 2.03 + vec2( 11.7, 5.1 ) ) * 0.28 + terrainNoise( p * 4.11 + vec2( 3.9, 17.3 ) ) * 0.12;
  }

  vec2 terrainRot( vec2 p ) {
    float c = 0.7986355;
    float s = 0.6018150;
    return vec2( c * p.x - s * p.y, s * p.x + c * p.y );
  }

  vec3 terrainSample( sampler2D tex, vec2 world ) {
    vec2 fine = world / 5.0;
    vec2 coarse = terrainRot( world ) / 23.0;
    return texture2D( tex, fine ).rgb * 0.5 + texture2D( tex, coarse ).rgb * 0.5;
  }

  float textureDetail(vec3 tex) {
    return clamp(dot(tex, vec3(0.299, 0.587, 0.114)) / 0.378, 0.6, 1.5);
  }

  vec3 terrainDetailColor( vec2 world ) {
    if (vTerrainEdge < .35) {
      float stripe = step(1., mod(roadMetres, 2.));
      return vec3(mix(.009, .34, mix(stripe, .5, smoothstep(45., 140., vTerrainViewZ))));
    }
    ${route.rain ? "if(vTerrainNormal.y<.83) return mix(vec3(.07,.06,.05),vec3(.045,.13,.018),terrainFbm(world*.18))*(.75+.25*terrainNoise(world));" : ""}
    float moisture = smoothstep(0.22, 0.78, terrainFbm(world / 255.0));
    vec3 grass = mix(uDeep, uFresh, moisture) * vec3(0.51, 0.56, 0.31);
    if ( uTerrainDetail < 0.5 ) {
      return grass * mix(1.0, textureDetail(texture2D(uGrassDiff, world / 23.0).rgb), uTexReady);
    }
    vec2 size = vec2(54., 93.);
    vec2 field = mat2(0.951, 0.309, -0.309, 0.951) * world / size;
    vec2 boundary = (0.5 - abs(fract(field) - 0.5)) * size;
    float inside = smoothstep(0., 3., min(boundary.x, boundary.y));
    float crop = terrainHash(floor(field));
    float detail = mix(1., textureDetail(terrainSample(uGrassDiff, world)), uTexReady);
    vec3 soil = mix(uStraw * 0.3, terrainSample(uSoil, world), uTexReady);
    vec3 straw = uStraw * mix(1., textureDetail(terrainSample(uDryDiff, world)), uTexReady);
    vec3 plot = crop < 0.36 ? uDeep * detail * 0.55 : crop < 0.78 ? uFresh * detail * 0.58 : crop < 0.92 ? straw * 0.6 : soil;
    float e = vTerrainEdge;
    vec3 col = mix(grass * detail, plot, inside * mix(0.18, 0.85, smoothstep(12., 38., e)));
    col *= 0.72 + terrainNoise(world / 9.) * 0.5;
    col.b *= 0.65;
    float bare = max(smoothstep(0.014, 0.07, 1. - vTerrainNormal.y), (1. - inside) * 0.45);
    col = mix(col, soil, max(bare, 1. - smoothstep(3., 4.2, e)));
    vec3 dust = mix(uStraw, terrainSample(uMudDiff, world), uTexReady);
    col = mix(dust, col, smoothstep(2., 3., e));
    float woods = smoothstep(200., 310., vTerrainViewZ) * smoothstep(0.45, 0.68, terrainNoise(world / 120.));
    ${route.terrain === "fields" ? "col = mix(col,plot*(.83+.17*sin(world.x*5.)),smoothstep(4.,11.,e)*inside);" : ""}
    ${route.terrain === "ridge" ? "col = mix(col,vec3(.41,.17,.075)*detail,smoothstep(5000.,22000.,abs(world.y))*.68);" : ""}
    return mix(col, uCanopy * (0.6 + terrainNoise(world / 8.)), woods);
  }
`

export class RoadChunks {
  private readonly road: RoadPath
  readonly group = new THREE.Group()
  readonly asphaltMaterial: THREE.MeshStandardMaterial
  readonly terrainMaterial: THREE.MeshStandardMaterial
  private readonly paintMaterial: THREE.MeshStandardMaterial
  private readonly chunks: Array<{ mesh: THREE.Mesh; decal: THREE.Mesh; geometry: THREE.BufferGeometry; start: number }> = []
  private readonly totalLength = CHUNK_COUNT * CHUNK_LENGTH
  private asphaltTextures: TextureSet | null = null
  terrainTextures: TerrainTextures | null = null
  private terrainUniforms: Record<string, THREE.IUniform> | null = null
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
    this.installTerrainShader()
    for (let i = 0; i < CHUNK_COUNT; i += 1) {
      const { road, decal } = this.createGeometry()
      const mesh = new THREE.Mesh(road, [this.terrainMaterial, this.asphaltMaterial])
      mesh.frustumCulled = true
      mesh.receiveShadow = true
      const paint = new THREE.Mesh(decal, this.paintMaterial)
      paint.frustumCulled = true
      paint.receiveShadow = true
      paint.renderOrder = 2
      this.group.add(mesh, paint)
      const start = -96 + i * CHUNK_LENGTH
      const chunk = { mesh, decal: paint, geometry: road, start }
      this.chunks.push(chunk)
      this.rewriteChunk(chunk, start)
    }
    requestAnimationFrame(() => requestAnimationFrame(() => this.loadTextures(maxAnisotropy)))
  }

  private installTerrainShader(): void {
    const material = this.terrainMaterial
    material.onBeforeCompile = (shader) => {
      shader.vertexShader = TERRAIN_VERTEX_PARS + shader.vertexShader
        .replace("#include <begin_vertex>", TERRAIN_VERTEX_MAIN)
        .replace("#include <project_vertex>", /* glsl */ `
          #include <project_vertex>
          vTerrainWorld = vec3(fieldXZ.x, 0., fieldXZ.y);
          roadMetres = uv.y * 192.;
          vTerrainNormal = objectNormal;
          vTerrainViewZ = - mvPosition.z;
        `)
      shader.fragmentShader = terrainFragment() + shader.fragmentShader
        .replace("#include <lights_fragment_end>", /* glsl */ `
          #include <lights_fragment_end>
          reflectedLight.directSpecular *= 0.58;
          reflectedLight.indirectSpecular *= 0.58;
        `)
        .replace("#include <map_fragment>", /* glsl */ `
          #ifdef USE_MAP
            diffuseColor.rgb *= terrainDetailColor(vTerrainWorld.xz);
          #endif
        `)
        .replace("#include <roughnessmap_fragment>", /* glsl */ `
          float roughnessFactor = roughness;
          if ( uTexReady > 0.5 && uTerrainDetail > 0.5 ) {
            float camDistR = vTerrainViewZ;
            float detailFadeR = ( 1.0 - smoothstep( 25.0, 120.0, camDistR ) ) * uTerrainDetail;
            float mudRough = texture2D( uMudRough, vTerrainWorld.xz / 5.0 ).g;
            roughnessFactor = mix( roughnessFactor, clamp( mudRough * 1.05, 0.55, 1.0 ), detailFadeR );
          }
        `)
        .replace("#include <normal_fragment_maps>", /* glsl */ `
          if ( uTexReady > 0.5 && uTerrainDetail > 0.5 ) {
            float camDistN = vTerrainViewZ;
            float detailFadeN = ( 1.0 - smoothstep( 25.0, 120.0, camDistN ) ) * uTerrainDetail * uNormalStrength;
            vec3 mapN = texture2D( uMudNormal, vTerrainWorld.xz / 5.0 ).xyz * 2.0 - 1.0;
            vec3 worldN = normalize( vec3( mapN.x * 0.8, 1.0, mapN.y * 0.8 ) );
            vec3 viewN = normalize( ( viewMatrix * vec4( worldN, 0.0 ) ).xyz );
            normal = normalize( mix( normal, viewN, detailFadeN * 0.7 * uTexReady ) );
          }
        `)
      const uniforms = shader.uniforms as Record<string, THREE.IUniform>
      uniforms.uGrassDiff = { value: null }
      uniforms.uSoil = { value: null }
      uniforms.uDeep = { value: new THREE.Color(route.script==="hi" ? 0xb97942 : route.script==="kn" ? 0x609128 : 0x2f5d1c) }
      uniforms.uFresh = { value: new THREE.Color(route.script==="hi" ? 0xe8c27b : route.script==="kn" ? 0xade33b : 0x7aa32b) }
      uniforms.uStraw = { value: new THREE.Color(0xb3a24f) }
      uniforms.uCanopy = { value: new THREE.Color(route.script==="hi" ? route.soil : 0x2c4a22) }
      uniforms.uMudDiff = { value: null }
      uniforms.uDryDiff = { value: null }
      uniforms.uMudNormal = { value: null }
      uniforms.uMudRough = { value: null }
      uniforms.uTexReady = { value: 0 }
      uniforms.uTerrainDetail = { value: this.normalMapsEnabled ? 1 : 0 }
      uniforms.uNormalStrength = { value: this.normalMapsEnabled ? 1 : 0 }
      this.terrainUniforms = uniforms
      const textures = this.terrainTextures
      if (textures) this.applyTerrainTextures(textures)
    }
  }

  private applyTerrainTextures(textures: TerrainTextures): void {
    const uniforms = this.terrainUniforms
    if (!uniforms) return
    uniforms.uGrassDiff.value = textures.grass
    uniforms.uSoil.value = textures.soil
    uniforms.uMudDiff.value = textures.mud
    uniforms.uDryDiff.value = textures.dry
    uniforms.uMudNormal.value = textures.normal
    uniforms.uMudRough.value = textures.rough
    uniforms.uTexReady.value = this.textureBlend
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
    const loadSet = async (prefix: "asphalt", repeatX: number, repeatY: number): Promise<TextureSet> => {
      const [diff, nor, rough] = await Promise.all([
        loadOne(`/textures/${prefix}_diff.webp`, true, repeatX, repeatY),
        loadOne(`/textures/${prefix}_nor.webp`, false, repeatX, repeatY),
        loadOne(`/textures/${prefix}_rough.webp`, false, repeatX, repeatY),
      ])
      return { diff, nor, rough }
    }
    const loadTerrain = async (): Promise<TerrainTextures> => {
      const loadWorld = (path: string, srgb: boolean) => loader.loadAsync(path).then((texture) => {
        texture.wrapS = THREE.RepeatWrapping
        texture.wrapT = THREE.RepeatWrapping
        texture.anisotropy = Math.min(8, maxAnisotropy)
        if (srgb) texture.colorSpace = THREE.SRGBColorSpace
        return texture
      })
      const [grass, soil, mud, dry, normal, rough] = await Promise.all([
        loadWorld("/textures/grass_ground_diff.webp", false),
        loadWorld("/textures/red_laterite_soil_stones_diff.webp", true),
        loadWorld("/textures/brown_mud_dry_diff.webp", true),
        loadWorld("/textures/dry_ground_01_diff.webp", false),
        loadWorld("/textures/brown_mud_dry_nor.webp", false),
        loadWorld("/textures/brown_mud_dry_rough.webp", false),
      ])
      return { grass, soil, mud, dry, normal, rough }
    }
    void loadSet("asphalt", 24, 64).then((textures) => {
      this.asphaltTextures = textures
      this.asphaltMaterial.map = textures.diff
      this.asphaltMaterial.roughnessMap = textures.rough
      if (this.normalMapsEnabled) this.asphaltMaterial.normalMap = textures.nor
      this.asphaltMaterial.normalScale.set(1, 1)
      this.asphaltMaterial.needsUpdate = true
    }).catch(() => undefined)
    void loadTerrain().then((textures) => {
      this.terrainTextures = textures
      this.applyTerrainTextures(textures)
      this.loadedAt = performance.now()
    }).catch(() => undefined)
  }

  private loadedAt = Infinity
  private textureBlend = 0

  setNormalMapsEnabled(enabled: boolean): void {
    this.normalMapsEnabled = enabled
    this.asphaltMaterial.normalMap = enabled ? this.asphaltTextures?.nor ?? null : null
    this.asphaltMaterial.needsUpdate = true
    const uniforms = this.terrainUniforms
    if (uniforms) {
      uniforms.uTerrainDetail.value = enabled ? 1 : 0
      uniforms.uNormalStrength.value = enabled ? 1 : 0
    }
  }

  private createGeometry(): { road: THREE.BufferGeometry; decal: THREE.BufferGeometry } {
    const vertexCount = ROWS * COLS
    const positions = new Float32Array(vertexCount * 3)
    const normals = new Float32Array(vertexCount * 3)
    const uvs = new Float32Array(vertexCount * 2)
    const colors = new Float32Array(vertexCount * 3)
    const edges = new Float32Array(vertexCount)
    for (let i = 0; i < vertexCount; i += 1) normals[i * 3 + 1] = 1
    for (let row = 0; row < ROWS; row += 1) {
      for (let col = 0; col < COLS; col += 1) {
        const vertex = row * COLS + col
        const shade = 0.92 + ((row * 31 + col * 17) % 9) * 0.009
        colors[vertex * 3] = shade
        colors[vertex * 3 + 1] = shade
        colors[vertex * 3 + 2] = shade
        edges[vertex] = edgeDistance(OFFSETS[col])
      }
    }
    const indices: number[] = []
    const asphaltIndices: number[] = []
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
          if (materialIndex === 1) {
            const a = row * COLS + col
            asphaltIndices.push(a, a + 1, a + COLS, a + 1, a + COLS + 1, a + COLS)
          }
          cursor += 6
        }
      }
      groups.push({ start, count: cursor - start, materialIndex })
    }
    addSection(0, ASPHALT_START, 0)
    addSection(ASPHALT_START, ASPHALT_END, 1)
    addSection(ASPHALT_END, COLS - 1, 0)
    const road = new THREE.BufferGeometry()
    road.setAttribute("position", new THREE.BufferAttribute(positions, 3))
    road.setAttribute("normal", new THREE.BufferAttribute(normals, 3))
    road.setAttribute("uv", new THREE.BufferAttribute(uvs, 2))
    road.setAttribute("color", new THREE.BufferAttribute(colors, 3))
    road.setAttribute("edge", new THREE.BufferAttribute(edges, 1))
    road.setAttribute("fieldXZ", new THREE.BufferAttribute(new Float32Array(vertexCount * 2), 2))
    road.setIndex(indices)
    for (const group of groups) road.addGroup(group.start, group.count, group.materialIndex)
    const decal = new THREE.BufferGeometry()
    decal.setAttribute("position", road.getAttribute("position"))
    decal.setAttribute("normal", road.getAttribute("normal"))
    decal.setAttribute("uv", road.getAttribute("uv"))
    decal.setAttribute("color", road.getAttribute("color"))
    decal.setAttribute("edge", road.getAttribute("edge"))
    decal.setIndex(asphaltIndices)
    return { road, decal }
  }

  private riverDepth(s: number, lateral: number): number {
    if (s < 2900 || edgeDistance(lateral) < 0.4) return 0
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
        const bankingLift = Math.sin(sample.banking) * lateral
        // The render origin follows the truck. Keep field boundaries fixed to the route.
        chunk.geometry.attributes.fieldXZ.setXY(vertex, sample.x + normalX * lateral, sample.z + normalZ * lateral)
        positions.setXYZ(
          vertex,
          sample.x + normalX * lateral - origin.x,
          sample.y + bankingLift + terrainOffset(s, lateral) + ridgeHeight(s,lateral) + this.riverDepth(s, lateral) - origin.y
            + (edgeDistance(lateral) > 0 && edgeDistance(lateral) < 0.34 ? 0.25 : 0),
          sample.z + normalZ * lateral - origin.z
        )
        uvs.setXY(vertex, roadXToU(lateral), row / (ROWS - 1))
        vertex += 1
      }
    }
    positions.needsUpdate = true
    chunk.geometry.attributes.fieldXZ.needsUpdate = true
    uvs.needsUpdate = true
    chunk.geometry.computeVertexNormals()
    chunk.geometry.computeBoundingSphere()
    chunk.decal.geometry.computeBoundingSphere()
    chunk.mesh.position.set(origin.x, origin.y, origin.z)
    chunk.decal.position.copy(chunk.mesh.position)
    chunk.decal.position.y += 0.012
  }

  update(playerS: number): void {
    if (this.terrainUniforms && this.terrainTextures && this.textureBlend < 1) {
      this.textureBlend = Math.min(1, (performance.now() - this.loadedAt) / 600)
      this.terrainUniforms.uTexReady.value = this.textureBlend
    }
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
    this.asphaltMaterial.roughness = 0.88 - wet * 0.74
    const shade = 1 - wet * 0.46
    const asphaltShade = 0.52 * shade
    this.asphaltMaterial.color.setRGB(asphaltShade, asphaltShade, asphaltShade)
    this.terrainMaterial.roughness = 0.96 - wet * 0.25
  }
}
