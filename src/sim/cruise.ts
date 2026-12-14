export interface CruiseState {
  integral: number
  output: number
}

export function createCruiseState(): CruiseState {
  return { integral: 0, output: 0 }
}

export function resetCruiseState(state: CruiseState): void {
  state.integral = 0
  state.output = 0
}

export function stepCruise(state: CruiseState, speed: number, target: number, dt: number): number {
  if (target <= 0) {
    resetCruiseState(state)
    return 0
  }
  const error = target - speed
  const proportional = error * 0.16
  const unsaturated = proportional + state.integral
  const output = Math.min(1, Math.max(0, unsaturated))
  if ((output === unsaturated || error * unsaturated < 0) && Math.abs(error) < 8) {
    state.integral = Math.min(0.85, Math.max(-0.2, state.integral + error * 0.12 * dt))
  }
  state.output = Math.min(1, Math.max(0, proportional + state.integral))
  return state.output
}
