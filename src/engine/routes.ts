const scale = 12
export const routes = [
  {
    id: "mumbai-pune", name: "Mumbai to Pune", road: "Expressway",
    km: 94.5, scale, rain: true, terrain: "ghats", soil: 0x38572a, script: "mr",
    towns: [["मुंबई","Mumbai"],["खंडाळा","Khandala"],["लोणावळा","Lonavala"],["पुणे","Pune"]],
  },
  {
    id: "delhi-jaipur", name: "Delhi to Jaipur", road: "NH 48",
    km: 280, scale, rain: false, terrain: "ridge", soil: 0xc38b53, script: "hi",
    towns: [["दिल्ली","Delhi"],["गुरुग्राम","Gurugram"],["मानेसर","Manesar"],["नीमराना","Neemrana"],["बहरोड़","Behror"],["कोटपूतली","Kotputli"],["शाहपुरा","Shahpura"],["जयपुर","Jaipur"]],
  },
  {
    id: "bengaluru-mysuru", name: "Bengaluru to Mysuru", road: "Expressway · NH 275",
    km: 119, scale, rain: false, terrain: "fields", soil: 0xa34d2b, script: "kn",
    towns: [["ಬೆಂಗಳೂರು","Bengaluru"],["ಕೆಂಗೇರಿ","Kengeri"],["ಬಿಡದಿ","Bidadi"],["ರಾಮನಗರ","Ramanagara"],["ಚನ್ನಪಟ್ಟಣ","Channapatna"],["ಮದ್ದೂರು","Maddur"],["ಮಂಡ್ಯ","Mandya"],["ಶ್ರೀರಂಗಪಟ್ಟಣ","Srirangapatna"],["ಮೈಸೂರು","Mysuru"]],
  },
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
export const remaining = (r: Route, s: number) => s >= lengthMetres(r) ? 0 : r.km - Math.max(0,s) * r.scale / 1000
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

export const destination = () => route.towns[route.towns.length-1]
export const boardFont = () => route.script === "kn" ? "Route Kannada" : "Noto Sans Devanagari Variable"
export const tunnels = [[3180,3360],[4010,4210]]
export const insideTunnel = (s: number) => route.terrain==="ghats" && tunnels.some(([start,end]) => s >= start && s <= end)

// Match the twin-bore geometry. Keep the entire cab clear of the lining
// before the front bumper enters and until the rear has left the portal.
export const boreCentre = -1.7
export const boreRadius = 6.9
export function tunnelClearance(s: number) {
  if (route.terrain !== "ghats") return 0
  for (const [start,end] of tunnels) {
    const outside = Math.max(start-s,s-end,0)
    if (outside < 48) return Math.min(1,(48-outside)/36)
  }
  return 0
}
