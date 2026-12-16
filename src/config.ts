import { tracksForRoute } from "@/radio/playlists"

export const APP_NAME = "Highway 90s"
export const REPO_URL = "https://github.com/naz3eh/truck-sim"
export const AUTHOR_URL = "https://x.com/naz3eh"
export const mixUrl = (id: string) => `https://www.youtube.com/watch_videos?video_ids=${tracksForRoute(id).map((track) => track.primaryId).join(",")}`
export const RADIO_PLAYER_HIDDEN = true

export const QUALITY = {
  high: {
    pixelRatioMin: 1,
    pixelRatio: 1.5,
    shadowMap: 2048,
    gtao: true,
    smaa: true,
    bloom: true,
    motionBlur: true,
    dof: true,
    finish: true,
    headlightShadows: true,
    particleCap: 256,
    glbProps: true,
    animals: 12,
    birds: true,
    plane: true,
    water: true,
    sway: true,
    mirrorResolution: [256, 160] as const,
    mirrorFps: 15,
    trafficCount: 14,
  },
  medium: {
    pixelRatioMin: 1,
    pixelRatio: 1,
    shadowMap: 1024,
    gtao: false,
    smaa: true,
    bloom: false,
    motionBlur: false,
    dof: false,
    finish: true,
    headlightShadows: false,
    particleCap: 64,
    glbProps: true,
    animals: 0,
    birds: false,
    plane: false,
    water: true,
    sway: true,
    mirrorResolution: [160, 100] as const,
    mirrorFps: 2,
    trafficCount: 2,
  },
  low: {
    pixelRatioMin: 0.75,
    pixelRatio: 0.75,
    shadowMap: 0,
    gtao: false,
    smaa: false,
    bloom: false,
    motionBlur: false,
    dof: false,
    finish: false,
    headlightShadows: false,
    particleCap: 0,
    glbProps: false,
    animals: 0,
    birds: false,
    plane: false,
    water: false,
    sway: false,
    mirrorResolution: [192, 120] as const,
    mirrorFps: 10,
    trafficCount: 4,
  },
} as const

export type QualityTier = keyof typeof QUALITY
