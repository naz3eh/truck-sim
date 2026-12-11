import { engineFilterCutoff, engineFrequency } from "./params"

export class EngineVoice {
  private readonly context: AudioContext
  private readonly output: GainNode
  private readonly filter: BiquadFilterNode
  private readonly oscA: OscillatorNode
  private readonly oscB: OscillatorNode
  private readonly sub: OscillatorNode
  private readonly clatter: AudioBufferSourceNode
  private readonly clatterGain: GainNode
  private readonly clatterFilter: BiquadFilterNode
  private readonly lfo: OscillatorNode
  private readonly lfoGain: GainNode
  private started = false

  constructor(context: AudioContext, destination: AudioNode, noiseBuffer: AudioBuffer) {
    this.context = context
    this.output = context.createGain()
    this.output.gain.value = 0
    this.filter = context.createBiquadFilter()
    this.filter.type = "lowpass"
    this.filter.frequency.value = 180

    const harmonics = 12
    const real = new Float32Array(harmonics + 1)
    const imag = new Float32Array(harmonics + 1)
    for (let i = 1; i <= harmonics; i += 1) imag[i] = 1 / (i * 1.7)
    const wave = context.createPeriodicWave(real, imag)
    this.oscA = context.createOscillator()
    this.oscA.setPeriodicWave(wave)
    this.oscA.detune.value = -4
    this.oscB = context.createOscillator()
    this.oscB.setPeriodicWave(wave)
    this.oscB.detune.value = 4
    this.sub = context.createOscillator()
    this.sub.type = "square"

    this.clatter = context.createBufferSource()
    this.clatter.buffer = noiseBuffer
    this.clatter.loop = true
    this.clatterFilter = context.createBiquadFilter()
    this.clatterFilter.type = "bandpass"
    this.clatterFilter.frequency.value = 1300
    this.clatterFilter.Q.value = 1.8
    this.clatterGain = context.createGain()
    this.clatterGain.gain.value = 0.025

    this.lfo = context.createOscillator()
    this.lfo.type = "sine"
    this.lfoGain = context.createGain()
    this.lfoGain.gain.value = 0.012
    this.lfo.connect(this.lfoGain)
    this.lfoGain.connect(this.output.gain)

    const oscGain = context.createGain()
    oscGain.gain.value = 0.7
    this.oscA.connect(oscGain)
    this.oscB.connect(oscGain)
    this.sub.connect(oscGain)
    oscGain.connect(this.filter)
    this.clatter.connect(this.clatterFilter)
    this.clatterFilter.connect(this.clatterGain)
    this.clatterGain.connect(this.filter)
    this.filter.connect(this.output)
    this.output.connect(destination)
  }

  start(): void {
    if (this.started) return
    this.started = true
    const at = this.context.currentTime
    this.oscA.start(at)
    this.oscB.start(at)
    this.sub.start(at)
    this.clatter.start(at)
    this.lfo.start(at)
  }

  update(rpm: number, throttle: number, running: boolean): void {
    if (!this.started) return
    const at = this.context.currentTime
    const frequency = engineFrequency(rpm)
    const loadGain = running ? 0.055 + throttle * 0.075 : 0
    this.oscA.frequency.setTargetAtTime(frequency, at, 0.04)
    this.oscB.frequency.setTargetAtTime(frequency, at, 0.04)
    this.sub.frequency.setTargetAtTime(frequency * 0.5, at, 0.04)
    this.lfo.frequency.setTargetAtTime(frequency, at, 0.04)
    this.filter.frequency.setTargetAtTime(engineFilterCutoff(rpm, throttle), at, 0.06)
    this.output.gain.setTargetAtTime(loadGain, at, 0.06)
    this.clatterGain.gain.setTargetAtTime(0.012 + throttle * 0.025, at, 0.06)
  }
}
