import { names, periods, formatOrbits, angles } from './astro.ts'
import { compileCurve, defaultCurve, duration } from './curve.ts'
import { drawNebula, nebulaRate, rgba, seededRandom } from './nebula.ts'
import { palette } from './art.ts'
import { boilFrame, frames } from './boil.ts'
import { Bloom } from './bloom.ts'
import { makeTrails } from './trail.ts'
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
export const sun = { x: 135, y: 296 }
const inks = Object.fromEntries(
  Object.entries(palette).map(([symbol, hex]) => [symbol, parseInt(hex.slice(1), 16)]),
)
type Drawing = { cells: [number, number, number][]; w: number; h: number }
const drawings: Record<string, Drawing[]> = Object.fromEntries(
  Object.entries(frames).map(([name, redraws]) => [
    name,
    redraws.map((rows) => ({
      cells: rows.flatMap((row, y) =>
        [...row].flatMap((symbol, x): [number, number, number][] =>
          symbol === '.' ? [] : [[x, y, inks[symbol]]],
        ),
      ),
      w: rows[0].length,
      h: rows.length,
    })),
  ]),
)

// Air around each body. Thick on Earth and the giants, barely there on Mars, none on Mercury.
// `glow` is how much light the body itself spills.
const air: Record<
  string,
  { radius: number; ink: number; alpha: number; deep: number; glow: number }
