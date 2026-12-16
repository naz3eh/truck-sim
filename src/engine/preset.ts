import { mulberry32 } from "@/sim/random"

const name = new URLSearchParams(globalThis.location?.search).get("scene")
export const preset = name && ["route-start", "route-mid", "route-arrive", "rain-cab", "rain-chase", "rain-gantry", "noon-straight", "golden-dhaba", "night-traffic", "cab-closeup"].includes(name) ? name : null
export const sceneryRandom = preset ? mulberry32(9048) : Math.random
