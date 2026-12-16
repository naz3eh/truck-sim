import { EngineVoice } from "./engineVoice"
import { pinkNoiseBuffer, whiteNoiseBuffer } from "./noise"
import { SfxBank } from "./sfx"

export class AudioEngine {
  context: AudioContext | null = null
  master: GainNode | null = null
  sfxBus: GainNode | null = null
  engineVoice: EngineVoice | null = null
  sfx: SfxBank | null = null
  muted = false

  createAndResume(): void {
    if (!this.context) {
      const context = new AudioContext()
      const compressor = context.createDynamicsCompressor()
      compressor.threshold.value = -18
      compressor.ratio.value = 3
      const master = context.createGain()
      master.gain.value = 0.8
      const sfxBus = context.createGain()
      sfxBus.gain.value = 0.9
      sfxBus.connect(compressor)
      compressor.connect(master)
      master.connect(context.destination)
      const white = whiteNoiseBuffer(context)
      const pink = pinkNoiseBuffer(context)
      this.engineVoice = new EngineVoice(context, sfxBus, white)
      this.sfx = new SfxBank(context, sfxBus, white, pink)
      this.context = context
      this.master = master
      this.sfxBus = sfxBus
    }
    void this.context.resume()
    this.engineVoice?.start()
    this.sfx?.starter()
  }

  update(rpm: number, throttle: number, running: boolean, speed = 0, rough = false, bump = 0): void {
    this.engineVoice?.update(rpm, throttle, running, speed, rough, bump)
    this.sfx?.updateTurbo(rpm, throttle)
  }

  suspend(): void {
    void this.context?.suspend()
  }

  resume(): void {
    void this.context?.resume()
  }

  setMuted(muted: boolean): void {
    this.muted = muted
    this.sfx?.horns.mute(muted)
    if (this.master && this.context) this.master.gain.setTargetAtTime(muted ? 0 : 0.8, this.context.currentTime, 0.03)
  }
}
