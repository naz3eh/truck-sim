import { HORNS, type HornId } from "@/audio/horns"

const hints: Array<[string, string]> = [
  ["ArrowUp", "throttle"],
  ["ArrowDown, S or Space", "brake"],
  ["ArrowLeft and ArrowRight or A and D", "steer"],
  ["H", "horn, tap or hold"],
  ["J", "next horn"],
  ["F", "high beam, tap or hold"],
  ["L", "headlights"],
  ["R", "rain"],
  ["W", "wipers"],
  ["N", "day, golden hour, or night"],
  ["C", "driver or chase camera"],
  ["G", "lane assist"],
  ["T", "automatic or manual gearbox"],
  ["X and Z", "manual shift up and down"],
  ["[ and ]", "previous and next song"],
  ["M", "mute radio"],
  ["- and =", "radio volume"],
  ["Shift+M", "mute everything"],
  ["P or Esc", "pause"],
  ["Q and E", "indicators"],
  ["V", "cruise control"],
  ["Y", "mirrors quality"],
  ["?", "show or hide these keys"],
  ["Mouse drag", "look around the cab"],
]

export function KeyHints({ horn }: { horn: HornId }) {
  return (
    <div className="key-hints" data-testid="key-hints">
      <div className="key-hint-row">Horn: {HORNS[horn].label} (1 to 6, J)</div>
      {hints.map(([key, action]) => (
        <div key={key} className="key-hint-row">
          <kbd>{key}</kbd>
          <span>{action}</span>
        </div>
      ))}
    </div>
  )
}
