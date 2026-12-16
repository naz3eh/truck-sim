import { choose, route, type Route } from "./engine/routes"
import { lazy, Suspense, useEffect, useRef, useState, useSyncExternalStore } from "react"
import { FallbackNotice } from "@/components/FallbackNotice"
import { Hud } from "@/components/Hud"
import { PauseScreen } from "@/components/PauseScreen"
import { RadioCard } from "@/components/RadioCard"
import { StartPanel } from "@/components/StartPanel"
import { createTruckEngine, type TruckEngine } from "@/engine/engine"
import type { RendererSupport } from "@/engine/fallback"
import { RadioController } from "@/radio/radio"
import { radioAnnouncement } from "@/radio/radioMachine"

const Arrival = lazy(()=>import("./components/Arrival"))

interface Services {
  engine: TruckEngine | null
  radio: RadioController
  support: RendererSupport
}

export function App() {
  const [selected, select] = useState(route)
  return <Session key={selected.id} onPick={next => {
    choose(next)
    select(next)
  }} />
}

type Picker = { onPick: (next: Route) => void }

function Session({ onPick }: Picker) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [services, setServices] = useState<Services | null>(null)

  useEffect(() => {
    if (!canvasRef.current) return
    const radio = new RadioController()
    const result = createTruckEngine(canvasRef.current, radio)
    if (location.hash === "#drive") {
      history.replaceState(null,"",location.pathname+location.search)
      result.engine?.startEngine(false)
    }
    setServices({ engine: result.engine, radio, support: result.support })
    return () => {
      result.engine?.dispose()
      radio.dispose()
    }
  }, [])

  return (
    <main className="app-shell">
      <canvas ref={canvasRef} className="game-canvas" aria-label="Driver's view of an Indian highway" role="img" />
      {services ? <LoadedApp onPick={onPick} services={services} /> : null}
    </main>
  )
}

function LoadedApp({ services, onPick }: Picker & { services: Services }) {
  const { engine, radio, support } = services
  const radioState = useSyncExternalStore(radio.store.subscribe, radio.store.getSnapshot)
  const engineState = useSyncExternalStore(
    engine?.store.subscribe ?? (() => () => {}),
    engine?.store.getSnapshot ?? (() => null)
  )

  if (!support.webgl2 || !engine) return <FallbackNotice />
  if (!engineState) return <FallbackNotice />
  if (engine.trip.arrived) return <Suspense fallback={null}><Arrival trip={engine.trip}/></Suspense>

  return (
    <>
        {!engineState.started ? (
          <StartPanel onPick={onPick} onStart={() => engine.startEngine(true)} onStartWithoutRadio={() => engine.startEngine(false)} />
        ) : null}
        {engineState.started ? <Hud engine={engine} state={engineState} /> : null}
        <RadioCard radio={radio} state={radioState} />
        {engineState.paused ? <PauseScreen /> : null}
        {engineState.contextLost ? <FallbackNotice contextLost /> : null}
        {engineState.softwareRenderer && !engineState.started ? <div className="software-note">Software rendering detected, quality lowered.</div> : null}
        <div className="sr-only" aria-live="polite">{radioAnnouncement(radioState)}</div>
    </>
  )
}

export default App
