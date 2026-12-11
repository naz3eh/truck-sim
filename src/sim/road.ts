export interface RoadSample {
  x: number
  y: number
  z: number
  tangentX: number
  tangentY: number
  tangentZ: number
  curvature: number
  grade: number
  banking: number
}

interface Wave {
  amplitude: number
  wavelength: number
  phase: number
}

const LATERAL_WAVES: Wave[] = [
  { amplitude: 22, wavelength: 1400, phase: 0.35 },
  { amplitude: 10, wavelength: 820, phase: 2.2 },
  { amplitude: 7, wavelength: 2100, phase: 4.1 },
]

const ELEVATION_WAVES: Wave[] = [
  { amplitude: 4.1, wavelength: 940, phase: 0.8 },
  { amplitude: 1.4, wavelength: 1720, phase: 3.3 },
]

const TWO_PI = Math.PI * 2

function waveValue(waves: Wave[], s: number): number {
  let total = 0
  for (const wave of waves) total += wave.amplitude * Math.sin((TWO_PI * s) / wave.wavelength + wave.phase)
  return total
}

function waveDerivative(waves: Wave[], s: number): number {
  let total = 0
  for (const wave of waves) {
    const k = TWO_PI / wave.wavelength
    total += wave.amplitude * k * Math.cos(k * s + wave.phase)
  }
  return total
}

function waveSecondDerivative(waves: Wave[], s: number): number {
  let total = 0
  for (const wave of waves) {
    const k = TWO_PI / wave.wavelength
    total += -wave.amplitude * k * k * Math.sin(k * s + wave.phase)
  }
  return total
}

export class RoadPath {
  sample(s: number): RoadSample {
    const lateral = waveValue(LATERAL_WAVES, s)
    const elevation = waveValue(ELEVATION_WAVES, s)
    const dx = waveDerivative(LATERAL_WAVES, s)
    const dy = waveDerivative(ELEVATION_WAVES, s)
    const invLen = 1 / Math.hypot(dx, dy, 1)
    const curvature = waveSecondDerivative(LATERAL_WAVES, s)
    return {
      x: lateral,
      y: elevation,
      z: -s,
      tangentX: dx * invLen,
      tangentY: dy * invLen,
      tangentZ: -invLen,
      curvature,
      grade: dy,
      banking: Math.max(-0.05236, Math.min(0.05236, -curvature * 24)),
    }
  }

  curvatureAt(s: number): number {
    return waveSecondDerivative(LATERAL_WAVES, s)
  }

  gradeAt(s: number): number {
    return waveDerivative(ELEVATION_WAVES, s)
  }
}

export const road = new RoadPath()
