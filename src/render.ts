import { names, periods, formatOrbits, angles } from './astro.ts'
import { compileCurve, defaultCurve, duration } from './curve.ts'
import { drawNebula, nebulaRate, rgba, seededRandom } from './nebula.ts'
import { sprites, palette } from './art.ts'
import { corner } from './corner.ts'
import { glyphs } from './glyphs.ts'

// Sprites and lettering stay on the original grid. Use a finer surface for light and arcs.
export const width = 540,
  height = 960
const standardTiming = compileCurve(defaultCurve)
const ivory = 0xfff1c8,
  gold = 0xf6c276,
  bronze = 0x9c704f
const tau = 2 * Math.PI

const radii = [22, 35, 48, 61, 76, 92, 107, 121]
const inks = Object.fromEntries(
  Object.entries(palette).map(([symbol, hex]) => [symbol, parseInt(hex.slice(1), 16)]),
)
const colors = [...'bgmuCLQU'].map((key) => inks[key])
const spritePixels = Object.fromEntries(
  Object.entries(sprites).map(([key, rows]) => {
    const cells: [number, number, number][] = []
    rows.forEach((row, y) =>
      [...row].forEach((symbol, x) => {
        if (symbol !== '.') cells.push([x, y, inks[symbol]])
      }),
    )
    return [key, { cells, w: rows[0].length, h: rows.length }]
  }),
)

function textWidth(value: string) {
  return [...value].reduce((width, c) => width + glyphs[c][0], 0)
}

// The nebula is drawn in chunky cells, each covering 4 × 4 surface pixels.
const cell = 4
const clouds = new Uint32Array((width / cell) * (height / cell))
const backdrop = new Uint8ClampedArray(width * height * 4)
const backdropInks = new Uint32Array(backdrop.buffer)
let backdropStep = -1

function paintBackdrop(seconds: number) {
  // Frames between two cloud steps share the same sky.
  const step = Math.floor(seconds * nebulaRate + 1e-6)
  if (step === backdropStep) return
  backdropStep = step
  const columns = width / cell
  // The Sun sits at 270, 546, so the clouds circle it.
  drawNebula(clouds, columns, height / cell, seconds, 58, 270 / cell, 546 / cell)
  for (let y = 0; y < height; y++) {
    const row = Math.floor(y / cell) * columns
    for (let x = 0; x < width; x++) backdropInks[y * width + x] = rgba(clouds[row + (x >> 2)])
  }
  // Corner pixels are the same size as the nebula cells.
  const rows = height / cell
  for (const [px, py, color] of corner)
    for (const x of [px + 3, columns - 4 - px])
      for (const y of [py + 3, rows - 4 - py])
        for (let i = 0; i < cell * cell; i++)
          backdropInks[(y * cell + (i >> 2)) * width + x * cell + (i & 3)] = rgba(color)
}

type Star = {
  x: number
  y: number
  size: number
  rays: number
  phase: number
  rate: number
  alpha: number
  ink: number
}

// Stars that shine stay out of the lettering, the corners and anything in `busy`.
function makeStars(seed: number, busy: (x: number, y: number) => boolean) {
  const random = seededRandom(seed)
  const tints = [0xfff3d6, 0xffd9b8, 0xd9d0ff, 0xb9d2ff, 0xffffff]
  const stars: Star[] = []
  const add = (count: number, size: () => number, rays: () => number, gap: number) => {
    for (let placed = 0, tries = 0; placed < count && tries < 4000; tries++) {
      const x = 8 + Math.floor(random() * (width - 16)),
        y = 8 + Math.floor(random() * (height - 16))
      const nearCorner = Math.min(x, width - x) < 142 && Math.min(y, height - y) < 142
      const inHeading = Math.abs(x - width / 2) < 165 && y > 80 && y < 262
      // Even a speck would look like a stray pixel on the large number or the corner star.
      const onNumber =
        Math.abs(x - width / 2) < 64 && ((y > 146 && y < 208) || (y > 264 && y < 326))
      const inCorner = Math.min(x, width - x) < 66 && Math.min(y, height - y) < 66
      if (onNumber || inCorner) continue
      if (gap && (nearCorner || inHeading || busy(x, y))) continue
      if (stars.some((star) => Math.hypot(star.x - x, star.y - y) < (star.rays ? 46 : gap)))
        continue
      stars.push({
        x,
        y,
        size: size(),
        rays: rays(),
        phase: random() * tau,
        rate: 1 + random() * 1.5,
        alpha: gap ? 0.95 : 0.4 + random() * 0.45,
        ink: tints[Math.floor(random() * tints.length)],
      })
      placed++
    }
  }
  add(
    13,
    () => 2.7 + random() * 0.9,
    () => 21 + random() * 14,
    80,
  )
  add(
    34,
    () => 2 + random() * 0.7,
    () => 0,
    26,
  )
  add(
    150,
    () => 0.95 + random() * 0.6,
    () => 0,
    0,
  )
  return stars
}
const motionStars = makeStars(7126, (x, y) => Math.hypot(x - 270, y - 546) < 252)
const stillStars = makeStars(4419, (x, y) => x > 40 && x < 500 && y > 262 && y < 884)

