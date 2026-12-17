import { ExternalStore } from "@/engine/store"
import { currentTrack, currentVideoId, initialRadioState, reduceRadio, shuffledOrder, type RadioEffect, type RadioState } from "@/radio/radioMachine"
import { route } from "@/engine/routes"
import { tracksForRoute } from "./playlists"

export interface RadioPlayerAdapter {
  getVideoData?(): { video_id?: string; title?: string; author?: string }
  loadVideoById(videoId: string): void
  playVideo(): void
  pauseVideo(): void
  mute(): void
  unMute(): void
  setVolume(volume: number): void
  destroy?: () => void
}

interface YTPlayerEvent {
  data: number
}

interface YTErrorEvent {
  data: number
}

interface YTPlayerOptions {
  width: number
  height: number
  host: string
  playerVars: Record<string, number | string>
  events: {
    onReady: () => void
    onStateChange: (event: YTPlayerEvent) => void
    onError: (event: YTErrorEvent) => void
    onAutoplayBlocked?: () => void
  }
}

interface YTNamespace {
  Player: new (element: HTMLElement, options: YTPlayerOptions) => RadioPlayerAdapter
  PlayerState?: {
    ENDED?: number
    PLAYING?: number
    PAUSED?: number
    BUFFERING?: number
    CUED?: number
  }
}

declare global {
  interface Window {
    YT?: YTNamespace
    onYouTubeIframeAPIReady?: () => void
  }
}

function cryptoRandom(): number {
  const values = new Uint32Array(1)
  crypto.getRandomValues(values)
  return values[0] / 4294967296
}

function nowSeconds(): number {
  return performance.now() / 1000
}

export class RadioController {
  readonly tracks = tracksForRoute(route.id)
  readonly store = new ExternalStore<RadioState>(initialRadioState(shuffledOrder(this.tracks.length, cryptoRandom), undefined, this.tracks))
  player: RadioPlayerAdapter | null = null
  private mountElement: HTMLElement | null = null
  private startRequested = false
  private scriptRequested = false
  private apiReady = false
  private readonly watchdog: number

  constructor() {
    this.watchdog = window.setInterval(() => {
      if (this.store.getSnapshot().status !== "idle") this.dispatch({ type: "tick", now: nowSeconds() })
    }, 500)
  }

  mount(element: HTMLElement): void {
    if (this.mountElement === element) return
    this.mountElement = element
    this.createPlayerWhenReady()
  }

  start(): void {
    this.startRequested = true
    this.dispatch({ type: "start", now: nowSeconds() })
    this.loadScript()
    this.createPlayerWhenReady()
  }

  command(command: "next" | "previous" | "play" | "pause" | "togglePause"): void {
    this.dispatch({ type: "command", command, now: nowSeconds() })
  }

  setMuted(muted: boolean): void {
    this.dispatch({ type: "setMute", muted })
  }

  setVolume(volume: number): void {
    this.dispatch({ type: "setVolume", volume })
  }

  pauseForGame(): void {
    if (this.store.getSnapshot().status === "playing") this.command("pause")
  }

  resumeForGame(): void {
    if (this.store.getSnapshot().status === "paused") this.command("play")
  }

  currentTrack() {
    return currentTrack(this.store.getSnapshot())
  }

  request(id: string) {
    this.dispatch({ type: "request", id, now: nowSeconds() })
  }

  currentVideoId(): string {
    return currentVideoId(this.store.getSnapshot())
  }

  dispose(): void {
    window.clearInterval(this.watchdog)
    this.player?.destroy?.()
  }

  private dispatch(event: Parameters<typeof reduceRadio>[1]): void {
    const transition = reduceRadio(this.store.getSnapshot(), event)
    this.store.replace(transition.state)
    for (const effect of transition.effects) this.applyEffect(effect)
  }

  private applyEffect(effect: RadioEffect): void {
    if (!this.player) return
    if (effect.type === "load") this.player.loadVideoById(effect.videoId)
    else if (effect.type === "play") this.player.playVideo()
    else if (effect.type === "pause") this.player.pauseVideo()
    else if (effect.type === "mute") this.player.mute()
    else if (effect.type === "unmute") this.player.unMute()
    else this.player.setVolume(effect.volume)
  }

  private markHiddenPlayer(): void {
    window.setTimeout(() => {
      const shell = this.mountElement?.closest(".radio-player-shell")
      for (const iframe of shell?.querySelectorAll("iframe") ?? []) {
        iframe.setAttribute("tabindex", "-1")
        iframe.setAttribute("aria-hidden", "true")
      }
    }, 0)
  }

  private loadScript(): void {
    if (this.scriptRequested) return
    this.scriptRequested = true
    if (window.YT?.Player) {
      this.apiReady = true
      return
    }
    const previous = window.onYouTubeIframeAPIReady
    window.onYouTubeIframeAPIReady = () => {
      previous?.()
      this.apiReady = true
      this.createPlayerWhenReady()
    }
    const script = document.createElement("script")
    script.src = "https://www.youtube.com/iframe_api"
    script.async = true
    document.head.appendChild(script)
  }

  private createPlayerWhenReady(): void {
    if (!this.startRequested || !this.mountElement || this.player) return
    if (!this.apiReady && !window.YT?.Player) return
    const yt = window.YT
    if (!yt?.Player) return
    this.mountElement.textContent = ""
    const host = document.createElement("div")
    this.mountElement.appendChild(host)
    this.player = new yt.Player(host, {
      width: 356,
      height: 200,
      host: "https://www.youtube-nocookie.com",
      playerVars: {
        playsinline: 1,
        controls: 0,
        disablekb: 1,
        rel: 0,
        modestbranding: 1,
        origin: window.location.origin,
        enablejsapi: 1,
      },
      events: {
        onReady: () => {
          this.markHiddenPlayer()
          this.dispatch({ type: "ready", now: nowSeconds() })
          this.player?.setVolume(this.store.getSnapshot().volume)
          const state = this.store.getSnapshot()
          if (state.status === "loading" || state.status === "blocked" || state.status === "paused") {
            this.player?.loadVideoById(currentVideoId(state))
          }
        },
        onStateChange: (event) => {
          const states = yt.PlayerState ?? {}
          const ended = states.ENDED ?? 0
          const playing = states.PLAYING ?? 1
          const paused = states.PAUSED ?? 2
          const buffering = states.BUFFERING ?? 3
          const cued = states.CUED ?? 5
          const state = event.data === ended ? "ended" : event.data === playing ? "playing" : event.data === paused ? "paused" : event.data === buffering ? "buffering" : event.data === cued ? "cued" : null
          if (state === "playing") {
            const request = this.store.getSnapshot().request
            const data = request && this.player?.getVideoData?.()
            if (request && data?.video_id === request.primaryId && data.title) {
              this.store.set({ request: { ...request, title: data.title, artists: data.author || "YouTube" } })
            }
          }
          if (state) this.dispatch({ type: "playerState", state, now: nowSeconds() })
        },
        onError: (event) => {
          this.dispatch({ type: "error", code: event.data, now: nowSeconds() })
        },
        onAutoplayBlocked: () => {
          this.dispatch({ type: "autoplayBlocked", now: nowSeconds() })
        },
      },
    })
    this.markHiddenPlayer()
  }
}
