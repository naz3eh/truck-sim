import { HORNS, nextHornId, type HornId } from "./horns"
import { turboFrequency } from "./params"

export class SfxBank {
  private readonly context: AudioContext
  private readonly destination: AudioNode
  hornActive = false
  hornGainValue = 0
  private hornGain: GainNode | null = null
  private hornOscillators: AudioScheduledSourceNode[] = []
  private hornTimer = 0
  hornType: HornId = "windtone"
  hornChanges = 0
  private readonly turboOsc: OscillatorNode
  private readonly turboGain: GainNode
  private readonly rainGain: GainNode
  private readonly rainPatter: GainNode
  private readonly scrapeGain: GainNode
  private readonly scrapeSource: AudioBufferSourceNode
  airBrakeCount = 0
  wiperThumpCount = 0
  starterCount = 0
  whooshCount = 0

  constructor(context: AudioContext, destination: AudioNode, whiteNoise: AudioBuffer, pinkNoise: AudioBuffer) {
    this.context = context
    this.destination = destination
    this.turboOsc = context.createOscillator()
    this.turboOsc.type = "sine"
    this.turboGain = context.createGain()
    this.turboGain.gain.value = 0
    this.turboOsc.connect(this.turboGain)
    this.turboGain.connect(destination)
    this.turboOsc.start()

    const roof = context.createBufferSource()
    roof.buffer = pinkNoise
    roof.loop = true
    const roofFilter = context.createBiquadFilter()
    roofFilter.type = "bandpass"
    roofFilter.frequency.value = 1200
    this.rainGain = context.createGain()
    this.rainGain.gain.value = 0
    roof.connect(roofFilter)
    roofFilter.connect(this.rainGain)
    this.rainGain.connect(destination)
    roof.start()

    const patter = context.createBufferSource()
    patter.buffer = whiteNoise
    patter.loop = true
    const patterFilter = context.createBiquadFilter()
    patterFilter.type = "highpass"
    patterFilter.frequency.value = 2500
    this.rainPatter = context.createGain()
    this.rainPatter.gain.value = 0
    patter.connect(patterFilter)
    patterFilter.connect(this.rainPatter)
    this.rainPatter.connect(destination)
    patter.start()

    this.scrapeSource = context.createBufferSource()
    this.scrapeSource.buffer = whiteNoise
    this.scrapeSource.loop = true
    const scrapeFilter = context.createBiquadFilter()
    scrapeFilter.type = "bandpass"
    scrapeFilter.frequency.value = 700
    scrapeFilter.Q.value = 4
    this.scrapeGain = context.createGain()
    this.scrapeGain.gain.value = 0
    this.scrapeSource.connect(scrapeFilter)
    scrapeFilter.connect(this.scrapeGain)
    this.scrapeGain.connect(destination)
    this.scrapeSource.start()
  }

