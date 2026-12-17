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
  private recoverAfter = 0

  constructor(min: number, max: number, start: number) {
    this.min = min
    this.max = max
    this.ratio = Math.min(max, Math.max(min, start))
  }

  get value(): number {
    return this.ratio
  }

  get atFloor(): boolean {
    return this.ratio <= this.min
  }

  step(frameMs: number, dt: number, active = true): number {
    if (!active) return this.ratio
    this.elapsed += dt
    this.windowTime += dt
    // One shader compile or tab switch should not cause a resolution drop.
    this.windowTotal += Math.min(frameMs, 50)
    this.windowCount += 1
    if (this.windowTime < 1) return this.ratio
    const average = this.windowTotal / Math.max(1, this.windowCount)
    this.windowTime = 0
    this.windowTotal = 0
    this.windowCount = 0
    if (this.elapsed < 2 || this.elapsed - this.lastChangeAt < .95) return this.ratio
    if (average > 18.5 && !this.atFloor) {
      // Pixel cost grows with area. Drop farther when multiple refreshes are missed.
      const target = this.ratio * Math.sqrt(16.67 / average)
      this.ratio = Math.max(this.min, Math.floor(target * 10) / 10)
      this.recoverAfter = this.elapsed + 8
      this.lastChangeAt = this.elapsed
      this.fastTime = 0
      return this.ratio
    }
    // A 60 Hz display cannot report an 8 ms frame even with GPU headroom.
    if (average < 17.2 && this.elapsed >= this.recoverAfter) {
      this.fastTime += 1
      if (this.fastTime >= (average < 12 ? 2 : 6) && this.ratio < this.max) {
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
