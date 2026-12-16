import { describe, expect, it } from "vitest"
import { mixUrl } from "@/config"
import { TRACKS } from "@/radio/tracks"

describe("radio playlist", () => {
  it("has ten tracks with valid shaped ids", () => {
    expect(TRACKS).toHaveLength(10)
    for (const track of TRACKS) {
      expect(track.primaryId).toMatch(/^[A-Za-z0-9_-]{11}$/)
      expect(track.alternateId).toMatch(/^[A-Za-z0-9_-]{11}$/)
    }
  })

  it("has no duplicate primary or alternate ids", () => {
    const ids = TRACKS.flatMap((track) => [track.primaryId, track.alternateId])
    expect(new Set(ids).size).toBe(ids.length)
  })

  it("builds the mix link from all primary ids", () => {
    for (const track of TRACKS) expect(mixUrl("delhi-jaipur")).toContain(track.primaryId)
  })
})
