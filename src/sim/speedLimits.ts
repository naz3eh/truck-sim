export const SPEED_LIMIT_SIGN_PERIOD_M = 2400
export const SPEED_LIMIT_SIGN_OFFSET_M = 300
export const SPEED_LIMIT_ZONE_LENGTH_M = 900

function positiveModulo(value: number, divisor: number): number {
  return ((value % divisor) + divisor) % divisor
}

export function speedLimitZoneIndex(s: number): number {
  return Math.floor((s - SPEED_LIMIT_SIGN_OFFSET_M) / SPEED_LIMIT_SIGN_PERIOD_M)
}

export function speedLimitSignPosition(index: number): number {
  return SPEED_LIMIT_SIGN_OFFSET_M + index * SPEED_LIMIT_SIGN_PERIOD_M
}

export function speedLimitForIndex(index: number): number {
  return 60 + positiveModulo(index, 2) * 20
}

export function speedLimitForS(s: number): number | null {
  const index = speedLimitZoneIndex(s)
  const start = speedLimitSignPosition(index)
  if (s < start || s >= start + SPEED_LIMIT_ZONE_LENGTH_M) return null
  return speedLimitForIndex(index)
}
