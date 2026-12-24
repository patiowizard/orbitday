import { duration } from './curve.ts'
import { palette } from './art.ts'
import { seededRandom } from './nebula.ts'
import type { Plot } from './trail.ts'

// The total has settled by now. Everything here is over before the last frame.
export const finaleStart = duration * 0.905
const ink = (key: string) => parseInt(palette[key].slice(1), 16)
const tau = 2 * Math.PI
const life = 0.95

// Bursts around the total, light to dark. Lettering is drawn on top of them.
const bursts = [
  { x: 44, y: 92, reach: 30, at: 0, keys: 'Olmn' },
  { x: 226, y: 90, reach: 32, at: 0.18, keys: 'ftuv' },
  { x: 78, y: 74, reach: 24, at: 0.38, keys: '1234' },
  { x: 238, y: 132, reach: 25, at: 0.56, keys: 'kTUV' },
  { x: 32, y: 134, reach: 25, at: 0.72, keys: 'AtFv' },
  { x: 194, y: 74, reach: 25, at: 0.86, keys: 'OPQR' },
].map(({ keys, ...burst }, i) => {
  const random = seededRandom(907 + i * 31)
  const count = 18
  return {
    ...burst,
    ramp: [...keys].map(ink),
    sparks: Array.from({ length: count }, (_, n) => ({
      angle: ((n + random() * 0.5) / count) * tau,
      // Two loose rings, so the burst has depth.
      reach: (n & 1 ? 0.55 : 0.9) + random() * 0.15,
      phase: random(),
    })),
  }
})

export function drawFireworks(seconds: number, plot: Plot) {
  for (const { x, y, reach, at, ramp, sparks } of bursts) {
    const age = ((seconds - finaleStart) / 0.65 - at) / life
    if (age < 0 || age >= 1) continue
    if (age < 0.16)
      for (let d = -3; d <= 3; d++) {
        plot(x + d, y, 0xfffdf0, 1, 2)
        plot(x, y + d, 0xfffdf0, 1, 2)
      }
    for (const { angle, reach: far, phase } of sparks) {
      // Sparks go out one by one near the end.
      if (age > 0.6 + 0.4 * phase) continue
      for (let tail = 0; tail < 6; tail++) {
        const then = age - tail * 0.035
        if (then <= 0) break
        const distance = reach * far * (1 - (1 - then) ** 3)
        const px = Math.round(x + distance * Math.cos(angle)),
          py = Math.round(y + distance * Math.sin(angle) + 7 * then * then)
        const tone = Math.min(3, (tail >> 1) + (age > 0.6 ? 1 : 0))
        const alpha = (1 - tail * 0.13) * (1 - age * 0.2)
        plot(px, py, ramp[tone], alpha, 1.6 * alpha)
        if (tail > 1 || age > 0.75) continue
        plot(px + 1, py, ramp[tone], alpha, 0.8)
        plot(px, py + 1, ramp[tone], alpha, 0.8)
        plot(px + 1, py + 1, ramp[tone], alpha, 0.8)
      }
    }
  }
}

/** Each planet shines once, from Mercury outward. Runs from 0 to 1, or is undefined. */
export function shineAt(index: number, seconds: number) {
  const age = (seconds - (duration - 1.75) - index * 0.04) / 1.4
  return age > 0 && age < 1 ? age : undefined
}
