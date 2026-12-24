// Light that spills from bright pixels. Anything that glows is also drawn into a small
// buffer, one cell per nebula cell. A tight and a wide blur of it are added to the frame.
const cell = 4
// How much of each blur lands on the frame, and how far its color is pushed away from gray.
const strength = { near: 0.3, wide: 0.36, saturation: 1.9 }

type Layer = { columns: number; rows: number; data: Float32Array }
const layer = (columns: number, rows: number): Layer => ({
  columns,
  rows,
  data: new Float32Array(columns * rows * 3),
})

export class Bloom {
  private light: Layer
  private near: Layer
  private glow: Uint16Array
  private wide: Layer
  private wideScratch: Layer
  private sums: Float32Array

  constructor(width: number, height: number) {
    const columns = width / cell,
      rows = height / cell
    this.light = layer(columns, rows)
    this.near = layer(columns, rows)
    this.glow = new Uint16Array(columns * rows * 3)
    // The wide blur is too soft to need full detail.
    this.wide = layer(Math.ceil(columns / 2), Math.ceil(rows / 2))
    this.wideScratch = layer(this.wide.columns, this.wide.rows)
    this.sums = new Float32Array(columns * 3)
  }

  clear() {
    this.light.data.fill(0)
  }

  save(target: Float32Array = new Float32Array(this.light.data.length)) {
    target.set(this.light.data)
    return target
  }

  restore(saved: Float32Array) {
    this.light.data.set(saved)
  }

  /** Add light at a sprite pixel, where four sprite pixels share one cell. */
  add(x: number, y: number, ink: number, amount: number) {
    const { columns, rows, data } = this.light
    const i = x >> 1,
      j = y >> 1
    if (i < 0 || j < 0 || i >= columns || j >= rows) return
    const p = (j * columns + i) * 3
    const share = amount / 4
    data[p] += (ink >> 16) * share
    data[p + 1] += ((ink >> 8) & 255) * share
    data[p + 2] += (ink & 255) * share
  }

