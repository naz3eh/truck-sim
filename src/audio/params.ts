export interface BrakeSample {
  time: number
  brake: number
  speedKmh: number
}

export function engineFrequency(rpm: number): number {
  return (rpm / 60) * 3
}

export function engineFilterCutoff(rpm: number, throttle: number): number {
  const rpmPart = 180 + Math.max(0, Math.min(1, (rpm - 700) / 1700)) * 720
  return rpmPart + Math.max(0, Math.min(1, throttle)) * 300
}

export function turboFrequency(boost: number): number {
  return 1400 + Math.max(0, Math.min(1, boost)) * 2800
}

export function airBrakeTrigger(history: BrakeSample[]): boolean {
  if (history.length < 2) return false
  const latest = history[history.length - 1]
  const previous = history[history.length - 2]
  if (!(previous.brake >= 0.15 && latest.brake < 0.15)) return false
  if (latest.speedKmh < 5 && previous.speedKmh < 5) return false
  let held = 0
  for (let i = history.length - 2; i > 0; i -= 1) {
    const sample = history[i]
    if (sample.brake < 0.5) break
    held += sample.time - history[i - 1].time
    if (held >= 0.6) return true
  }
  return false
}
