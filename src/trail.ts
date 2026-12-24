import { palette } from './art.ts'
import { stepAt } from './spin.ts'
import { seededRandom } from './nebula.ts'

const tau = 2 * Math.PI
const ink = (key: string) => parseInt(palette[key].slice(1), 16)

// Light to dark, picked from each planet's own colors.
const ramps = ['abcd', 'fghi', 'lmno', 'tuvw', 'ACDE', 'GLMN', 'OQRS', 'TUVW'].map((keys) =>
  [...keys].map(ink),
)
const spark = 0xfffdf0
// The texture has three drawings and changes on the same beat as the planets.
const drawings = 3

type Cell = { x: number; y: number; angle: number; offset: number; grain: number[]; wave: number[] }
type Glint = { x: number; y: number; angle: number; phase: number; rate: number; big: boolean }

// Every pixel near one orbit, with its own random grain in each drawing.
function makeOrbit(radius: number, cx: number, cy: number, seed: number) {
  const random = seededRandom(seed)
  const bends = Array.from({ length: drawings }, () =>
    Array.from({ length: Math.round(radius * 0.9) }, () => random() - 0.5),
  )
  const cells: Cell[] = []
  for (let y = -radius - 4; y <= radius + 4; y++)
    for (let x = -radius - 4; x <= radius + 4; x++) {
      const offset = Math.hypot(x, y) - radius
      if (Math.abs(offset) > 2.6) continue
      const angle = Math.atan2(-y, x)
      const wave = bends.map((bend) => {
        const at = ((angle + tau) % tau) * (bend.length / tau)
        const i = Math.floor(at),
          t = at - i
        return bend[i % bend.length] * (1 - t) + bend[(i + 1) % bend.length] * t
      })
      const grain = bends.map(() => random())
      cells.push({ x: cx + x, y: cy + y, angle, offset, grain, wave })
    }
  const glints: Glint[] = Array.from({ length: Math.round(2 + radius * 0.08) }, () => {
    const angle = random() * tau - Math.PI
    const r = radius + (random() - 0.5) * 7
    return {
      x: Math.round(cx + r * Math.cos(angle)),
      y: Math.round(cy - r * Math.sin(angle)),
      angle,
      phase: random() * tau,
      rate: 2.5 + random() * 3.5,
      big: random() < 0.1,
    }
  })
  return { cells, glints }
}

export type Plot = (x: number, y: number, ink: number, alpha: number, glow: number) => void

export function trailPixel(
  index: number,
  x: number,
  y: number,
  life: number,
  offset: number,
  wave: number,
  g: number,
  plot: Plot,
) {
  // The line wobbles a little more as it ages and thins to a single pixel.
  const distance = Math.abs(offset - wave * (1.4 - 0.7 * life))
  if (distance > 0.52 + 1.05 * life * life) return
  // Past the middle the line breaks up, and the gaps move with every drawing.
  if (life < 0.55 && g > 0.12 + 1.6 * life) return
  const shade = life + (g - 0.5) * 0.42 + (distance < 0.5 ? 0.08 : -0.14)
  const tone = shade > 0.84 ? 0 : shade > 0.5 ? 1 : shade > 0.24 ? 2 : 3
  plot(x, y, ramps[index][tone], 0.45 + 0.55 * life, 0.75 * life)
}

export function makeTrails(radii: number[], cx: number, cy: number) {
  const orbits = radii.map((radius, i) => makeOrbit(radius, cx, cy, 311 + i * 97))
  /** Draw the arc a planet just traveled, ending `length` radians behind `now`. */
  return (index: number, now: number, length: number, seconds: number, plot: Plot) => {
    if (length <= 0) return
    const { cells, glints } = orbits[index]
    const ramp = ramps[index]
    const phase = now % tau
    const drawing = (stepAt(seconds) + index) % drawings
    for (const { x, y, angle, offset, grain, wave } of cells) {
      const behind = (phase - angle + 2 * tau) % tau
      if (behind >= length) continue
      const life = 1 - behind / length
      trailPixel(index, x, y, life, offset, wave[drawing], grain[drawing], plot)
    }
    for (const { x, y, angle, phase: offset, rate, big } of glints) {
      const behind = (phase - angle + 2 * tau) % tau
      if (behind >= length) continue
      const life = 1 - behind / length
      // Each glint is dark most of the time and pops for a moment.
      const flash = Math.sin(offset + seconds * rate) ** 7 * (0.45 + 0.55 * life)
      if (flash < 0.12) continue
      plot(x, y, spark, Math.min(1, flash * 1.5), 3 * flash)
      if (flash < 0.4) continue
      const reach = big && flash > 0.62 ? 2 : 1
      for (let d = 1; d <= reach; d++)
        for (const [dx, dy] of [
          [d, 0],
          [-d, 0],
          [0, d],
          [0, -d],
        ])
          plot(x + dx, y + dy, ramp[0], flash * (d === 1 ? 0.95 : 0.5), 0.5 * flash)
    }
  }
}
