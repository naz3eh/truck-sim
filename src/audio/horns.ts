export type HornId = "windtone" | "megasonic" | "air" | "musical"

export interface HornDefinition {
  id: HornId
  label: string
  frequencies: number[]
  detuneCents: number
  attack: number
  release: number
  lowpass: number
  resonance: number
  onsetDip: number
  noiseBurst: boolean
  octaveDown: boolean
  noteMs: number
  riff: number[]
}

export const HORN_ORDER: HornId[] = ["windtone", "megasonic", "air", "musical"]

export const HORNS: Record<HornId, HornDefinition> = {
  windtone: {
    id: "windtone",
    label: "Windtone",
    frequencies: [420, 500],
    detuneCents: 4,
    attack: 0.015,
    release: 0.18,
    lowpass: 3500,
    resonance: 0.7,
    onsetDip: 0.03,
    noiseBurst: false,
    octaveDown: false,
    noteMs: 0,
    riff: [],
  },
  megasonic: {
    id: "megasonic",
    label: "Megasonic",
    frequencies: [315, 395],
    detuneCents: 3,
    attack: 0.025,
    release: 0.18,
    lowpass: 2200,
    resonance: 2.2,
    onsetDip: 0.025,
    noiseBurst: false,
    octaveDown: true,
    noteMs: 0,
    riff: [],
  },
  air: {
    id: "air",
    label: "Air Trumpet",
    frequencies: [366, 415],
    detuneCents: 6,
    attack: 0.09,
    release: 0.18,
    lowpass: 3200,
    resonance: 1,
    onsetDip: 0.02,
    noiseBurst: true,
    octaveDown: false,
    noteMs: 0,
    riff: [],
  },
  musical: {
    id: "musical",
    label: "6-Pipe Musical",
    frequencies: [220, 247, 277, 330, 370, 440],
    detuneCents: 2,
    attack: 0.035,
    release: 0.14,
    lowpass: 2800,
    resonance: 1.2,
    onsetDip: 0.018,
    noiseBurst: true,
    octaveDown: false,
    noteMs: 160,
    riff: [0, 2, 4, 3, 5, 4, 2, 1],
  },
}

export function nextHornId(id: HornId): HornId {
  return HORN_ORDER[(HORN_ORDER.indexOf(id) + 1) % HORN_ORDER.length]
}
