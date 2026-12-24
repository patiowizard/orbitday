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

// Shooting stars all fall from the top left to the bottom right, behind everything else.
// Each one is a long streak in a single color, light at the head and deep at the tail.
const streaks = [
  [0x8ff0ff, 0x2fd0ff, 0x1a86ea, 0x1c3cae],
  [0xffa6dc, 0xff52b4, 0xd42698, 0x6e1a80],
  [0xffdc7a, 0xffae24, 0xf0701a, 0x9c2f22],
  [0xcfaeff, 0x9b62ff, 0x6a35e4, 0x381c94],
  [0xa8ffc8, 0x3ceb9c, 0x14b08c, 0x0e5c78],
  [0xffa890, 0xff5c44, 0xe0284e, 0x7a1654],
]
const count = 17
const meteors = Array.from({ length: count }, (_, i) => {
  const random = seededRandom(5051 + i * 67)
  // The slope of the frame's own diagonal, corner to corner.
  const angle = Math.atan2(16, 9) + (random() - 0.5) * 0.04
  const big = i % 3 === 0
  // Aim each one at a point on the frame so none of them miss it.
  const aim = { x: 15 + random() * 240, y: 40 + ((i * 0.618) % 1) * 400 }
  const reach = 250 + random() * 130
  return {
    x: aim.x - Math.cos(angle) * reach * 0.55,
    y: aim.y - Math.sin(angle) * reach * 0.55,
    dx: Math.cos(angle),
    dy: Math.sin(angle),
    reach,
    thick: big ? 4 : 2.6,
    tail: (big ? 170 : 110) + random() * 40,
    at: (i / (count - 1)) * 0.5,
    life: 0.51 + random() * 0.18,
    ramp: streaks[i % streaks.length],
    grain: Array.from({ length: 220 }, random),
  }
})

export function drawShootingStars(seconds: number, plot: Plot) {
  for (const { x, y, dx, dy, reach, thick, tail, at, life, ramp, grain } of meteors) {
    const age = (seconds - finaleStart - at) / life
    if (age <= 0 || age >= 1) continue
    const head = reach * age
    // The whole streak dims as it burns out.
    const bright = Math.min(1, (1 - age) * 3)
    for (let d = Math.floor(Math.min(head, tail)); d >= 0; d--) {
      const left = 1 - d / tail
      // Only the very end breaks up, the way the planet trails do.
      if (left < 0.3 && grain[(d + Math.floor(seconds * 20)) % grain.length] > left * 3) continue
      const px = Math.round(x + dx * (head - d)),
        py = Math.round(y + dy * (head - d))
      const alpha = bright * (0.25 + 0.75 * left)
      const size = Math.max(1, Math.round(thick * left ** 1.4 * Math.min(1, (d + 1) / 3)))
      const tone = Math.min(3, Math.floor((1 - left) * 4.6))
      for (let k = 0; k < size; k++) {
        // The edges of a thick streak are one step deeper than its middle.
        const side = size > 2 && (k === 0 || k === size - 1) ? 1 : 0
        const color = ramp[Math.min(3, tone + side)]
        plot(px + k - (size >> 1), py, color, alpha, 1.5 * alpha * left)
      }
    }
  }
}

// Light fills the planets one after another, from Mercury outward. Then all eight flash at once.
export const flashStart = duration - 0.9
const sweep = 0.3,
  afterglow = 0.8

/** `cover` is how much of the planet is lit. `fade` runs from 0 at the flash to 1 when it ends. */
export function shineAt(index: number, seconds: number) {
  const start = flashStart - 0.58 + index * 0.035
  const fade = (seconds - flashStart) / afterglow
  if (seconds <= start || fade >= 1) return undefined
  return {
    cover: Math.min(1, (seconds - start) / sweep),
    fade: Math.max(0, fade),
    flash: fade >= 0,
  }
}
