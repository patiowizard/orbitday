import { names, periods, formatOrbits, angles, progress } from './astro.ts'
import { sprites, palette } from './art.ts'
import { glyphs } from './glyphs.ts'

export const width = 270,
  height = 480,
  duration = 10
const bg = 0x100f20,
  ivory = 0xfff1c8,
  gold = 0xf6c276,
  bronze = 0x9c704f
const tau = 2 * Math.PI

const radii = [22, 35, 48, 61, 76, 92, 107, 121]
const inks = Object.fromEntries(
  Object.entries(palette).map(([symbol, hex]) => [symbol, parseInt(hex.slice(1), 16)]),
)
const rgb = (color: number) => [color >> 16, (color >> 8) & 255, color & 255]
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

class Frame {
  data = new Uint8ClampedArray(width * height * 4)
  constructor() {
    const [r, g, b] = rgb(bg)
    for (let i = 0; i < this.data.length; i += 4) {
      this.data[i] = r
      this.data[i + 1] = g
      this.data[i + 2] = b
      this.data[i + 3] = 255
    }
  }
  dot(x: number, y: number, color: number, alpha = 1) {
    const p = (Math.round(y) * width + Math.round(x)) * 4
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
  trim() {
    for (const dx of [-1, 1])
      for (const dy of [-1, 1]) {
        const corner = (x: number, y: number, color = bronze) =>
          this.dot(dx === 1 ? x : width - 1 - x, dy === 1 ? y : height - 1 - y, color)
        for (let i = 9; i < 43; i++) {
          corner(i, 9)
          corner(9, i)
        }
        for (let i = 0; i <= 5; i++) {
          corner(9 + i, 14 - i, gold)
          corner(14 + i, 19 - i, gold)
          corner(14 - i, 19 - i, gold)
          corner(14 + i, 9 + i, gold)
        }
        corner(14, 14, ivory)
      }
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
  f.trim()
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

// Store polar coordinates. Each ring is rasterized once, so the tail can fade
// along the swept arc without bright seams or gaps as the frame rate changes.
const cx = 135,
  cy = 273
const rings = radii.map((r) => {
  const pixels: { x: number; y: number; angle: number; core: boolean }[] = []
  for (let y = -r; y <= r; y++)
    for (let x = -r; x <= r; x++) {
      const distance = Math.abs(Math.hypot(x, y) - r)
      if (distance < 1.1)
        pixels.push({ x: cx + x, y: cy - y, angle: Math.atan2(y, x), core: distance < 0.56 })
    }
  return pixels
})

export function drawVideo(birthDay: number, endDay: number, seconds: number) {
  const f = new Frame()
  const elapsed = (endDay - birthDay) * progress(seconds)
  const start = angles(birthDay),
    now = angles(birthDay + elapsed)
  const previous = angles(birthDay + (endDay - birthDay) * progress(seconds - 1 / 30))
  f.trim()
  f.text('Since I was born...', 135, 49)
  // A stable number of decimal places keeps the counter from jumping at whole years.
  const value = elapsed / periods[2]
  const years =
    seconds >= 9.5 || endDay === birthDay
      ? formatOrbits(value)
      : value.toFixed(endDay - birthDay < periods[2] ? 2 : 1)
  f.text(years, 135, 76, gold, 2)
  f.text(Number(years) === 1 ? 'Earth year' : 'Earth years', 135, 110)
  f.sprite('Sun', cx, cy)
  rings.forEach((ring, i) => {
    const length = Math.min(0.75 * tau, now[i] - start[i])
    const phase = now[i] % tau
    for (const { x, y, angle, core } of ring) {
      const delta = (phase - angle + 2 * tau) % tau
      const brightness = delta < length ? 0.88 * (1 - delta / length) ** 1.4 : 0
      if (core || brightness > 0)
        f.dot(x, y, colors[i], core ? 0.18 + brightness : brightness * 0.72)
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
  target.width = width * 4
  target.height = height * 4
  const context = target.getContext('2d')!
  context.imageSmoothingEnabled = false
  context.drawImage(original, 0, 0, target.width, target.height)
  return new Promise<Blob>((resolve, reject) =>
    target.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('PNG')))),
  )
}
