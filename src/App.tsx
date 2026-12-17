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

  const [fallback, setFallback] = useState(false)
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    let cancelled = false
    let running: TruckEngine | null = null
    const radio = new RadioController()
    async function open(target: HTMLCanvasElement) {
      const params = new URLSearchParams(location.search)
      const useGPU = !fallback && navigator.gpu && params.get("webgpu") !== "0" && params.get("quality") !== "low"
      const gpu = useGPU ? await import("./engine/native").then(module => module.openGPU(target)) : undefined
      const effects = gpu ? undefined : await import("./engine/glEffects")
      if (cancelled) {
        gpu?.dispose()
        return
      }
      let result
      try {
        result = createTruckEngine(target, radio, gpu, effects)
      } catch (error) {
        gpu?.dispose()
        throw error
      }
      running = result.engine
      if (gpu) gpu.renderer.onDeviceLost = () => { if (!cancelled) setFallback(true) }
      if (location.hash === "#drive") {
        history.replaceState(null,"",location.pathname+location.search)
        result.engine?.startEngine(false)
      }
      setServices({ engine: result.engine, radio, support: result.support })
    }
    void open(canvas).catch(error => {
      if (cancelled) return
      console.warn("Renderer startup failed", error)
      if (!fallback) setFallback(true)
    })
    return () => {
      cancelled = true
      running?.dispose()
      radio.dispose()
    }
  }, [fallback])

  return (
    <main className="app-shell">
      <canvas key={String(fallback)} ref={canvasRef} className="game-canvas" aria-label="Driver's view of an Indian highway" role="img" />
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

  if (!(support.webgl2 || support.webgpu) || !engine) return <FallbackNotice />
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
