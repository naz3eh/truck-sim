import { useEffect, useRef } from "react"
import { RADIO_PLAYER_HIDDEN } from "@/config"
import type { RadioController } from "@/radio/radio"
import { currentTrackIndex, currentVideoId, type RadioState } from "@/radio/radioMachine"
import { TRACKS } from "@/radio/tracks"
import { RadioBar } from "./RadioBar"

interface RadioCardProps {
  radio: RadioController
  state: RadioState
}

export function RadioCard({ radio, state }: RadioCardProps) {
  const mountRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (mountRef.current) radio.mount(mountRef.current)
  }, [radio])

  const track = TRACKS[currentTrackIndex(state)]
  const failedHref = state.failedVideoId ? `https://www.youtube.com/watch?v=${state.failedVideoId}` : `https://www.youtube.com/watch?v=${currentVideoId(state)}`
  const active = state.status !== "idle"

  return (
    <aside className="radio-card" data-active={active} data-hidden-player={RADIO_PLAYER_HIDDEN} data-testid="radio-card">
      <div className="radio-player-shell" data-testid="radio-player-shell">
        <div ref={mountRef} className="radio-player-mount" data-testid="radio-player" />
      </div>
      <div className="radio-copy">
        <div className="now-playing" aria-hidden="true">
          {active ? `${track.title}, ${track.artists}, ${track.film}` : "Radio off"}
        </div>
        {active ? (
          <a href={`https://www.youtube.com/watch?v=${currentVideoId(state)}`} target="_blank" rel="noopener noreferrer">
            Open on YouTube
          </a>
        ) : null}
        {state.message ? (
          <div className="radio-message">
            {state.message}{" "}
            {state.failedVideoId ? (
              <a href={failedHref} target="_blank" rel="noopener noreferrer">Open on YouTube</a>
            ) : null}
          </div>
        ) : null}
        {state.status === "blocked" ? (
          <button type="button" className="tap-radio" onClick={() => radio.command("play")}>
            Tap to start the radio
          </button>
        ) : null}
        {active ? <RadioBar radio={radio} state={state} /> : null}
      </div>
    </aside>
  )
}
