import { TRACKS } from "./tracks"

export type RadioStatus = "idle" | "loading" | "playing" | "paused" | "blocked" | "failed"

export interface RadioState {
  request?: typeof TRACKS[number]
  readonly tracks: typeof TRACKS
  status: RadioStatus
  order: number[]
  orderIndex: number
  usingAlternate: boolean
  consecutiveFailures: number
  volume: number
  muted: boolean
  loadingSince: number
  cuedSince: number
  songStartedAt: number
  startedOnce: boolean
  blockedEver: boolean
  message: string
  failedVideoId: string
  skippingUntil: number
}

export type RadioEffect =
  | { type: "load"; videoId: string }
  | { type: "play" }
  | { type: "pause" }
  | { type: "mute" }
  | { type: "unmute" }
  | { type: "volume"; volume: number }

export type RadioEvent =
  | { type: "request"; id: string; now: number }
  | { type: "start"; now: number }
  | { type: "ready"; now: number }
  | { type: "playerState"; state: "ended" | "playing" | "paused" | "buffering" | "cued"; now: number }
  | { type: "error"; code: number; now: number }
  | { type: "autoplayBlocked"; now: number }
  | { type: "command"; command: "next" | "previous" | "play" | "pause" | "togglePause"; now: number }
  | { type: "setMute"; muted: boolean }
  | { type: "setVolume"; volume: number }
  | { type: "tick"; now: number }

export interface RadioTransition {
  state: RadioState
  effects: RadioEffect[]
}

const REFERRER_MESSAGE = "The radio could not identify this page to YouTube. Reload, or open the mix on YouTube."
const UNAVAILABLE_MESSAGE = "Radio unavailable right now"
const SKIP_MESSAGE = "This song cannot be played here. Skipped."

export function shuffledOrder(count: number, random: () => number): number[] {
  const order = Array.from({ length: count }, (_, index) => index)
  for (let i = order.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1))
    ;[order[i], order[j]] = [order[j], order[i]]
  }
  return order
}

export function initialRadioState(order: number[], volume = 55, tracks = TRACKS): RadioState {
  return {
    tracks,
    status: "idle",
    order,
    orderIndex: 0,
    usingAlternate: false,
    consecutiveFailures: 0,
    volume,
    muted: false,
    loadingSince: 0,
    cuedSince: 0,
    songStartedAt: 0,
    startedOnce: false,
    blockedEver: false,
    message: "",
    failedVideoId: "",
    skippingUntil: 0,
  }
}

export function currentTrackIndex(state: RadioState): number {
  return state.order[state.orderIndex] ?? 0
}

export function currentTrack(state: RadioState) {
  return state.request ?? state.tracks[currentTrackIndex(state)]
}

export function currentVideoId(state: RadioState): string {
  const track = currentTrack(state)
  return state.usingAlternate ? track.alternateId : track.primaryId
}

function cloneState(state: RadioState): RadioState {
  return { ...state, order: [...state.order] }
}

function loadEffect(state: RadioState): RadioEffect {
  return { type: "load", videoId: currentVideoId(state) }
}

function loadCurrent(state: RadioState, now: number): RadioTransition {
  const next = cloneState(state)
  next.status = "loading"
  next.loadingSince = now
  next.cuedSince = 0
  return { state: next, effects: [loadEffect(next)] }
}

function advance(state: RadioState, direction: 1 | -1, now: number): RadioTransition {
  const next = cloneState(state)
  next.request = undefined
  next.orderIndex = (next.orderIndex + direction + next.order.length) % next.order.length
  next.usingAlternate = false
  next.songStartedAt = now
  next.message = ""
  next.failedVideoId = ""
  return loadCurrent(next, now)
}

function failUnavailable(state: RadioState): RadioTransition {
  const next = cloneState(state)
  next.status = "failed"
  next.message = UNAVAILABLE_MESSAGE
  next.failedVideoId = ""
  return { state: next, effects: [] }
}

function failCurrentTrack(state: RadioState, now: number): RadioTransition {
  const next = cloneState(state)
  if (state.request) {
    next.request = undefined
    next.message = "YouTube could not play that link. Returning to the route mix."
    next.skippingUntil = now + 5
    return loadCurrent(next, now)
  }
  next.consecutiveFailures += 1
  if (next.consecutiveFailures >= next.order.length) return failUnavailable(next)
  next.orderIndex = (next.orderIndex + 1) % next.order.length
  next.usingAlternate = false
  next.message = SKIP_MESSAGE
  next.skippingUntil = now + 1
  return loadCurrent(next, now)
}

