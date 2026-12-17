import { describe, expect, it } from "vitest"
import { currentVideoId, initialRadioState, reduceRadio, shuffledOrder, type RadioEffect, type RadioState } from "@/radio/radioMachine"
import { TRACKS } from "@/radio/tracks"

function apply(state: RadioState, event: Parameters<typeof reduceRadio>[1]): { state: RadioState; effects: RadioEffect[] } {
  return reduceRadio(state, event)
}

function started(): RadioState {
  const order = TRACKS.map((_, index) => index)
  const result = apply(initialRadioState(order), { type: "start", now: 0 })
  expect(result.effects[0]).toEqual({ type: "load", videoId: TRACKS[0].primaryId })
  return result.state
}

describe("radio state machine", () => {
  it("loads the first track and reaches playing", () => {
    let state = started()
    expect(state.status).toBe("loading")
    const result = apply(state, { type: "playerState", state: "playing", now: 1 })
    state = result.state
    expect(state.status).toBe("playing")
    expect(state.startedOnce).toBe(true)
  })

  it.each([150, 101, 100, 5, 2])("error %i on the primary loads the alternate", (code) => {
    const state = started()
    const result = apply(state, { type: "error", code, now: 1 })
    expect(result.effects[0]).toEqual({ type: "load", videoId: TRACKS[0].alternateId })
    expect(result.state.usingAlternate).toBe(true)
  })

  it("skips to the next track when the alternate also fails", () => {
    let state = started()
    state = apply(state, { type: "error", code: 150, now: 1 }).state
    const result = apply(state, { type: "error", code: 150, now: 2 })
    expect(result.effects[0]).toEqual({ type: "load", videoId: TRACKS[1].primaryId })
    expect(result.state.orderIndex).toBe(1)
    expect(result.state.usingAlternate).toBe(false)
    expect(result.state.message).toContain("Skipped")
  })

  it("error 153 stops with the referrer message and no loop", () => {
    const state = started()
    const result = apply(state, { type: "error", code: 153, now: 1 })
    expect(result.state.status).toBe("failed")
    expect(result.state.message).toContain("could not identify")
    expect(result.effects).toEqual([])
    const later = apply(result.state, { type: "tick", now: 30 })
    expect(later.effects).toEqual([])
  })

  it("ten consecutive failures stop the radio", () => {
    let state = started()
    let now = 1
    for (let failure = 0; failure < 10; failure += 1) {
      state = apply(state, { type: "error", code: 150, now }).state
      now += 1
      state = apply(state, { type: "error", code: 150, now }).state
      now += 1
    }
    expect(state.status).toBe("failed")
    expect(state.message).toBe("Radio unavailable right now")
  })

  it("autoplay block is recoverable by a user play", () => {
    let state = started()
    state = apply(state, { type: "autoplayBlocked", now: 1 }).state
    expect(state.status).toBe("blocked")
    const play = apply(state, { type: "command", command: "play", now: 2 })
    expect(play.effects).toEqual([{ type: "play" }])
    state = apply(play.state, { type: "playerState", state: "playing", now: 3 }).state
    expect(state.status).toBe("playing")
    expect(state.blockedEver).toBe(false)
  })

  it("a first playback cued for four seconds becomes blocked", () => {
    let state = started()
    state = apply(state, { type: "playerState", state: "cued", now: 1 }).state
    state = apply(state, { type: "tick", now: 5.1 }).state
    expect(state.status).toBe("blocked")
  })

  it("ended advances and next wraps", () => {
    let state = started()
    state = apply(state, { type: "playerState", state: "ended", now: 1 }).state
    expect(state.orderIndex).toBe(1)
    state.orderIndex = state.order.length - 1
    state = apply(state, { type: "command", command: "next", now: 2 }).state
    expect(state.orderIndex).toBe(0)
  })

  it("previous wraps, restarts after three seconds, and goes back within three seconds", () => {
    let state = started()
    state = apply(state, { type: "playerState", state: "playing", now: 1 }).state
    let result = apply(state, { type: "command", command: "previous", now: 2 })
    expect(result.state.orderIndex).toBe(state.order.length - 1)
    state = result.state
    state = apply(state, { type: "playerState", state: "playing", now: 10 }).state
    result = apply(state, { type: "command", command: "previous", now: 14.1 })
    expect(result.effects[0]).toEqual({ type: "load", videoId: currentVideoId(state) })
  })

  it("the loading watchdog skips after twelve seconds", () => {
    const state = started()
    const result = apply(state, { type: "tick", now: 12.1 })
    expect(result.effects[0]?.type).toBe("load")
    expect(result.state.orderIndex).toBe(1)
  })

  it("the shuffle visits each track once before repeating", () => {
    let seed = 3
    const random = () => {
      seed = (seed * 16807) % 2147483647
      return (seed - 1) / 2147483646
    }
    const order = shuffledOrder(TRACKS.length, random)
    expect(order).toHaveLength(TRACKS.length)
    expect(new Set(order).size).toBe(TRACKS.length)
    expect(order).not.toEqual(TRACKS.map((_, index) => index))
  })

  it("updates mute and volume effects", () => {
    const state = started()
    const muted = apply(state, { type: "setMute", muted: true })
    expect(muted.effects).toEqual([{ type: "mute" }])
    const volume = apply(muted.state, { type: "setVolume", volume: 61.6 })
    expect(volume.state.volume).toBe(62)
    expect(volume.effects).toEqual([{ type: "volume", volume: 62 }])
  })
})

it("plays a request once and preserves the shuffled route order", () => {
  const route = started()
  const id = "nOAZPu20PFY"
  const request = apply(route, { type: "request", id, now: 2 })
  expect(request.effects).toEqual([{ type: "load", videoId: id }])
  const ended = apply(request.state, { type: "playerState", state: "ended", now: 12 })
  expect(currentVideoId(ended.state)).toBe(TRACKS[1].primaryId)
  expect(ended.state.order).toEqual(route.order)
  const failed = apply(request.state, { type: "error", code: 150, now: 3 })
  expect(currentVideoId(failed.state)).toBe(currentVideoId(route))
  expect(failed.state.request).toBeUndefined()
})
