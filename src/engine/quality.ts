import { QUALITY, type QualityTier } from "@/config"

export class QualityManager {
  tier: QualityTier = "high"
  forced = false
  softwareRenderer = false
  private frameTotal = 0
  private frameCount = 0
  private slowTime = 0
  private fastTime = 0
  private lastStepUp = -100
  private elapsed = 0
  onTierChange: ((tier: QualityTier) => void) | null = null

  constructor(rendererString: string, url: string) {
    this.softwareRenderer = /swiftshader|llvmpipe|software/i.test(rendererString)
    if (this.softwareRenderer) this.tier = "low"
    const params = new URLSearchParams(new URL(url, window.location.href).search)
    const requested = params.get("quality")
    if (requested === "low" || requested === "medium" || requested === "high") {
      this.tier = requested
      this.forced = true
    }
  }

  get settings() {
    return QUALITY[this.tier]
  }

  frame(dt: number, hidden: boolean, paused: boolean, atFloor = true): void {
    if (this.forced || hidden || paused) return
    this.elapsed += dt
    this.frameTotal += dt
    this.frameCount += 1
    const average = this.frameTotal / Math.max(1, this.frameCount)
    if (atFloor && average > 0.022) this.slowTime += dt
    else this.slowTime = 0
    if (average < 0.011) this.fastTime += dt
    else this.fastTime = 0
    if (this.frameTotal >= 3) {
      this.frameTotal = 0
      this.frameCount = 0
    }
    if (this.slowTime >= 3) {
      this.slowTime = 0
      if (this.tier === "high") this.setTier("medium")
      else if (this.tier === "medium") this.setTier("low")
    }
    if (this.fastTime >= 10 && this.elapsed - this.lastStepUp > 30) {
      this.fastTime = 0
      this.lastStepUp = this.elapsed
      if (this.tier === "low") this.setTier("medium")
      else if (this.tier === "medium") this.setTier("high")
    }
  }

  setTier(tier: QualityTier): void {
    if (this.tier === tier) return
    this.frameCount = this.frameTotal = this.fastTime = this.slowTime = 0
    this.tier = tier
    this.onTierChange?.(tier)
  }
}
