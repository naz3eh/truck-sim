import * as THREE from "three"

export interface DeckDisplayState {
  title: string
  artist: string
  film: string
  playing: boolean
  muted: boolean
  status: string
}

export class DeckDisplay {
  readonly texture: THREE.CanvasTexture
  private readonly canvas = document.createElement("canvas")
  private accumulator = 1
  private scroll = 0
  private last?: DeckDisplayState
  private scrolling = false

  constructor() {
    this.canvas.width = 256
    this.canvas.height = 64
    this.texture = new THREE.CanvasTexture(this.canvas)
    this.texture.colorSpace = THREE.SRGBColorSpace
    this.draw({ title: "Highway 90s", artist: "the 90s radio", film: "", playing: false, muted: false, status: "idle" })
  }

  update(dt: number, state: DeckDisplayState): void {
    this.accumulator += dt
    const previous = this.last
    const trackChanged = previous?.title !== state.title || previous.artist !== state.artist || previous.film !== state.film
    if (!trackChanged && previous.playing === state.playing && previous.muted === state.muted &&
        (!this.scrolling || this.accumulator < 1 / 12)) return
    this.last = state
    this.accumulator = 0
    this.scroll = trackChanged ? 0 : this.scroll + 1
    this.draw(state)
  }

  private draw(state: DeckDisplayState): void {
    const ctx = this.canvas.getContext("2d")
    if (!ctx) return
    ctx.fillStyle = "#120903"
    ctx.fillRect(0, 0, 256, 64)
    ctx.fillStyle = "#2a1505"
    ctx.fillRect(3, 3, 250, 58)
    ctx.fillStyle = "#ffb347"
    ctx.shadowColor = "#ff8d24"
    ctx.shadowBlur = 5
    ctx.font = '700 18px "Geist Variable", sans-serif'
    const title = state.title || "Radio off"
    const width = Math.max(1, ctx.measureText(title).width)
    let x = 8
    this.scrolling = width > 172
    if (this.scrolling) x = 8 - (this.scroll % Math.ceil(width + 40))
    if (x < -width) x = 8
    ctx.fillText(title, x, 24)
    ctx.shadowBlur = 0
    ctx.font = '400 12px "Geist Variable", sans-serif'
    const subtitle = `${state.artist}${state.film ? `, ${state.film}` : ""}`
    ctx.fillText(subtitle.slice(0, 34), 8, 43)
    ctx.font = '700 17px "Geist Variable", sans-serif'
    ctx.fillText(state.playing ? "▶" : "Ⅱ", 218, 24)
    if (state.muted) {
      ctx.fillStyle = "#ff6d4a"
      ctx.fillText("M", 218, 47)
    }
    ctx.fillStyle = "#8f5a24"
    ctx.fillRect(6, 54, 244, 2)
    this.texture.needsUpdate = true
  }
}