function handleError(state: RadioState, code: number, now: number): RadioTransition {
  if (code === 153) {
    const next = cloneState(state)
    next.status = "failed"
    next.message = REFERRER_MESSAGE
    next.failedVideoId = ""
    return { state: next, effects: [] }
  }
  if (![2, 5, 100, 101, 150].includes(code)) return { state, effects: [] }
  if (state.request) return failCurrentTrack(state, now)
  if (!state.usingAlternate) {
    const next = cloneState(state)
    next.usingAlternate = true
    next.message = SKIP_MESSAGE
    next.failedVideoId = currentVideoId(state)
    next.skippingUntil = now + 1
    return loadCurrent(next, now)
  }
  const failing = cloneState(state)
  failing.failedVideoId = currentVideoId(state)
  return failCurrentTrack(failing, now)
}

export function reduceRadio(state: RadioState, event: RadioEvent): RadioTransition {
  switch (event.type) {
    case "request": {
      const request = { title: "Your YouTube request", artists: "YouTube", film: "", primaryId: event.id, alternateId: "" }
      return loadCurrent({ ...state, request, usingAlternate: false, message: "", failedVideoId: "", consecutiveFailures: 0 }, event.now)
    }
    case "start": {
      if (state.status !== "idle" && state.status !== "failed") return { state, effects: [] }
      const next = cloneState(state)
      next.consecutiveFailures = 0
      next.message = ""
      return loadCurrent(next, event.now)
    }
    case "ready":
      return { state, effects: [] }
    case "playerState": {
      if (event.state === "playing") {
        const next = cloneState(state)
        next.status = "playing"
        next.consecutiveFailures = 0
        next.startedOnce = true
        next.blockedEver = false
        next.songStartedAt = event.now
        next.loadingSince = 0
        next.cuedSince = 0
        if (event.now > next.skippingUntil) {
          next.message = ""
          next.failedVideoId = ""
        }
        return { state: next, effects: [] }
      }
      if (event.state === "paused") {
        if (state.status === "failed" || state.status === "blocked") return { state, effects: [] }
        const next = cloneState(state)
        next.status = "paused"
        return { state: next, effects: [] }
      }
      if (event.state === "buffering") {
        if (state.status === "failed" || state.status === "blocked") return { state, effects: [] }
        const next = cloneState(state)
        next.status = "loading"
        if (next.loadingSince === 0) next.loadingSince = event.now
        return { state: next, effects: [] }
      }
      if (event.state === "cued") {
        if (state.status === "failed" || state.status === "blocked") return { state, effects: [] }
        const next = cloneState(state)
        next.status = "loading"
        if (next.cuedSince === 0) next.cuedSince = event.now
        if (next.loadingSince === 0) next.loadingSince = event.now
        return { state: next, effects: [] }
      }
      return advance(state, 1, event.now)
    }
    case "error":
      return handleError(state, event.code, event.now)
    case "autoplayBlocked": {
      if (state.startedOnce) return { state, effects: [] }
      const next = cloneState(state)
      next.status = "blocked"
      next.blockedEver = true
      return { state: next, effects: [] }
    }
    case "command": {
      if (event.command === "next") return advance(state, 1, event.now)
      if (event.command === "previous") {
        const restart = state.status === "playing" && event.now - state.songStartedAt >= 3
        if (restart) {
          const next = cloneState(state)
          next.songStartedAt = event.now
          return loadCurrent(next, event.now)
        }
        return advance(state, -1, event.now)
      }
      if (event.command === "play" || event.command === "togglePause") {
        if (state.status === "playing" && event.command === "togglePause") {
          const next = cloneState(state)
          next.status = "paused"
          return { state: next, effects: [{ type: "pause" }] }
        }
        const next = cloneState(state)
        if (next.status === "blocked") next.status = "loading"
        return { state: next, effects: [{ type: "play" }] }
      }
      if (event.command === "pause") {
        const next = cloneState(state)
        if (next.status === "playing" || next.status === "loading") next.status = "paused"
        return { state: next, effects: [{ type: "pause" }] }
      }
      return { state, effects: [] }
    }
    case "setMute": {
      const next = cloneState(state)
      next.muted = event.muted
      return { state: next, effects: [event.muted ? { type: "mute" } : { type: "unmute" }] }
    }
    case "setVolume": {
      const volume = Math.max(0, Math.min(100, Math.round(event.volume)))
      const next = cloneState(state)
      next.volume = volume
      return { state: next, effects: [{ type: "volume", volume }] }
    }
    case "tick": {
      if (state.status !== "loading") return { state, effects: [] }
      if (!state.startedOnce && state.cuedSince > 0 && event.now - state.cuedSince >= 4) {
        const next = cloneState(state)
        next.status = "blocked"
        next.blockedEver = true
        return { state: next, effects: [] }
      }
      if (event.now - state.loadingSince >= 12) {
        return failCurrentTrack(state, event.now)
      }
      return { state, effects: [] }
    }
  }
}

export function radioAnnouncement(state: RadioState): string {
  if (state.status === "failed") return state.message
  if (state.message) return state.message
  const track = currentTrack(state)
  if (state.request) return track.title
  return `${track.title}, ${track.artists}, ${track.film}`
}
