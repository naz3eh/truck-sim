export const routes = [
  { id: "mumbai-pune", name: "Mumbai to Pune", road: "Expressway", km: 94.5, rain: true, terrain: "ghats", soil: 0x38572a, script: "mr", scale: 12 },
  { id: "delhi-jaipur", name: "Delhi to Jaipur", road: "NH 48", km: 280, rain: false, terrain: "ridge", soil: 0xc38b53, script: "hi", scale: 12 },
  { id: "bengaluru-mysuru", name: "Bengaluru to Mysuru", road: "Expressway · NH 275", km: 119, rain: false, terrain: "fields", soil: 0xa34d2b, script: "kn", scale: 12 },
] as const
export type Route = typeof routes[number]
export function resolveRoute(id: string | null) {
  return routes.find(r => r.id === id) ?? routes[0]
}
export let route = resolveRoute(new URLSearchParams(globalThis.location?.search).get("route"))
export function choose(next: Route) {
  route = next
  const url = new URL(location.href)
  url.searchParams.set("route", next.id)
  history.replaceState(null, "", url)
}
export const lengthMetres = (r: Route) => r.km * 1000 / r.scale
export const remaining = (r: Route, s: number) => Math.max(0, r.km - Math.max(0,s) * r.scale / 1000)
export const distanceLabel = (r: Route) => (r.script === "hi" ? "about " : "") + r.km + " km"
export class Trip {
  seconds = 0
  arrived = false
  readonly road: Route
  constructor(r: Route) { this.road = r }
  advance(s: number, dt: number) {
    if (this.arrived) return false
    this.seconds += dt
    this.arrived = s >= lengthMetres(this.road)
    return this.arrived
  }
  share() {
    return `I drove ${this.road.name} (${distanceLabel(this.road)}) in Highway 90s: https://highway90s.naz3eh.com/?route=${this.road.id}`
  }
}
