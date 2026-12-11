import { CircleHelp } from "lucide-react"
import { MIX_URL } from "@/config"
import type { EngineUiState, TruckEngine } from "@/engine/engine"
import { KeyHints } from "./KeyHints"
import { QuickToggles } from "./QuickToggles"

interface HudProps {
  engine: TruckEngine
  state: EngineUiState
}

export function Hud({ engine, state }: HudProps) {
  return (
    <div className="hud" data-visible={state.hudVisible}>
      <div className="trip-counter">Trip {state.tripKm.toFixed(1)} km</div>
      <a className="mix-link" href={MIX_URL} target="_blank" rel="noopener noreferrer">
        Open the mix on YouTube
      </a>
      <button
        type="button"
        className="key-pill"
        aria-label="Show or hide key hints"
        aria-expanded={state.keyHintsOpen}
        onClick={() => engine.store.set({ keyHintsOpen: !state.keyHintsOpen })}
      >
        <CircleHelp size={15} aria-hidden="true" /> ? keys
      </button>
      {state.keyHintsOpen ? <KeyHints /> : null}
      <QuickToggles engine={engine} state={state} />
    </div>
  )
}
