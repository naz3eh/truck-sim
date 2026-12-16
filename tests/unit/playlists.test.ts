import { expect, test } from "vitest"
import { resolveRoute } from "@/engine/routes"
import { KANNADA_TRACKS, MARATHI_TRACKS, tracksForRoute } from "@/radio/playlists"
import { TRACKS } from "@/radio/tracks"

test("playlists follow the selected highway and its default", () => {
  expect(tracksForRoute("delhi-jaipur")).toBe(TRACKS)
  expect(tracksForRoute("mumbai-pune")).toBe(MARATHI_TRACKS)
  expect(tracksForRoute("bengaluru-mysuru")).toBe(KANNADA_TRACKS)
  for (const id of [null, "unknown"]) {
    expect(tracksForRoute(id)).toBe(tracksForRoute(resolveRoute(null).id))
  }
})

test("all 30 songs have distinct primary and alternate uploads", () => {
  const ids = new Set<string>()
  for (const tracks of [TRACKS, MARATHI_TRACKS, KANNADA_TRACKS]) {
    expect(tracks).toHaveLength(10)
    for (const { primaryId, alternateId } of tracks) {
      expect(primaryId).not.toBe(alternateId)
      for (const id of [primaryId, alternateId]) {
        expect(id).toMatch(/^[\w-]{11}$/)
        expect(ids.has(id)).toBe(false)
        ids.add(id)
      }
    }
  }
})
