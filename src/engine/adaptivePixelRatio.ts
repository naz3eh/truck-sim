export class AdaptivePixelRatio {
  private ratio: number
  private readonly min: number
  private readonly max: number
  private elapsed = 0
  private windowTime = 0
  private windowTotal = 0
  private windowCount = 0
  private fastTime = 0
  private lastChangeAt = -10

  constructor(min: number, max: number, start: number) {
    this.min = min
    this.max = max
    this.ratio = Math.min(max, Math.max(min, start))
  }

  get value(): number {
    return this.ratio
  }

  step(frameMs: number, dt: number, active = true): number {
    if (!active) return this.ratio
    this.elapsed += dt
    this.windowTime += dt
    this.windowTotal += frameMs
    this.windowCount += 1
    if (this.windowTime < 1) return this.ratio
    const average = this.windowTotal / Math.max(1, this.windowCount)
    this.windowTime = 0
    this.windowTotal = 0
    this.windowCount = 0
    if (this.elapsed < 3 || this.elapsed - this.lastChangeAt < 1) {
      if (average < 12) this.fastTime += 1
      else this.fastTime = 0
      return this.ratio
    }
    if (average > 20 && this.ratio > this.min) {
      this.ratio = Math.max(this.min, Math.round((this.ratio - 0.1) * 10) / 10)
      this.lastChangeAt = this.elapsed
      this.fastTime = 0
      return this.ratio
    }
    if (average < 12) {
      this.fastTime += 1
      if (this.fastTime >= 2 && this.ratio < this.max) {
        this.ratio = Math.min(this.max, Math.round((this.ratio + 0.1) * 10) / 10)
        this.lastChangeAt = this.elapsed
        this.fastTime = 0
      }
    } else {
      this.fastTime = 0
    }
    return this.ratio
  }
}
