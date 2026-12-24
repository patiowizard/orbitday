import { names, periods, formatOrbits, angles } from './astro.ts'
import { compileCurve, defaultCurve, duration } from './curve.ts'
import { seededRandom } from './sky.ts'
import { sprites, palette } from './art.ts'
import { ornament } from './scroll.ts'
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

// Build the sky once for both slides. Each video frame varies only the star luminance.
function makeBackground() {
  const sky = new Uint8ClampedArray(width * height * 4)
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const u = x / width,
        v = y / height
      const red = Math.exp(-3 * ((u + 0.04) ** 2 + (v - 0.85) ** 2))
      const blue = Math.exp(-3 * ((u - 1.05) ** 2 + (v - 0.16) ** 2))
      const violet =
        Math.exp(-4 * ((u - 0.1) ** 2 + (v + 0.15) ** 2)) +
        Math.exp(-4 * ((u - 0.84) ** 2 + (v - 1.24) ** 2))
      const i = 4 * (y * width + x)
      sky[i] = 6 + 31 * red + 6 * blue + 21 * violet
      sky[i + 1] = 5 + 5 * red + 16 * blue + 7 * violet
      sky[i + 2] = 19 + 10 * red + 47 * blue + 36 * violet
      sky[i + 3] = 255
    }
  const size = 94
  const mask = ornament(size)
  for (let i = 0; i < mask.length; i++) {
    const alpha = mask[i]
    if (!alpha) continue
    const x = (i % size) + 13,
      y = Math.floor(i / size) + 13
    for (const xx of [x, width - 1 - x])
      for (const yy of [y, height - 1 - y]) {
        const p = (yy * width + xx) * 4
        sky[p] += (240 - sky[p]) * alpha
        sky[p + 1] += (187 - sky[p + 1]) * alpha
        sky[p + 2] += (110 - sky[p + 2]) * alpha
      }
  }
  return sky
}
const backdrop = makeBackground()
const random = seededRandom(7126)
const stars = Array.from({ length: 320 }, () => ({
  x: 3 + Math.floor(random() * (width - 6)),
  y: 3 + Math.floor(random() * (height - 6)),
  phase: random() * tau,
  rate: 0.7 + random() * 1.4,
  alpha: 0.18 + random() ** 2 * 0.56,
  ink: random() < 0.45 ? 0xabc6ff : 0xffebdb,
}))

class Frame {
  data = backdrop.slice()
  constructor(seconds = 0) {
    for (const star of stars) {
      const a = star.alpha * (0.78 + 0.22 * Math.sin(star.phase + seconds * star.rate))
      this.light(star.x, star.y, star.ink, a)
      if (star.alpha > 0.4) {
        for (const [dx, dy] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ])
          this.light(star.x + dx, star.y + dy, star.ink, a * 0.28)
      }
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
  const f = new Frame(),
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

export function drawVideo(
  birthDay: number,
  endDay: number,
  seconds: number,
  timing = standardTiming,
) {
  const fraction = timing.progress(seconds)
  const f = new Frame(Math.min(seconds, duration))
  const elapsed = (endDay - birthDay) * fraction
  const start = angles(birthDay),
    now = angles(birthDay + elapsed)
  const previous = angles(birthDay + (endDay - birthDay) * timing.progress(seconds - 1 / 30))
  f.text('Since I was born...', 135, 49)
  // A stable number of decimal places keeps the counter from jumping at whole years.
  const value = elapsed / periods[2]
  const years =
    fraction >= 1 || endDay === birthDay
      ? formatOrbits(value)
      : value.toFixed(endDay - birthDay < periods[2] ? 2 : 1)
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
