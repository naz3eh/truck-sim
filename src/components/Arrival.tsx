import { useRef, useState } from "react"
import { distanceLabel, type Trip } from "@/engine/routes"

export default function Arrival({ trip }: { trip: Trip }) {
  const field = useRef<HTMLTextAreaElement>(null)
  const [status,setStatus] = useState("")
  const r = trip.road
  const seconds = Math.floor(trip.seconds)
  async function copy() {
    try {
      await navigator.clipboard.writeText(trip.share())
      setStatus("Copied")
    } catch {
      field.current?.focus()
      field.current?.select()
      setStatus("Text selected. Press Ctrl+C or Command+C.")
    }
  }
  function restart(replay: boolean) {
    const url = new URL(location.href)
    for (const key of ["scene","capture","captureStart","captureSpeed"]) url.searchParams.delete(key)
    url.searchParams.set("route",r.id)
    if (replay) url.hash = "drive"
    else url.hash = ""
    location.replace(url.href)
    if (location.href === url.href) location.reload()
  }
  return <div className="panel-backdrop start-menu-backdrop" data-testid="arrival">
    <section className="start-menu">
      <p className="menu-kicker">Arrived · {r.road}</p>
      <h1>{r.name}</h1>
      <p className="menu-tagline">{distanceLabel(r)} · scaled 1:{r.scale} · {Math.floor(seconds/60)} min {seconds%60} s</p>
      <textarea ref={field} readOnly rows={4} aria-label="Share your drive" value={trip.share()} />
      <div className="menu-actions">
        <button className="start-button" onClick={copy}>Copy</button>
        <output>{status}</output>
        <button className="menu-secondary" onClick={()=>restart(true)}>Drive again</button>
        <button className="menu-text-button" onClick={()=>restart(false)}>Pick another route</button>
      </div>
    </section>
  </div>
}
