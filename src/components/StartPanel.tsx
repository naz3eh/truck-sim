import { useEffect, useRef } from "react"
import { KeyRound } from "lucide-react"
import { APP_NAME } from "@/config"
import { Button } from "@/components/ui/button"
import { Footer } from "./Footer"

interface StartPanelProps {
  onStart: () => void
  onStartWithoutRadio: () => void
}

export function StartPanel({ onStart, onStartWithoutRadio }: StartPanelProps) {
  const buttonRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    buttonRef.current?.focus()
  }, [])

  return (
    <div className="panel-backdrop" data-testid="start-panel">
      <section className="start-panel" aria-labelledby="start-title">
        <h1 id="start-title">{APP_NAME}</h1>
        <p className="tagline">A night drive on an Indian highway, with the 90s on the cassette deck.</p>
        <Button ref={buttonRef} size="lg" className="start-button" onClick={onStart}>
          <KeyRound aria-hidden="true" />
          Start engine
        </Button>
        <button type="button" className="text-button" onClick={onStartWithoutRadio}>
          Start without radio
        </button>
        <p className="cookie-note">The radio plays 90s songs through YouTube. YouTube may set its own cookies once it starts.</p>
        <div className="start-keys" aria-label="Main keys">
          <span>Up and Down: throttle and brake</span>
          <span>Left and Right: steer</span>
          <span>H: horn</span>
          <span>F: high beam</span>
          <span>R: rain</span>
          <span>W: wipers</span>
          <span>[ and ]: songs</span>
          <span>?: all keys</span>
        </div>
        <Footer />
      </section>
    </div>
  )
}
