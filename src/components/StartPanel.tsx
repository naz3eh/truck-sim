import { useEffect, useRef, useState } from "react"
import { ChevronDown, ChevronUp, Play } from "lucide-react"
import { distanceLabel, route, routes, type Route } from "@/engine/routes"
import { APP_NAME } from "@/config"

interface StartPanelProps {
  onPick: (r: Route) => void
  onStart: () => void
  onStartWithoutRadio: () => void
}

const controlRows: Array<[string, string]> = [
  ["Up and Down", "throttle and brake"],
  ["Left and Right or A and D", "steer"],
  ["H", "tap or hold horn"],
  ["1 to 6", "select horn"],
  ["J", "next horn"],
  ["F", "high beam"],
  ["R", "rain"],
  ["W", "wipers"],
  ["Q and E", "indicators"],
  ["V", "cruise control"],
  ["[ and ]", "songs"],
  ["?", "all keys"],
]

export function StartPanel({ onPick, onStart, onStartWithoutRadio }: StartPanelProps) {
  const buttonRef = useRef<HTMLButtonElement>(null)
  const [controlsOpen, setControlsOpen] = useState(false)
  const [keyboardInput, setKeyboardInput] = useState(false)

  useEffect(() => {
    buttonRef.current?.focus()
    function cycle(event: KeyboardEvent) {
      if (event.target !== buttonRef.current || !event.key.startsWith("Arrow")) return
      event.preventDefault()
      const direction = ["ArrowLeft","ArrowUp"].includes(event.key) ? -1 : 1
      onPick(routes[(routes.indexOf(route)+direction+routes.length)%routes.length])
    }
    window.addEventListener("keydown", cycle)
    // Tab can originate outside the panel after a click on the backdrop.
    function onKeyDown(event: KeyboardEvent) {
      if (["Tab", "Enter", " "].includes(event.key) || event.key.startsWith("Arrow")) {
        setKeyboardInput(true)
      }
    }
    window.addEventListener("keydown", onKeyDown)
    return () => {
      window.removeEventListener("keydown", cycle)
      window.removeEventListener("keydown", onKeyDown)
    }
  }, [onPick])

  return (
    <div
      className="panel-backdrop start-menu-backdrop"
      data-testid="start-panel"
      data-input={keyboardInput ? "keyboard" : "pointer"}
      onPointerDownCapture={() => setKeyboardInput(false)}
    >
      <section className="start-menu" aria-labelledby="start-title">
        <p className="menu-kicker">Indian highway</p>
        <h1 id="start-title">{APP_NAME}</h1>
        <div className="routes" role="group" aria-label="Choose a highway" onKeyDown={e => {
          const delta = ["ArrowRight","ArrowDown"].includes(e.key) ? 1 : ["ArrowLeft","ArrowUp"].includes(e.key) ? -1 : 0
          if (delta) {
            e.preventDefault()
            onPick(routes[(routes.indexOf(route)+delta+routes.length)%routes.length])
          }
        }}>
          {routes.map(r => <button key={r.id} aria-pressed={r.id === route.id} onClick={() => onPick(r)}>
            <strong>{r.name}</strong><span>{distanceLabel(r)}</span>
            <small>{r.road} · {r.rain ? "Monsoon" : r.script === "hi" ? "Dry hills" : "Paddy fields"}</small>
          </button>)}
        </div>
        <div
          className="menu-actions"
          onKeyUp={(event) => {
            // The global brake handler cancels Space on release, blocking native button clicks.
            if (event.code === "Space") event.stopPropagation()
          }}
        >
          <button ref={buttonRef} type="button" className="start-button" onClick={onStart}>
            <Play size={17} aria-hidden="true" />
            Start Game
          </button>
          <button type="button" className="menu-secondary" onClick={() => setControlsOpen((open) => !open)} aria-expanded={controlsOpen}>
            {controlsOpen ? <ChevronUp size={16} aria-hidden="true" /> : <ChevronDown size={16} aria-hidden="true" />}
            Controls
          </button>
          <button type="button" className="menu-text-button" onClick={onStartWithoutRadio}>
            Start without music
          </button>
        </div>
        {controlsOpen ? (
          <div className="menu-controls" aria-label="Main controls">
            {controlRows.map(([key, action]) => (
              <div key={key} className="menu-control-row">
                <kbd>{key}</kbd>
                <span>{action}</span>
              </div>
            ))}
          </div>
        ) : null}
        <p className="menu-note">Music streams through YouTube after the game starts. YouTube may set its own cookies once it plays.</p>
        <p className="menu-note mobile-keyboard-note">This game needs a keyboard. Open it on a laptop.</p>
      </section>
    </div>
  )
}
