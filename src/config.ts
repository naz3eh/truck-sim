import { TRACKS } from "@/radio/tracks"

declare const __H90_RADIO_HIDDEN__: boolean

export const APP_NAME = "Highway 90s"
export const REPO_URL = "https://github.com/naz3eh/truck-sim"
export const AUTHOR_URL = "https://x.com/naz3eh"
export const MIX_URL = `https://www.youtube.com/watch_videos?video_ids=${TRACKS.map((track) => track.primaryId).join(",")}`
export const RADIO_PLAYER_HIDDEN = typeof __H90_RADIO_HIDDEN__ === "boolean" ? __H90_RADIO_HIDDEN__ : false

export const QUALITY = {
  high: {
    pixelRatio: 1.5,
    bloom: true,
    mirrorResolution: [256, 160] as const,
    mirrorFps: 15,
    trafficCount: 14,
  },
  medium: {
    pixelRatio: 1,
    bloom: true,
    mirrorResolution: [192, 120] as const,
    mirrorFps: 10,
    trafficCount: 8,
  },
  low: {
    pixelRatio: 0.75,
    bloom: false,
    mirrorResolution: [192, 120] as const,
    mirrorFps: 10,
    trafficCount: 4,
  },
} as const

export type QualityTier = keyof typeof QUALITY
