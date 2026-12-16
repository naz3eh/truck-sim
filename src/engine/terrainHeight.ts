import { route } from "./routes"

const ASPHALT_LEFT = -7.75
const ASPHALT_RIGHT = 18.75

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value))
}

function smoothstep(edge0: number, edge1: number, value: number): number {
  const t = clamp01((value - edge0) / (edge1 - edge0))
  return t * t * (3 - 2 * t)
}

function hash2(ix: number, iz: number): number {
  let h = Math.imul(ix, 374761393) + Math.imul(iz, 668265263)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  h ^= h >>> 16
  return (h >>> 0) / 4294967296
}

function valueNoise(x: number, z: number): number {
  const ix = Math.floor(x)
  const iz = Math.floor(z)
  const fx = x - ix
  const fz = z - iz
  const ux = fx * fx * (3 - 2 * fx)
  const uz = fz * fz * (3 - 2 * fz)
  const a = hash2(ix, iz)
  const b = hash2(ix + 1, iz)
  const c = hash2(ix, iz + 1)
  const d = hash2(ix + 1, iz + 1)
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz
}

function fbm(x: number, z: number): number {
  return valueNoise(x, z) * 0.6 + valueNoise(x * 2.03 + 11.7, z * 2.03 + 5.1) * 0.28 + valueNoise(x * 4.11 + 3.9, z * 4.11 + 17.3) * 0.12
}

export function edgeDistance(lateral: number): number {
  return Math.max(0, ASPHALT_LEFT - lateral, lateral - ASPHALT_RIGHT)
}

export function terrainOffset(s: number, lateral: number): number {
  const e = edgeDistance(lateral)
  if (e === 0) return 0
  let height = -0.55 * smoothstep(0, 6, e)
  const nearFade = 1 - smoothstep(30, 60, e)
  height += (valueNoise(s * 0.025, lateral * 0.05) - 0.5) * 0.7 * nearFade
  const side = lateral < ASPHALT_LEFT ? 18 : 12
  height += side * smoothstep(60, 320, e) * (0.5 + 0.5 * fbm(s * 0.0035, lateral * 0.004))
  if (route.terrain === "fields") return height*.48
  return height
}

// Beyond the verge the road mesh rises into the distant skyline.
export function ridgeHeight(s:number, lateral:number) {
  const e = edgeDistance(lateral)
  const ghats = route.terrain === "ghats"
  const stage = ghats ? smoothstep(1250,2600,s)*(1-smoothstep(5300,7200,s)) : smoothstep(1800,5400,s)*(1-smoothstep(14300,19700,s))
  const rock = fbm(s*.009,lateral*.017)
  if(route.terrain==="fields") return 0
  return stage * (ghats ? smoothstep(9,66,e)*(24+rock*84) : smoothstep(35,148,e)*(14+rock*65))
}
