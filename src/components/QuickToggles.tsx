import { Camera, CloudRain, Droplets, Lightbulb, RectangleHorizontal, VolumeX } from "lucide-react"
import type { EngineUiState, TruckEngine } from "@/engine/engine"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"

interface QuickTogglesProps {
  engine: TruckEngine
  state: EngineUiState
}

function ToggleButton({ label, active, onClick, children }: { label: string; active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button type="button" aria-label={label} aria-pressed={active} className="quick-toggle" data-active={active} onClick={onClick}>
          {children}
          <span className="sr-only">{label}</span>
        </button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  )
}

export function QuickToggles({ engine, state }: QuickTogglesProps) {
  return (
    <div className="quick-toggles">
      <ToggleButton label={`Rain ${state.rainOn ? "on" : "off"}`} active={state.rainOn} onClick={() => engine.toggleRain()}>
        <CloudRain size={17} aria-hidden="true" />
      </ToggleButton>
      <ToggleButton label={`Wipers ${state.wipersOn ? "on" : "off"}`} active={state.wipersOn} onClick={() => engine.toggleWipers()}>
        <Droplets size={17} aria-hidden="true" />
      </ToggleButton>
      <ToggleButton label={`Lights ${state.headlightsOn ? "on" : "off"}`} active={state.headlightsOn} onClick={() => engine.toggleHeadlights()}>
        <Lightbulb size={17} aria-hidden="true" />
      </ToggleButton>
      <ToggleButton label={`Camera ${state.cameraMode}`} active={state.cameraMode === "chase"} onClick={() => engine.toggleCamera()}>
        <Camera size={17} aria-hidden="true" />
      </ToggleButton>
      <ToggleButton label={`Mute ${state.radioMuted ? "on" : "off"}`} active={state.radioMuted} onClick={() => engine.toggleRadioMute()}>
        <VolumeX size={17} aria-hidden="true" />
      </ToggleButton>
      <ToggleButton label={`Mirrors ${state.mirrorsMode}`} active={state.mirrorsMode !== "off"} onClick={() => engine.cycleMirrors()}>
        <RectangleHorizontal size={17} aria-hidden="true" />
      </ToggleButton>
    </div>
  )
}
