import { destination, remaining, route } from "@/engine/routes"
import { CircleHelp } from "lucide-react"
import { mixUrl } from "@/config"
import type { EngineUiState, TruckEngine } from "@/engine/engine"
import { KeyHints } from "./KeyHints"
import { QuickToggles } from "./QuickToggles"
import { SpeedPlate } from "./SpeedPlate"

const CLEAN_MODE = new URLSearchParams(window.location.search).get("clean") === "1"

interface HudProps {
  engine: TruckEngine
  state: EngineUiState
}

export function Hud({ engine, state }: HudProps) {
  return (
    <div className="hud" data-visible={state.hudVisible}>
      {!CLEAN_MODE ? <div className="trip-counter">{destination()[1]} {Math.ceil(remaining(route,state.tripKm*1000))} km · scaled 1:{route.scale}</div> : null}
      {!CLEAN_MODE ? <a className="mix-link" href={mixUrl(route.id)} target="_blank" rel="noopener noreferrer">
        Open the mix on YouTube
      </a> : null}
      {!CLEAN_MODE ? <button
        type="button"
        className="key-pill"
        aria-label="Show or hide key hints"
        aria-expanded={state.keyHintsOpen}
        onClick={() => engine.store.set({ keyHintsOpen: !state.keyHintsOpen })}
      >
        <CircleHelp size={15} aria-hidden="true" /> ? keys
      </button> : null}
      {!CLEAN_MODE && state.keyHintsOpen ? <KeyHints horn={state.hornType} /> : null}
      {!CLEAN_MODE ? <QuickToggles engine={engine} state={state} /> : null}
      {!CLEAN_MODE ? <SpeedPlate speedKmh={state.speedKmh} rpm={state.rpm} gearLabel={state.gearLabel} cruiseTargetKmh={state.cruiseTargetKmh} indicator={state.indicator} /> : null}
    </div>
  )
}
