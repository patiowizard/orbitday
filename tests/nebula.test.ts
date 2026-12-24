import { describe, expect, it } from 'vitest'
import { corner, cornerSize } from '../src/corner.ts'
import { drawNebula, nebulaRate } from '../src/nebula.ts'

const sky = (seconds: number) => {
  const out = new Uint32Array(135 * 240)
  drawNebula(out, 135, 240, seconds, 58, 67.5, 136.5)
  return out
}
const changed = (a: Uint32Array, b: Uint32Array) =>
  a.reduce((n, ink, i) => n + (ink === b[i] ? 0 : 1), 0) / a.length

describe('dithered nebula', () => {
  it('uses a small fixed set of inks instead of a smooth gradient', () => {
    for (const second of [0, 7, 20]) expect(new Set(sky(second)).size).toBeLessThanOrEqual(13)
  })
  it('flows in small steps and reshapes over the whole animation', () => {
    expect(changed(sky(5), sky(5 + 0.4 / nebulaRate))).toBe(0)
    const step = changed(sky(5), sky(5 + 1 / nebulaRate))
    expect(step).toBeGreaterThan(0)
    expect(step).toBeLessThan(0.05)
    expect(changed(sky(0), sky(20))).toBeGreaterThan(0.3)
  })
  it('keeps the middle darker than the clouds around it', () => {
    const light = [0, 0],
      cells = [0, 0]
    for (let second = 0; second < 300; second += 20)
      sky(second).forEach((ink, i) => {
        const r = Math.hypot((i % 135) - 67.5, Math.floor(i / 135) - 136.5)
        const zone = r < 35 ? 0 : r > 70 ? 1 : -1
        if (zone < 0) return
        light[zone] += (ink >> 16) + ((ink >> 8) & 255) + (ink & 255)
        cells[zone]++
      })
    expect(light[0] / cells[0]).toBeLessThan((0.75 * light[1]) / cells[1])
  })
})

it('mirrors the corner across its diagonal without overlapping pixels', () => {
  const cells = new Set(corner.map(([x, y]) => x + ',' + y))
  expect(cells.size).toBe(corner.length)
  for (const [x, y] of corner) {
    expect(cells.has(y + ',' + x)).toBe(true)
    expect(Math.max(x, y)).toBeLessThan(cornerSize)
  }
})

it('thins out to empty space at both edges when asked', () => {
  const out = new Uint32Array(100 * 200)
  drawNebula(out, 100, 200, 0, 50, 50, 94, 18)
  for (let x = 0; x < 100; x++) {
    expect(out[x]).toBe(0x050412)
    expect(out[199 * 100 + x]).toBe(0x050412)
  }
  expect(new Set(out).size).toBeGreaterThan(5)
})