class Frame {
  data: Uint8ClampedArray<ArrayBuffer>
  constructor(stars: Star[], seconds = 0) {
    paintBackdrop(seconds)
    this.data = backdrop.slice()
    for (const star of stars) this.shine(star, seconds)
  }
  // A round core with a soft glow. The largest stars also flare into four thin rays.
  shine({ x, y, size, rays, phase, rate, alpha, ink }: Star, seconds: number) {
    const pulse = 0.5 + 0.5 * Math.sin(phase + seconds * rate)
    const glow = size * (rays ? 5.5 : 3)
    const length = rays * (0.5 + 0.5 * pulse)
    const strength = alpha * (rays ? 0.86 + 0.14 * pulse : 0.62 + 0.38 * pulse)
    const reach = Math.ceil(Math.max(glow, length))
    for (let dy = -reach; dy <= reach; dy++)
      for (let dx = -reach; dx <= reach; dx++) {
        if (x + dx < 0 || x + dx >= width || y + dy < 0 || y + dy >= height) continue
        const across = Math.min(Math.abs(dx), Math.abs(dy))
        const distance = Math.sqrt(dx * dx + dy * dy)
        if (distance >= glow && across > 2) continue
        const core = Math.max(0, Math.min(1, size + 0.5 - distance))
        const halo = 0.42 * Math.max(0, 1 - distance / glow) ** 2
        const along = 1 - Math.max(Math.abs(dx), Math.abs(dy)) / (length || 1)
        const ray = along > 0 ? along * Math.max(0, 1 - across / (0.35 + 2 * along ** 2)) : 0
        const light = Math.min(1, Math.max(core, ray) + halo) * strength
        if (light > 0.01) this.light(x + dx, y + dy, core > 0.6 && rays ? 0xfffdf4 : ink, light)
      }
  }
  dot(x: number, y: number, color: number, alpha = 1) {
    const left = Math.round(x) * 2,
      top = Math.round(y) * 2
    this.light(left, top, color, alpha)
    this.light(left + 1, top, color, alpha)
    this.light(left, top + 1, color, alpha)
    this.light(left + 1, top + 1, color, alpha)
  }
  light(x: number, y: number, color: number, alpha: number) {
    const p = (y * width + x) * 4
    const d = this.data
    d[p] += ((color >> 16) - d[p]) * alpha
    d[p + 1] += (((color >> 8) & 255) - d[p + 1]) * alpha
    d[p + 2] += ((color & 255) - d[p + 2]) * alpha
  }
  text(
    value: string,
    x: number,
    y: number,
    color = ivory,
    scale = 1,
    align: 'left' | 'right' | 'center' = 'center',
  ) {
    x = Math.round(x - textWidth(value) * scale * { left: 0, right: 1, center: 0.5 }[align])
    for (const c of value) {
      const [advance, ...rows] = glyphs[c]
      rows.forEach((bits, row) => {
        for (let col = 0; bits; bits >>>= 1, col++) {
          if (!(bits & 1)) continue
          for (let dy = 0; dy < scale; dy++)
            for (let dx = 0; dx < scale; dx++)
              this.dot(x + (col - 2) * scale + dx, y + row * scale + dy, color)
        }
      })
      x += advance * scale
    }
  }
  sprite(name: string, x: number, y: number, scale = 1, opacity = 1) {
    const { w, h, cells } = spritePixels[name]
    const left = Math.round(x - (w * scale) / 2),
      top = Math.round(y - (h * scale) / 2)
    for (const [px, py, color] of cells) {
      for (let j = 0; j < scale; j++)
        for (let i = 0; i < scale; i++)
          this.dot(left + px * scale + i, top + py * scale + j, color, opacity)
    }
  }
  star(x: number, y: number, size: number) {
    for (let i = -size; i <= size; i++) {
      this.dot(x, y + i, gold)
      if (Math.abs(i) < size) this.dot(x + i, y, gold)
    }
    this.dot(x, y, ivory)
  }
}

export function orbitText(index: number, days: number) {
  const value = formatOrbits(days / periods[index])
  return value + (value === '1' ? ' orbit' : ' orbits')
}

