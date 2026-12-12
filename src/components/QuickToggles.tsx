import { useEffect, useRef, useState } from "react"
import { Camera, CloudRain, Droplets, Lightbulb, Megaphone, RectangleHorizontal, VolumeX } from "lucide-react"
import type { EngineUiState, TruckEngine } from "@/engine/engine"
import { HORNS, type HornId } from "@/audio/horns"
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
  const [hornNotice, setHornNotice] = useState(false)
  const previousHorn = useRef(state.hornType)
  useEffect(() => {
    if (previousHorn.current === state.hornType) return
    previousHorn.current = state.hornType
    setHornNotice(true)
    const timer = window.setTimeout(() => setHornNotice(false), 1500)
    return () => window.clearTimeout(timer)
  }, [state.hornType])
  const hornLabel = HORNS[state.hornType as HornId]?.label ?? "Windtone"
  return (
    <div className="quick-toggles">
      {hornNotice ? <div className="horn-notice">{hornLabel}</div> : null}
      <ToggleButton label={`Horn: ${hornLabel}, press to change`} active={false} onClick={() => engine.cycleHorn()}>
        <Megaphone size={17} aria-hidden="true" />
      </ToggleButton>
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