  /** Blur the light and add it to an RGBA frame. */
  spill(frame: Uint8ClampedArray) {
    const { near, wide, wideScratch, glow } = this
    const { columns, rows } = near
    across(this.light, near, 1)
    this.down(near, this.light, 1)
    across(this.light, near, 1)
    this.down(near, this.light, 1)
    shrink(this.light, wide)
    for (let pass = 0; pass < 2; pass++) {
      across(wide, wideScratch, 3)
      this.down(wideScratch, wide, 3)
    }
    const light = this.light.data,
      haze = wide.data
    const { saturation } = strength
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < columns; i++) {
        const p = (j * columns + i) * 3,
          q = ((j >> 1) * wide.columns + (i >> 1)) * 3
        const red = light[p] * strength.near + haze[q] * strength.wide,
          green = light[p + 1] * strength.near + haze[q + 1] * strength.wide,
          blue = light[p + 2] * strength.near + haze[q + 2] * strength.wide
        const gray = red * 0.3 + green * 0.59 + blue * 0.11
        glow[p] = Math.max(0, Math.min(255, gray + (red - gray) * saturation)) * 16
        glow[p + 1] = Math.max(0, Math.min(255, gray + (green - gray) * saturation)) * 16
        glow[p + 2] = Math.max(0, Math.min(255, gray + (blue - gray) * saturation)) * 16
      }
    // One step per sprite pixel, blended between cell centers so the falloff stays soft.
    // Whole numbers from here on, because this runs for every pixel of every frame.
    const stride = columns * cell * 4
    const pixels = new Uint8Array(frame.buffer, frame.byteOffset, frame.length)
    for (let y = 0; y < rows * 2; y++) {
      const j = y >> 1,
        next = Math.max(0, Math.min(rows - 1, y & 1 ? j + 1 : j - 1))
      const a = j * columns * 3,
        b = next * columns * 3
      for (let x = 0; x < columns * 2; x++) {
        const i = x >> 1,
          side = x & 1 ? (i + 1 < columns ? i + 1 : i) : i > 0 ? i - 1 : 0
        const p = a + i * 3,
          q = a + side * 3,
          s = b + i * 3,
          t = b + side * 3
        const red = (9 * glow[p] + 3 * (glow[q] + glow[s]) + glow[t]) >> 4,
          green = (9 * glow[p + 1] + 3 * (glow[q + 1] + glow[s + 1]) + glow[t + 1]) >> 4,
          blue = (9 * glow[p + 2] + 3 * (glow[q + 2] + glow[s + 2]) + glow[t + 2]) >> 4
        if (red < 16 && green < 16 && blue < 16) continue
        const start = y * 2 * stride + x * 8
        for (let k = 0; k < 4; k++) {
          const at = start + (k >> 1) * stride + (k & 1) * 4
          const r = pixels[at],
            g = pixels[at + 1],
            l = pixels[at + 2]
          // Bright art keeps its own color. The glow lands on the dark around it.
          const top = r > g ? (r > l ? r : l) : g > l ? g : l
          const room = 255 - top
          // Both weights add up to 16 × 256.
          pixels[at] = r + ((red * room) >> 12)
          pixels[at + 1] = g + ((green * room) >> 12)
          pixels[at + 2] = l + ((blue * room) >> 12)
        }
      }
    }
  }

  // Slide a running total for the whole row downward, which is kinder to memory.
  private down(from: Layer, to: Layer, radius: number) {
    const { columns, rows } = from
    const width = columns * 3
    const { sums } = this
    const source = from.data,
      target = to.data
    const scale = 1 / (2 * radius + 1)
    for (let i = 0; i < width; i++) {
      let sum = 0
      for (let j = 0; j < radius; j++) sum += source[j * width + i]
      sums[i] = sum
    }
    for (let j = 0; j < rows; j++) {
      const row = j * width
      const enter = j + radius < rows ? (j + radius) * width : -1
      const leave = j > radius ? (j - radius - 1) * width : -1
      for (let i = 0; i < width; i++) {
        let sum = sums[i]
        if (enter >= 0) sum += source[enter + i]
        if (leave >= 0) sum -= source[leave + i]
        sums[i] = sum
        target[row + i] = sum * scale
      }
    }
  }
}

function across(from: Layer, to: Layer, radius: number) {
  const { columns, rows } = from
  const source = from.data,
    target = to.data
  const scale = 1 / (2 * radius + 1)
  for (let j = 0; j < rows; j++) {
    const row = j * columns * 3
    let r = 0,
      g = 0,
      b = 0
    for (let i = 0; i < radius; i++) {
      r += source[row + i * 3]
      g += source[row + i * 3 + 1]
      b += source[row + i * 3 + 2]
    }
    for (let i = 0; i < columns; i++) {
      if (i + radius < columns) {
        const p = row + (i + radius) * 3
        r += source[p]
        g += source[p + 1]
        b += source[p + 2]
      }
      if (i > radius) {
        const p = row + (i - radius - 1) * 3
        r -= source[p]
        g -= source[p + 1]
        b -= source[p + 2]
      }
      const p = row + i * 3
      target[p] = r * scale
      target[p + 1] = g * scale
      target[p + 2] = b * scale
    }
  }
}

function shrink(from: Layer, to: Layer) {
  for (let j = 0; j < to.rows; j++)
    for (let i = 0; i < to.columns; i++) {
      const x = i * 2,
        y = j * 2
      const right = Math.min(from.columns - 1, x + 1) - x,
        below = Math.min(from.rows - 1, y + 1) - y
      const p = (y * from.columns + x) * 3,
        q = (j * to.columns + i) * 3
      const down = below * from.columns * 3
      for (let c = 0; c < 3; c++)
        to.data[q + c] =
          (from.data[p + c] +
            from.data[p + right * 3 + c] +
            from.data[p + down + c] +
            from.data[p + down + right * 3 + c]) /
          4
    }
}
