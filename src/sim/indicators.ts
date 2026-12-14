export type IndicatorSignal = "off" | "left" | "right" | "hazard"

export function indicatorBlinkOn(time: number): boolean {
  return time % 0.66 < 0.33
}

export function indicatorAfterPress(
  current: IndicatorSignal,
  side: "left" | "right",
  lastPress: { side: "left" | "right"; at: number } | null,
  now: number
): IndicatorSignal {
  if (current === "hazard") return "off"
  if (lastPress && lastPress.side !== side && now - lastPress.at <= 0.4) return "hazard"
  return current === side ? "off" : side
}

export function indicatorSelfCancel(
  current: IndicatorSignal,
  armed: boolean,
  steering: number
): { state: IndicatorSignal; armed: boolean } {
  if (current !== "left" && current !== "right") return { state: current, armed: false }
  const direction = current === "left" ? -1 : 1
  if (!armed && steering * direction > 0.35) armed = true
  if (armed && Math.abs(steering) < 0.1) return { state: "off", armed: false }
  return { state: current, armed }
}
