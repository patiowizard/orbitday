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

// Shooting stars tear across the sky behind everything else. Most fall the same way, and
// every fourth one cuts across the others.
const meteors = Array.from({ length: 34 }, (_, i) => {
  const random = seededRandom(5051 + i * 67)
  const crossing = i % 4 === 3
  const angle = (crossing ? 0.16 : 0.72) * Math.PI + (random() - 0.5) * 0.3
  const big = i % 3 === 0
  // Aim each one at a point on the frame so none of them miss it.
  const aim = { x: 20 + random() * 230, y: 30 + ((i * 0.618) % 1) * 400 }
  const reach = 230 + random() * 150
  return {
    x: aim.x - Math.cos(angle) * reach * 0.5,
    y: aim.y - Math.sin(angle) * reach * 0.5,
    dx: Math.cos(angle),
    dy: Math.sin(angle),
    reach,
    big,
    tail: (big ? 120 : 64) + random() * 36,
    at: 0.02 + (i / 34) * 0.72,
    life: 0.34 + random() * 0.12,
    ramp: [...['Olmn', 'fghi', 'kTUV', 'OPQR', 'Fvwx'][i % 5]].map(ink),
    grain: Array.from({ length: 160 }, random),
  }
})

export function drawShootingStars(seconds: number, plot: Plot) {
  for (const { x, y, dx, dy, reach, big, tail, at, life, ramp, grain } of meteors) {
    const age = (seconds - finaleStart - at) / life
    if (age <= 0 || age >= 1) continue
    const head = reach * age
    // The head burns out while the tail is still catching up.
    const bright = Math.min(1, (1 - age) * 3.5)
    const length = Math.min(head, tail)
    for (let d = Math.floor(length); d >= 0; d--) {
      const left = 1 - d / tail
      // The far end breaks up the way the planet trails do.
      if (left < 0.6 && grain[(d + Math.floor(seconds * 30)) % grain.length] > left * 1.7) continue
      const px = Math.round(x + dx * (head - d)),
        py = Math.round(y + dy * (head - d))
      const tone = left > 0.93 ? 0xfffdf0 : ramp[Math.min(3, Math.floor((1 - left) * 4))]
      const alpha = bright * (0.3 + 0.7 * left)
      plot(px, py, tone, alpha, 2.4 * alpha * left)
      // Thick at the head, thinning to one pixel.
      if (left > (big ? 0.4 : 0.72)) plot(px, py + 1, tone, alpha, 2 * alpha * left)
      if (big && left > 0.7) plot(px + 1, py, tone, alpha, 2 * alpha * left)
    }
    const hx = Math.round(x + dx * head),
      hy = Math.round(y + dy * head)
    for (let d = big ? 5 : 2; d > 0; d--)
      for (const [i, j] of [
        [d, 0],
        [-d, 0],
        [0, d],
        [0, -d],
      ])
        plot(hx + i, hy + j, 0xfffdf0, bright * (1 - d * 0.16), 2.6 * bright)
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
