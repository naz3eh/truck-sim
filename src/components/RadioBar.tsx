import { Pause, Play, SkipBack, SkipForward, Volume1, Volume2, VolumeX } from "lucide-react"
import type { RadioController } from "@/radio/radio"
import type { RadioState } from "@/radio/radioMachine"

interface RadioBarProps {
  radio: RadioController
  state: RadioState
}

export function RadioBar({ radio, state }: RadioBarProps) {
  return (
    <div className="radio-bar" aria-label="Radio controls">
      <button type="button" aria-label="Previous song" onClick={() => radio.command("previous")}><SkipBack size={15} /></button>
      <button type="button" aria-label={state.status === "playing" ? "Pause radio" : "Play radio"} onClick={() => radio.command("togglePause")}>
        {state.status === "playing" ? <Pause size={15} /> : <Play size={15} />}
      </button>
      <button type="button" aria-label="Next song" onClick={() => radio.command("next")}><SkipForward size={15} /></button>
      <button type="button" aria-label={state.muted ? "Unmute radio" : "Mute radio"} onClick={() => radio.setMuted(!state.muted)}><VolumeX size={15} /></button>
      <button type="button" aria-label="Radio volume down" onClick={() => radio.setVolume(state.volume - 5)}><Volume1 size={15} /></button>
      <button type="button" aria-label="Radio volume up" onClick={() => radio.setVolume(state.volume + 5)}><Volume2 size={15} /></button>
      <span className="radio-volume" aria-label={`Radio volume ${state.volume}`}>{state.volume}</span>
    </div>
  )
}
