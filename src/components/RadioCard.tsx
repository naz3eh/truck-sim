import { lazy, Suspense, useEffect, useRef, useState } from "react"
import { Music2, X } from "lucide-react"
import { RADIO_PLAYER_HIDDEN } from "@/config"
import type { RadioController } from "@/radio/radio"
import { currentTrack, currentVideoId, type RadioState } from "@/radio/radioMachine"
const RadioBar = lazy(() => import("./RadioBar"))

interface RadioCardProps {
  radio: RadioController
  state: RadioState
}

export function RadioCard({ radio, state }: RadioCardProps) {
  const mountRef = useRef<HTMLDivElement>(null)
  const [manualExpanded, setManualExpanded] = useState(true)

  useEffect(() => {
    if (mountRef.current) radio.mount(mountRef.current)
  }, [radio])

  const track = currentTrack(state)
  const active = state.status !== "idle"
  const expanded = manualExpanded || state.status === "blocked" || state.status === "failed"
  const failedHref = state.failedVideoId ? `https://www.youtube.com/watch?v=${state.failedVideoId}` : `https://www.youtube.com/watch?v=${currentVideoId(state)}`

  return (
    <aside className="radio-card" data-active={active} data-hidden-player={RADIO_PLAYER_HIDDEN} data-testid="radio-card">
      <div className="radio-player-shell" data-testid="radio-player-shell" aria-hidden="true" tabIndex={-1}>
        <div ref={mountRef} className="radio-player-mount" data-testid="radio-player" />
      </div>

      {active && !expanded ? (
        <button type="button" className="music-collapsed" aria-label="Show music controls" onClick={() => setManualExpanded(true)}>
          <Music2 size={16} aria-hidden="true" />
          <span>{track.title}</span>
        </button>
      ) : null}

      {active && expanded ? (
        <div className="music-popup" data-testid="music-popup">
          <div className="music-popup-heading">
            <span><Music2 size={15} aria-hidden="true" /> Now playing</span>
            <button type="button" aria-label="Hide music controls" onClick={() => setManualExpanded(false)}>
              <X size={14} aria-hidden="true" />
            </button>
          </div>
          <div className="music-track-title">{track.title}</div>
          <div className="music-track-artist">{[track.artists, track.film].filter(Boolean).join(", ")}</div>
          <a className="music-open-link" href={`https://www.youtube.com/watch?v=${currentVideoId(state)}`} target="_blank" rel="noopener noreferrer">
            Open on YouTube
          </a>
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
          <Suspense fallback={null}><RadioBar radio={radio} state={state} /></Suspense>
        </div>
      ) : null}
    </aside>
  )
}
