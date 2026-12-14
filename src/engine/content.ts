export const SIGN_DESTINATIONS = [
  { english: "PUNE", hindi: "पुणे", total: 94 },
  { english: "LONAVALA", hindi: "लोनावला", total: 28 },
  { english: "KHOPOLI EXIT", hindi: "खोपोली निकास", total: 12 },
  { english: "MUMBAI", hindi: "मुंबई", total: 71 },
] as const

export const DHABA_NAMES = ["SHER-E-PUNJAB DHABA", "SHARMA DHABA", "CHAI & PARATHA"] as const
export const REAR_GATE_TEXTS = ["HORN OK PLEASE", "USE DIPPER AT NIGHT", "MAA KA AASHIRWAD", "SAFE TRIP"] as const
export const BILLBOARD_TEXTS = ["SAFE HIGHWAY, ARRIVE ALIVE"] as const
export const SERVICE_TEXTS = ["DHABA", "FUEL", "REST AREA"] as const
export const ROAD_TEXTS = ["NH 48", "FASTAG"] as const

export const TEXTURE_STRING_ALLOWLIST = [
  ...SIGN_DESTINATIONS.flatMap((sign) => [sign.english, sign.hindi]),
  ...DHABA_NAMES,
  ...REAR_GATE_TEXTS,
  ...BILLBOARD_TEXTS,
  ...SERVICE_TEXTS,
  ...ROAD_TEXTS,
] as const