export function drawStill(birthDay: number, endDay: number) {
  const f = new Frame(stillStars),
    days = endDay - birthDay
  const earth = formatOrbits(days / periods[2])
  f.text('Since I was born...', 135, 49)
  f.sprite('Earth', 135, 100, 3)
  f.star(94, 105, 3)
  f.star(173, 90, 3)
  f.text(earth, 135, 135, gold, 2)
  f.text(earth === '1' ? 'Earth orbit' : 'Earth orbits', 135, 169)
  for (let x = 35; x < 236; x++) if (Math.abs(x - 135) > 7) f.dot(x, 199, bronze)
  f.star(135, 199, 4)
  let row = 0
  names.forEach((name, i) => {
    if (i === 2) return
    const y = 228 + row++ * 32
    f.sprite(name, 40, y)
    f.text(name, 61, y - 7, ivory, 1, 'left')
    f.text(orbitText(i, days), 242, y - 7, gold, 1, 'right')
  })
  return f.data
}

// Subpixel distances let the colored arc taper smoothly, with no untraveled ring.
const cx = 135,
  cy = 273
const arcs = radii.map((r) => {
  const pixels: { x: number; y: number; angle: number; distance: number }[] = []
  const radius = r * 2
  for (let y = -radius - 5; y <= radius + 5; y++)
    for (let x = -radius - 5; x <= radius + 5; x++) {
      const distance = Math.abs(Math.hypot(x + 0.5, y + 0.5) - radius)
      if (distance < 5)
        pixels.push({
          x: cx * 2 + x,
          y: cy * 2 - y - 1,
          angle: Math.atan2(y + 0.5, x + 0.5),
          distance,
        })
    }
  return pixels
})

/** The running count, without a trailing .0 on whole years. */
export function yearCounter(value: number, days: number, fraction: number) {
  if (fraction >= 1 || days === 0) return formatOrbits(days / periods[2])
  return value.toFixed(days < periods[2] ? 2 : 1).replace(/\.0+$/, '')
}

export function drawVideo(
  birthDay: number,
  endDay: number,
  seconds: number,
  timing = standardTiming,
) {
  const fraction = timing.progress(seconds)
  const f = new Frame(motionStars, Math.min(seconds, duration))
  const elapsed = (endDay - birthDay) * fraction
  const start = angles(birthDay),
    now = angles(birthDay + elapsed)
  const previous = angles(birthDay + (endDay - birthDay) * timing.progress(seconds - 1 / 30))
  f.text('Since I was born...', 135, 49)
  const years = yearCounter(elapsed / periods[2], endDay - birthDay, fraction)
  f.text(years, 135, 76, gold, 2)
  f.text(Number(years) === 1 ? 'Earth year' : 'Earth years', 135, 110)
  f.sprite('Sun', cx, cy)
  arcs.forEach((arc, i) => {
    const length = Math.min(0.75 * tau, now[i] - start[i])
    const phase = now[i] % tau
    for (const { x, y, angle, distance } of arc) {
      const delta = (phase - angle + 2 * tau) % tau
      if (delta >= length) continue
      const fade = 1 - delta / length
      const core = Math.max(0, Math.min(1, 0.92 + 1.1 * fade - distance))
      const halo = 0.2 * Math.max(0, 1 - distance / 5) ** 2
      f.light(x, y, colors[i], Math.min(1, core + halo) * fade)
    }
  })
  names.forEach((name, i) => {
    const swept = now[i] - previous[i]
    // Give rapid inner orbits a directional streak, even at lower playback FPS.
    const arc = Math.min(swept, tau * 0.66)
    const steps = Math.floor((arc * radii[i]) / 3)
    for (let n = steps; n > 0 && swept > 1; n--) {
      const a = now[i] - (arc * n) / steps
      f.sprite(
        name,
        cx + radii[i] * Math.cos(a),
        cy - radii[i] * Math.sin(a),
        1,
        0.13 * (1 - n / (steps + 1)),
      )
    }
    f.sprite(name, cx + radii[i] * Math.cos(now[i]), cy - radii[i] * Math.sin(now[i]))
  })
  return f.data
}

export function paint(canvas: HTMLCanvasElement, pixels: Uint8ClampedArray) {
  const context = canvas.getContext('2d')!
  const buffer = context.createImageData(width, height)
  buffer.data.set(pixels)
  context.putImageData(buffer, 0, 0)
}

export async function exportPng(pixels: Uint8ClampedArray) {
  const original = document.createElement('canvas')
  original.width = width
  original.height = height
  paint(original, pixels)
  const target = document.createElement('canvas')
  target.width = width * 2
  target.height = height * 2
  const context = target.getContext('2d')!
  context.imageSmoothingEnabled = false
  context.drawImage(original, 0, 0, target.width, target.height)
  return new Promise<Blob>((resolve, reject) =>
    target.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('PNG')))),
  )
}