  starter(): void {
    this.starterCount += 1
    const at = this.context.currentTime
    const osc = this.context.createOscillator()
    osc.type = "sawtooth"
    osc.frequency.setValueAtTime(42, at)
    osc.frequency.linearRampToValueAtTime(95, at + 1.1)
    const gain = this.context.createGain()
    gain.gain.setValueAtTime(0.0001, at)
    gain.gain.exponentialRampToValueAtTime(0.12, at + 0.08)
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 1.1)
    const filter = this.context.createBiquadFilter()
    filter.type = "lowpass"
    filter.frequency.value = 450
    osc.connect(filter)
    filter.connect(gain)
    gain.connect(this.destination)
    osc.start(at)
    osc.stop(at + 1.15)
  }

  cycleHorn(): HornId {
    const wasActive = this.hornActive
    if (wasActive) this.setHorn(false)
    this.hornType = nextHornId(this.hornType)
    this.hornChanges += 1
    if (wasActive) this.setHorn(true)
    return this.hornType
  }

  setHorn(active: boolean): void {
    if (active === this.hornActive) return
    this.hornActive = active
    const at = this.context.currentTime
    window.clearTimeout(this.hornTimer)
    this.hornTimer = 0
    if (!active) {
      if (this.hornGain) {
        const release = HORNS[this.hornType].release
        this.hornGain.gain.cancelScheduledValues(at)
        this.hornGain.gain.setTargetAtTime(0, at, release / 4)
        const gain = this.hornGain
        const sources = this.hornOscillators
        window.setTimeout(() => {
          for (const source of sources) {
            try { source.stop() } catch { void 0 }
            source.disconnect()
          }
          gain.disconnect()
        }, Math.max(220, release * 1000 + 80))
      }
      this.hornGain = null
      this.hornOscillators = []
      this.hornGainValue = 0
      return
    }

    const horn = HORNS[this.hornType]
    const gain = this.context.createGain()
    gain.gain.setValueAtTime(0.0001, at)
    gain.gain.exponentialRampToValueAtTime(0.2, at + horn.attack)
    const filter = this.context.createBiquadFilter()
    filter.type = "lowpass"
    filter.frequency.value = horn.lowpass
    filter.Q.value = horn.resonance
    filter.connect(gain)
    gain.connect(this.destination)
    this.hornGain = gain
    this.hornOscillators = []
    this.hornGainValue = 0.2

    const addOscillator = (type: OscillatorType, frequency: number, level: number, detune = 0): OscillatorNode => {
      const osc = this.context.createOscillator()
      osc.type = type
      osc.frequency.setValueAtTime(frequency * (1 - horn.onsetDip), at)
      osc.frequency.linearRampToValueAtTime(frequency, at + 0.06)
      osc.detune.value = detune
      const noteGain = this.context.createGain()
      noteGain.gain.value = level
      osc.connect(noteGain)
      noteGain.connect(filter)
      osc.start(at)
      this.hornOscillators.push(osc)
      return osc
    }

    if (horn.id === "musical") {
      let step = 0
      const playPipe = () => {
        if (!this.hornActive || this.hornGain !== gain) return
        const noteAt = this.context.currentTime
        const pipe = horn.riff[step % horn.riff.length]
        const osc = this.context.createOscillator()
        osc.type = "sawtooth"
        osc.frequency.setValueAtTime(horn.frequencies[pipe] * 0.985, noteAt)
        osc.frequency.linearRampToValueAtTime(horn.frequencies[pipe], noteAt + 0.04)
        const noteGain = this.context.createGain()
        noteGain.gain.setValueAtTime(0.0001, noteAt)
        noteGain.gain.exponentialRampToValueAtTime(0.28, noteAt + 0.03)
        noteGain.gain.exponentialRampToValueAtTime(0.0001, noteAt + horn.noteMs / 1000)
        osc.connect(noteGain)
        noteGain.connect(filter)
        osc.start(noteAt)
        osc.stop(noteAt + horn.noteMs / 1000 + 0.03)
        step += 1
        this.hornTimer = window.setTimeout(playPipe, horn.noteMs)
      }
      playPipe()
    } else {
      for (const [index, frequency] of horn.frequencies.entries()) {
        const detune = (index === 0 ? -0.5 : 0.5) * horn.detuneCents
        addOscillator("sawtooth", frequency, horn.id === "windtone" ? 0.18 : 0.28, detune)
        if (horn.id === "windtone") addOscillator("square", frequency, 0.08, detune)
        if (horn.octaveDown && index === 0) addOscillator("sine", frequency / 2, 0.16)
      }
    }

    if (horn.noiseBurst) {
      const noise = this.context.createBufferSource()
      noise.buffer = this.whiteNoise()
      const band = this.context.createBiquadFilter()
      band.type = "bandpass"
      band.frequency.value = 1500
      const noiseGain = this.context.createGain()
      noiseGain.gain.setValueAtTime(0.0001, at)
      noiseGain.gain.exponentialRampToValueAtTime(0.12, at + 0.02)
      noiseGain.gain.exponentialRampToValueAtTime(0.0001, at + 0.08)
      noise.connect(band)
      band.connect(noiseGain)
      noiseGain.connect(filter)
      noise.start(at)
      noise.stop(at + 0.1)
      this.hornOscillators.push(noise)
    }
  }

  indicatorTick(on: boolean): void {
    const at = this.context.currentTime
    const osc = this.context.createOscillator()
    osc.type = "square"
    osc.frequency.value = on ? 1800 : 1420
    const gain = this.context.createGain()
    gain.gain.setValueAtTime(0.0001, at)
    gain.gain.exponentialRampToValueAtTime(0.035, at + 0.002)
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.012)
    const filter = this.context.createBiquadFilter()
    filter.type = "bandpass"
    filter.frequency.value = osc.frequency.value
    filter.Q.value = 6
    osc.connect(filter)
    filter.connect(gain)
    gain.connect(this.destination)
    osc.start(at)
    osc.stop(at + 0.016)
  }

  shiftThunk(): void {
    const at = this.context.currentTime
    const osc = this.context.createOscillator()
    osc.type = "sine"
    osc.frequency.setValueAtTime(115, at)
    osc.frequency.exponentialRampToValueAtTime(58, at + 0.09)
    const gain = this.context.createGain()
    gain.gain.setValueAtTime(0.08, at)
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.11)
    osc.connect(gain)
    gain.connect(this.destination)
    osc.start(at)
    osc.stop(at + 0.12)
  }

  airBrake(): void {
    this.airBrakeCount += 1
    const at = this.context.currentTime
    const source = this.context.createBufferSource()
    source.buffer = this.whiteNoise()
    const high = this.context.createBiquadFilter()
    high.type = "highpass"
    high.frequency.value = 3000
    const peak = this.context.createBiquadFilter()
    peak.type = "peaking"
    peak.frequency.value = 6000
    peak.gain.value = 7
    const gain = this.context.createGain()
    gain.gain.setValueAtTime(0.0001, at)
    gain.gain.exponentialRampToValueAtTime(0.16, at + 0.015)
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.9)
    source.connect(high)
    high.connect(peak)
    peak.connect(gain)
    gain.connect(this.destination)
    source.start(at)
    source.stop(at + 0.95)
  }

  private noiseBuffer: AudioBuffer | null = null
  private whiteNoise(): AudioBuffer {
    if (!this.noiseBuffer) {
      this.noiseBuffer = this.context.createBuffer(1, this.context.sampleRate, this.context.sampleRate)
      const data = this.noiseBuffer.getChannelData(0)
      for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1
    }
    return this.noiseBuffer
  }

  wiperThump(wet: boolean): void {
    this.wiperThumpCount += 1
    const at = this.context.currentTime
    const osc = this.context.createOscillator()
    osc.type = "sine"
    osc.frequency.value = 90
    const gain = this.context.createGain()
    gain.gain.setValueAtTime(wet ? 0.07 : 0.035, at)
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.06)
    osc.connect(gain)
    gain.connect(this.destination)
    osc.start(at)
    osc.stop(at + 0.07)
    if (!wet) {
      const squeak = this.context.createOscillator()
      squeak.type = "sine"
      squeak.frequency.setValueAtTime(1600, at)
      squeak.frequency.linearRampToValueAtTime(1150, at + 0.12)
      const squeakGain = this.context.createGain()
      squeakGain.gain.setValueAtTime(0.012, at)
      squeakGain.gain.exponentialRampToValueAtTime(0.0001, at + 0.12)
      squeak.connect(squeakGain)
      squeakGain.connect(this.destination)
      squeak.start(at)
      squeak.stop(at + 0.13)
    }
  }

  whoosh(side: number, gainAmount: number): void {
    this.whooshCount += 1
    const at = this.context.currentTime
    const source = this.context.createBufferSource()
    source.buffer = this.whiteNoise()
    const filter = this.context.createBiquadFilter()
    filter.type = "bandpass"
    filter.frequency.setValueAtTime(300, at)
    filter.frequency.linearRampToValueAtTime(1200, at + 0.42)
    filter.frequency.linearRampToValueAtTime(400, at + 0.9)
    const pan = this.context.createStereoPanner()
    pan.pan.value = Math.max(-1, Math.min(1, side))
    const gain = this.context.createGain()
    gain.gain.setValueAtTime(0.0001, at)
    gain.gain.exponentialRampToValueAtTime(Math.max(0.015, Math.min(0.12, gainAmount)), at + 0.12)
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.9)
    source.connect(filter)
    filter.connect(pan)
    pan.connect(gain)
    gain.connect(this.destination)
    source.start(at)
    source.stop(at + 0.95)
  }

  updateTurbo(rpm: number, throttle: number): void {
    const boost = Math.max(0, Math.min(1, ((rpm - 1400) / 1000) * throttle))
    const at = this.context.currentTime
    this.turboOsc.frequency.setTargetAtTime(turboFrequency(boost), at, 0.18)
    this.turboGain.gain.setTargetAtTime(boost * 0.035, at, 0.18)
  }

  updateRain(intensity: number, speed: number): void {
    const at = this.context.currentTime
    const duck = speed > 20 ? 0.7 : 1
    this.rainGain.gain.setTargetAtTime(intensity * 0.045 * duck, at, 0.12)
    this.rainPatter.gain.setTargetAtTime(intensity * 0.026 * duck, at, 0.12)
  }

  updateScrape(active: boolean): void {
    this.scrapeGain.gain.setTargetAtTime(active ? 0.09 : 0, this.context.currentTime, 0.04)
  }
}