> = {
  Sun: { radius: 9, ink: 0xffa03c, alpha: 0.5, deep: 4, glow: 2.6 },
  Mercury: { radius: 6, ink: 0, alpha: 0, deep: 0, glow: 0.12 },
  Venus: { radius: 7.5, ink: 0xffd98c, alpha: 0.36, deep: 2, glow: 0.4 },
  Earth: { radius: 8, ink: 0x6cc6ff, alpha: 0.7, deep: 3, glow: 0.6 },
  Mars: { radius: 6.5, ink: 0xff8a60, alpha: 0.16, deep: 1, glow: 0.22 },
  Jupiter: { radius: 8.5, ink: 0xffc890, alpha: 0.42, deep: 3, glow: 0.5 },
  Saturn: { radius: 7, ink: 0xffe2a0, alpha: 0.38, deep: 3, glow: 0.45 },
  Uranus: { radius: 7, ink: 0x8ffcf0, alpha: 0.46, deep: 3, glow: 0.5 },
  Neptune: { radius: 7, ink: 0x7f8fff, alpha: 0.5, deep: 3, glow: 0.65 },
}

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
  // The clouds circle the Sun.
  drawNebula(clouds, columns, height / cell, seconds, 58, (sun.x * 2) / cell, (sun.y * 2) / cell)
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
function makeStars(
  seed: number,
  busy: (x: number, y: number) => boolean,
  number: (y: number) => boolean,
) {
  const random = seededRandom(seed)
  const tints = [0xfff3d6, 0xffd9b8, 0xd9d0ff, 0xb9d2ff, 0xffffff]
  const stars: Star[] = []
  const add = (count: number, size: () => number, rays: () => number, gap: number) => {
    for (let placed = 0, tries = 0; placed < count && tries < 4000; tries++) {
      const x = 8 + Math.floor(random() * (width - 16)),
        y = 8 + Math.floor(random() * (height - 16))
      const nearCorner = Math.min(x, width - x) < 142 && Math.min(y, height - y) < 142
      const inHeading = Math.abs(x - width / 2) < 190 && y > 76 && y < 310
      // Even a speck would look like a stray pixel on the large number or the corner star.
      const onNumber = Math.abs(x - width / 2) < 130 && number(y)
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
const motionStars = makeStars(
  7126,
  (x, y) => Math.hypot(x - sun.x * 2, y - sun.y * 2) < 258,
  (y) => y > 128 && y < 222,
)
const stillStars = makeStars(
  4419,
  (x, y) => x > 40 && x < 500 && y > 230 && y < 884,
  (y) => y > 262 && y < 362,
)

const bloom = new Bloom(width, height)
// Twinkling and drifting are slow, so the sky and its light are redrawn 20 times a second.
const skyRate = 20
let sky: { stars: Star[]; step: number; data: Uint8ClampedArray; light: Float32Array } | undefined

class Frame {
  data: Uint8ClampedArray<ArrayBuffer>
  seconds: number
  constructor(stars: Star[], seconds = 0) {
    this.seconds = seconds
    const step = Math.floor(seconds * skyRate + 1e-6)
    if (sky?.stars === stars && sky.step === step) {
      this.data = sky.data.slice()
      bloom.restore(sky.light)
      return
    }
    seconds = step / skyRate
    paintBackdrop(seconds)
    bloom.clear()
    this.data = backdrop.slice()
    // The gold corners breathe slowly.
    const pulse = 1.15 + 0.25 * Math.sin(seconds * 1.7)
    for (const [px, py, color] of corner)
      for (const x of [px + 3, width / cell - 4 - px])
        for (const y of [py + 3, height / cell - 4 - py]) bloom.add(x * 2, y * 2, color, 4 * pulse)
    for (const star of stars) this.shine(star, seconds)
    sky = { stars, step, data: this.data.slice(), light: bloom.save() }
  }
  // A round core with a soft glow. The largest stars also flare into four thin rays.
  shine({ x, y, size, rays, phase, rate, alpha, ink }: Star, seconds: number) {
    const pulse = 0.5 + 0.5 * Math.sin(phase + seconds * rate)
    const glow = size * (rays ? 5.5 : 3)
    const length = rays * (0.5 + 0.5 * pulse)
    const strength = alpha * (rays ? 0.86 + 0.14 * pulse : 0.62 + 0.38 * pulse)
    if (rays) bloom.add(x >> 1, y >> 1, ink, 7 * strength * pulse)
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
    if (left < 0 || top < 0 || left >= width || top >= height) return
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
    glow = 0.9,
  ) {
    x = Math.round(x - textWidth(value) * scale * { left: 0, right: 1, center: 0.5 }[align])
    for (const c of value) {
      const [advance, ...rows] = glyphs[c]
      rows.forEach((bits, row) => {
        for (let col = 0; bits; bits >>>= 1, col++) {
          if (!(bits & 1)) continue
          for (let dy = 0; dy < scale; dy++)
            for (let dx = 0; dx < scale; dx++) {
              const px = x + (col - 2) * scale + dx,
                py = y + row * scale + dy
              this.dot(px, py, color)
              bloom.add(px, py, color, glow)
            }
        }
      })
      x += advance * scale
    }
  }
  /** One step of a body's motion blur. */
  ghost(name: string, x: number, y: number, opacity: number) {
    const { w, h, cells } = drawings[name][0]
    const left = Math.round(x - w / 2),
      top = Math.round(y - h / 2)
    for (const [px, py, color] of cells) this.dot(left + px, top + py, color, opacity)
  }
  sprite(name: string, x: number, y: number, scale = 1) {
    // Offset each body so they never all redraw on the same beat.
    const { w, h, cells } = drawings[name][boilFrame(this.seconds, name.length)]
    const left = Math.round(x - (w * scale) / 2),
      top = Math.round(y - (h * scale) / 2)
    const { radius, ink, alpha, deep, glow } = air[name]
    // Rings of sprite-sized pixels that thin out away from the surface.
    const mx = left + (w * scale) / 2 - 0.5,
      my = top + (h * scale) / 2 - 0.5
    const reach = Math.ceil((radius + deep) * scale)
    const steps = deep * Math.min(scale, 2)
    for (let j = -reach; j <= reach && deep; j++)
      for (let i = -reach; i <= reach; i++) {
        const px = Math.round(mx) + i,
          py = Math.round(my) + j
        const height = (Math.hypot(px - mx, py - my) / scale - radius) / deep
        if (height > 1 || height < -0.4) continue
        const thin = 1 - Math.floor(Math.max(0, height) * steps) / steps
        this.dot(px, py, ink, alpha * thin * thin)
        bloom.add(px, py, ink, alpha * thin * thin * 0.9)
      }
    for (const [px, py, color] of cells)
      for (let j = 0; j < scale; j++)
        for (let i = 0; i < scale; i++) {
          this.dot(left + px * scale + i, top + py * scale + j, color)
          bloom.add(left + px * scale + i, top + py * scale + j, color, glow)
        }
  }
  finish() {
    bloom.spill(this.data)
    return this.data
  }
  star(x: number, y: number, size: number) {
    for (let i = -size; i <= size; i++) {
      this.dot(x, y + i, gold)
      if (Math.abs(i) < size) this.dot(x + i, y, gold)
      bloom.add(x, y + i, gold, 1.5)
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
  f.text('Since I was born...', 135, 44)
  f.sprite('Earth', 135, 95, 3)
  f.star(91, 102, 3)
  f.star(178, 84, 3)
  f.text(earth, 135, 129, gold, 4, 'center', 1.1)
  f.text(earth === '1' ? 'Earth orbit' : 'Earth orbits', 135, 181, ivory, 2, 'center', 0.6)
  for (let x = 35; x < 236; x++)
    if (Math.abs(x - 135) > 7) {
      f.dot(x, 223, bronze)
      bloom.add(x, 223, bronze, 0.8)
    }
  f.star(135, 223, 4)
  let row = 0
  names.forEach((name, i) => {
    if (i === 2) return
    const y = 250 + row++ * 28
    f.sprite(name, 40, y)
    f.text(name, 61, y - 7, ivory, 1, 'left')
    f.text(orbitText(i, days), 242, y - 7, gold, 1, 'right')
  })
  return f.finish()
}

const drawTrail = makeTrails(radii, sun.x, sun.y)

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
  f.text('Since I was born...', 135, 44)
  const years = yearCounter(elapsed / periods[2], endDay - birthDay, fraction)
  f.text(years, 135, 62, gold, 4, 'center', 1.1)
  f.text(Number(years) === 1 ? 'Earth year' : 'Earth years', 135, 115, ivory, 2, 'center', 0.6)
  f.sprite('Sun', sun.x, sun.y)
  names.forEach((_, i) => {
    const length = Math.min(0.78 * tau, now[i] - start[i])
    drawTrail(i, now[i], length, f.seconds, (x, y, ink, alpha, glow) => {
      f.dot(x, y, ink, alpha)
      bloom.add(x, y, ink, glow)
    })
  })
  names.forEach((name, i) => {
    const swept = now[i] - previous[i]
    // Give rapid inner orbits a directional streak, even at lower playback FPS.
    const arc = Math.min(swept, tau * 0.66)
    const steps = Math.floor((arc * radii[i]) / 3)
    for (let n = steps; n > 0 && swept > 1; n--) {
      const a = now[i] - (arc * n) / steps
      f.ghost(
        name,
        sun.x + radii[i] * Math.cos(a),
        sun.y - radii[i] * Math.sin(a),
        0.13 * (1 - n / (steps + 1)),
      )
    }
    f.sprite(name, sun.x + radii[i] * Math.cos(now[i]), sun.y - radii[i] * Math.sin(now[i]))
  })
  return f.finish()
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
