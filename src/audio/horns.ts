export const DIRECT_HORNS = ["air", "bus", "musical", "city", "bulb", "deep"] as const
export type HornId = "windtone" | "megasonic" | typeof DIRECT_HORNS[number]
export const HORN_ORDER: HornId[] = ["windtone", "megasonic", "air", "musical", "bus", "city", "bulb", "deep"]

function voice(label: string, frequencies: number[], attack: number, release: number, cutoff: number, fixed = 0) {
  return { label, frequencies, attack, release, cutoff, fixed }
}

export const HORNS = {
  windtone: voice("Windtone", [420, 500], 0.015, 0.18, 3500),
  megasonic: voice("Megasonic", [315, 395], 0.025, 0.18, 2200),
  air: voice("Air Trumpet", [366, 415, 466], 0.09, 0.18, 3200),
  bus: voice("Bus", [380, 480], 0.02, 0.09, 250),
  musical: voice("6-Pipe Musical", [220, 247, 277, 330, 370, 440], 0.015, 0.08, 2800),
  city: voice("City", [520, 650], 0.025, 0.035, 2400, 0.12),
  bulb: voice("Bulb", [340, 300], 0.01, 0.025, 900, 0.24),
  deep: voice("Deep", [180, 225], 0.12, 0.4, 1400, 0.76),
}

export function nextHornId(id: HornId): HornId {
  return HORN_ORDER[(HORN_ORDER.indexOf(id) + 1) % HORN_ORDER.length]
}

export function digitHorn(code: string): HornId | undefined {
  return /^Digit[1-6]$/.test(code) ? DIRECT_HORNS[Number(code[5]) - 1] : undefined
}

export function hornDuration(id: HornId, held: number) {
  const horn = HORNS[id]
  return horn.fixed || Math.max(0.22, held) + horn.release
}

export function canHonk(muted: boolean, count: number, distance: number) {
  return !muted && count < 2 && distance >= 0 && distance <= 80
}

// Loop a sample-clock phrase instead of relying on foreground timers for note timing.
function phrase(context: BaseAudioContext) {
  const notes = [0, 2, 4, 3, 5, 4, 2, 1, 1, 2, 2, 5]
  const step = Math.round(context.sampleRate * 0.14)
  const buffer = context.createBuffer(1, step * (notes.length + 2), context.sampleRate)
  const samples = buffer.getChannelData(0)
  notes.forEach((note, i) => {
    const length = i === notes.length - 1 ? step * 3 : step
    for (let j = 0; j < length; j++) {
      const angle = 2 * Math.PI * HORNS.musical.frequencies[note] * j / context.sampleRate
      const envelope = Math.min(1, j / 420, (length - j) / 1400) * (i === 11 ? 1 : 1 - 0.68 * j / length)
      samples[i * step + j] = envelope * (0.68 * Math.sin(angle) + 0.2 * Math.sin(angle * 2) + 0.1 * Math.sin(angle * 3))
    }
  })
  return buffer
}

export class HornBus {
  private readonly output: DynamicsCompressorNode
  private melody?: AudioBuffer
  private readonly voices = new Set<() => void>()
  private readonly traffic = new Set<() => void>()
  private muted = false
  playerSources = 0

  private readonly context: BaseAudioContext
  private readonly noise: AudioBuffer

  constructor(context: BaseAudioContext, destination: AudioNode, noise: AudioBuffer) {
    this.context = context
    this.noise = noise
    this.output = context.createDynamicsCompressor()
    this.output.threshold.value = -16
    this.output.knee.value = 6
    this.output.ratio.value = 12
    // Bound the combined output even during compressor make-up gain and overlapping taps.
    const ceiling = context.createWaveShaper()
    ceiling.curve = Float32Array.from({ length: 1025 }, (_, i) => 0.156 * Math.tanh((i / 512 - 1) / 0.156))
    this.output.connect(ceiling).connect(destination)
  }

  mute(muted: boolean) {
    this.muted = muted
    if (muted) for (const cancel of this.voices) cancel()
  }

