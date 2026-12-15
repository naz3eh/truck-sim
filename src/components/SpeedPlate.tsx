import { memo } from "react"
import type { IndicatorState } from "@/engine/engine"

interface SpeedPlateProps {
  speedKmh: number
  rpm: number
  gearLabel: string
  cruiseTargetKmh: number
  indicator: IndicatorState
}

export const SpeedPlate = memo(function SpeedPlate({ speedKmh, rpm, gearLabel, cruiseTargetKmh, indicator }: SpeedPlateProps) {
  const rpmStep = Math.max(0, Math.min(12, Math.ceil((rpm / 2600) * 12)))
  return (
    <div className="speed-plate" data-testid="speed-plate" aria-hidden="true">
      <div className="speed-plate-inner">
        <div className={`indicator-arrow left ${indicator === "left" || indicator === "hazard" ? "active" : ""}`}>◀</div>
        <div className="speed-readout">
          <span className="speed-number">{Math.round(speedKmh)}</span>
          <span className="speed-unit">KM/H</span>
        </div>
        <div className={`indicator-arrow right ${indicator === "right" || indicator === "hazard" ? "active" : ""}`}>▶</div>
        <div className="gear-plate">{gearLabel}</div>
        {cruiseTargetKmh > 0 ? <div className="cruise-plate">SET {Math.round(cruiseTargetKmh)}</div> : null}
        <div className="rpm-segments">
          {Array.from({ length: 12 }, (_, index) => (
            <span key={index} className={`${index >= 10 ? "red" : ""} ${index < rpmStep ? "lit" : ""}`} />
          ))}
        </div>
      </div>
    </div>
  )
}, (previous, next) => Math.round(previous.speedKmh) === Math.round(next.speedKmh)
  && Math.floor(previous.rpm / 50) === Math.floor(next.rpm / 50)
  && previous.gearLabel === next.gearLabel
  && Math.round(previous.cruiseTargetKmh) === Math.round(next.cruiseTargetKmh)
  && previous.indicator === next.indicator)
