import { insideTunnel } from "../engine/routes"
import { Drivetrain } from "./drivetrain"
import { createCruiseState, resetCruiseState, stepCruise } from "./cruise"
import type { InputState } from "./input"
import { Garland, NimbuMirchi } from "./jostle"
import { RainField } from "./rain"
import { RoadPath } from "./road"
import { TrafficSystem, type TrafficVehicle } from "./traffic"
import { Vehicle } from "./vehicle"
import { Wipers, type WiperSnapshot } from "./wipers"

export interface WorldSnapshot {
  time: number
  speed: number
  speedKmh: number
  rpm: number
  gearLabel: string
  gear: number
  automatic: boolean
  throttle: number
  brake: number
  distance: number
  tripKm: number
  x: number
  psi: number
  steering: number
  steeringVisual: number
  acceleration: number
  lateralAcceleration: number
  pitch: number
  roll: number
  bumpVertical: number
  scraping: boolean
  rainIntensity: number
  rainDropCount: number
  rainCoverage: number
  wiperAngle: number
  wiperThump: boolean
  contactPulse: boolean
  horn: boolean
  trafficSame: readonly TrafficVehicle[]
  trafficOncoming: readonly TrafficVehicle[]
  garland: Garland
  nimbu: NimbuMirchi
  wipers: WiperSnapshot
}

export interface RebaseableWorldState {
  s: number
  trafficS: number[]
}

export function rebaseWorldState<T extends RebaseableWorldState>(state: T, offset: number): T {
  return {
    ...state,
    s: state.s - offset,
    trafficS: state.trafficS.map((s) => s - offset),
  }
}

export class World {
  readonly road: RoadPath
  readonly drivetrain = new Drivetrain()
  readonly vehicle = new Vehicle()
  readonly traffic = new TrafficSystem()
  readonly garland = new Garland()
  readonly nimbu = new NimbuMirchi()
  readonly rain = new RainField()
  readonly wipers = new Wipers()
  time = 0
  contactPulse = false
  private idleShake = 1
  private readonly trafficEnabled: boolean
  private readonly cruiseState = createCruiseState()

  constructor(road = new RoadPath(), trafficEnabled = true) {
    this.road = road
    this.trafficEnabled = trafficEnabled
  }

  step(dt: number, input: InputState): WorldSnapshot {
    const cruiseActive = input.cruiseTarget > 0 && !input.brake && this.vehicle.v * 3.6 >= 25
    if (input.cruiseTarget > 0 && (input.brake || this.vehicle.v * 3.6 < 25)) {
      input.cruiseTarget = 0
      resetCruiseState(this.cruiseState)
    }
    const cruiseThrottle = cruiseActive ? stepCruise(this.cruiseState, this.vehicle.v, input.cruiseTarget, dt) : 0
    if (!cruiseActive && input.cruiseTarget <= 0) resetCruiseState(this.cruiseState)
    const controlInput = {
      ...input,
      throttleAmount: input.throttle ? Math.max(1, cruiseThrottle) : cruiseThrottle,
    }
    const torque = this.drivetrain.step(dt, controlInput, this.vehicle.v, this.time)
    void torque
    const vehicleStep = this.vehicle.step(dt, input, this.road, this.drivetrain)
    if (this.trafficEnabled) {
      const capped = this.traffic.step(dt, this.vehicle.s, this.vehicle.x, this.vehicle.v)
      if (capped < this.vehicle.v) {
        this.vehicle.v = capped
        this.contactPulse = this.traffic.events.length > 0
      } else {
        this.contactPulse = false
      }
    } else {
      this.contactPulse = false
    }
    const wiperSnapshot = this.wipers.step(dt, input.wipersOn)
    this.rain.step(dt, input.rainOn && !insideTunnel(this.vehicle.s), this.vehicle.v, wiperSnapshot)
    const idleShake = this.idleShake
    this.garland.step(dt, vehicleStep.acceleration, -vehicleStep.lateralAcceleration, this.vehicle.bumpVertical * 30, idleShake, this.time)
    this.nimbu.step(dt, vehicleStep.acceleration, -vehicleStep.lateralAcceleration)
    this.time += dt
    return this.snapshot(input)
  }

  snapshot(input?: InputState): WorldSnapshot {
    const wiperSnapshot = this.wipers.step(0, this.wipers.on)
    return {
      time: this.time,
      speed: this.vehicle.v,
      speedKmh: this.vehicle.v * 3.6,
      rpm: this.drivetrain.rpm,
      gearLabel: this.drivetrain.gearLabel,
      gear: this.drivetrain.gear,
      automatic: this.drivetrain.automatic,
      throttle: this.drivetrain.throttle,
      brake: this.drivetrain.brake,
      distance: this.vehicle.s,
      tripKm: this.vehicle.s / 1000,
      x: this.vehicle.x,
      psi: this.vehicle.psi,
      steering: this.vehicle.sw,
      steeringVisual: this.vehicle.sw * 450,
      acceleration: this.vehicle.acceleration,
      lateralAcceleration: this.vehicle.lateralAcceleration,
      pitch: this.vehicle.pitch,
      roll: this.vehicle.roll,
      bumpVertical: this.vehicle.bumpVertical,
      scraping: this.vehicle.scraping,
      rainIntensity: this.rain.intensity,
      rainDropCount: this.rain.activeCount(),
      rainCoverage: this.rain.coverage(),
      wiperAngle: wiperSnapshot.angle,
      wiperThump: wiperSnapshot.thump,
      contactPulse: this.contactPulse,
      horn: input?.horn ?? false,
      trafficSame: this.traffic.sameDirection,
      trafficOncoming: this.traffic.oncoming,
      garland: this.garland,
      nimbu: this.nimbu,
      wipers: wiperSnapshot,
    }
  }
}