  play(id: HornId, spatial?: { distance: number; pan: number; closing: number; duration: number; delay: number }) {
    if (this.muted || (spatial && !canHonk(this.muted, this.traffic.size, spatial.distance))) return
    const ctx = this.context
    const at = ctx.currentTime + (spatial?.delay ?? 0)
    const horn = HORNS[id]
    const pitch = spatial ? Math.max(0.92, Math.min(1.08, 340 / (340 - spatial.closing))) : 1
    const filter = ctx.createBiquadFilter()
    filter.type = id === "bus" ? "highpass" : id === "bulb" ? "bandpass" : "lowpass"
    filter.frequency.value = horn.cutoff
    filter.Q.value = id === "megasonic" ? 2.2 : 0.7
    const env = ctx.createGain()
    filter.connect(env)
    const pan = ctx.createStereoPanner()
    pan.pan.value = spatial?.pan ?? 0
    env.connect(pan).connect(this.output)
    const sources: AudioScheduledSourceNode[] = []
    const peak = (id === "bus" ? 0.07 : 0.16) * (spatial ? 0.65 * (1 - spatial.distance / 90) : 1)
    env.gain.setValueAtTime(0, at)
    env.gain.linearRampToValueAtTime(peak, at + horn.attack)
    const tone = (type: OscillatorType, hz: number, level: number, target: AudioNode | AudioParam = filter) => {
      const osc = ctx.createOscillator()
      osc.type = type
      osc.frequency.value = hz * pitch
      if (id === "bulb") osc.frequency.setValueAtTime(hz * pitch * 300 / 340, at + 0.12)
      const mix = ctx.createGain()
      mix.gain.value = level
      osc.connect(mix)
      if (target instanceof AudioParam) mix.connect(target)
      else mix.connect(target)
      sources.push(osc)
    }
    if (id === "musical") {
      const pipe = ctx.createBufferSource()
      pipe.buffer = this.melody ??= phrase(ctx)
      pipe.loop = true
      pipe.connect(filter)
      sources.push(pipe)
    } else if (id === "bulb") {
      tone("sine", 340, 0.8)
      tone("sawtooth", 340, 0.16)
      env.gain.setValueAtTime(peak, at + 0.07)
      env.gain.linearRampToValueAtTime(0, at + 0.1)
      env.gain.setValueAtTime(0, at + 0.14)
      env.gain.linearRampToValueAtTime(peak, at + 0.15)
    } else {
      for (const hz of horn.frequencies) {
        if (id === "city") tone("triangle", hz, 0.46)
        else if (id === "bus") tone("square", hz, 0.36)
        else {
          tone("sawtooth", hz, id === "air" ? 0.22 : 0.28)
          if (id === "air") tone("square", hz * 2, 0.048)
          if (id === "windtone") tone("square", hz, 0.08)
          if (id === "deep" || id === "megasonic") tone("sine", hz / 2, 0.17)
        }
      }
      if (id === "bus") {
        const tremolo = ctx.createGain()
        filter.disconnect()
        filter.connect(tremolo).connect(env)
        tone("sine", 55, 0.25, tremolo.gain)
      }
      if (id === "air") {
        const burst = ctx.createBufferSource()
        burst.buffer = this.noise
        const gain = ctx.createGain()
        gain.gain.setValueAtTime(0.16, at)
        gain.gain.linearRampToValueAtTime(0, at + 0.085)
        burst.connect(gain).connect(filter)
        sources.push(burst)
      }
    }
    let remaining = sources.length
    const cancel = () => {
      env.disconnect()
      for (const source of sources) source.stop()
    }
    this.voices.add(cancel)
    if (spatial) this.traffic.add(cancel)
    else this.playerSources += remaining
    for (const source of sources) {
      source.onended = () => {
        source.disconnect()
        if (!spatial) this.playerSources--
        if (--remaining === 0) {
          pan.disconnect()
          this.voices.delete(cancel)
          this.traffic.delete(cancel)
        }
      }
      source.start(at)
    }
    const release = (held: number) => {
      const end = at + hornDuration(id, held)
      env.gain.setValueAtTime(peak, end - horn.release)
      env.gain.linearRampToValueAtTime(0, end)
      for (const source of sources) source.stop(end)
    }
    if (spatial || horn.fixed) release(spatial?.duration ?? 0)
    else return () => release(ctx.currentTime - at)
  }
}
