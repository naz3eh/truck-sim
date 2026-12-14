export interface InputState {
  throttle: boolean
  brake: boolean
  steerLeft: boolean
  steerRight: boolean
  horn: boolean
  laneAssist: boolean
  manual: boolean
  shiftUp: boolean
  shiftDown: boolean
  rainOn: boolean
  wipersOn: boolean
  cruiseTarget: number
}

export function neutralInput(): InputState {
  return {
    throttle: false,
    brake: false,
    steerLeft: false,
    steerRight: false,
    horn: false,
    laneAssist: false,
    manual: false,
    shiftUp: false,
    shiftDown: false,
    rainOn: false,
    wipersOn: false,
    cruiseTarget: 0,
  }
}

export const KEY_MAP = {
  ArrowUp: "throttle",
  ArrowDown: "brake",
  KeyS: "brake",
  Space: "brake",
  ArrowLeft: "steerLeft",
  ArrowRight: "steerRight",
  KeyA: "steerLeft",
  KeyD: "steerRight",
  KeyH: "horn",
} as const

export type HeldKeyAction = (typeof KEY_MAP)[keyof typeof KEY_MAP]
