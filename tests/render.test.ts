import { describe, expect, it } from 'vitest'
import { angles, dayNumber } from '../src/astro.ts'
import { drawStill, drawVideo, orbitText, width, height } from '../src/render.ts'

const start = dayNumber('2000-07-02')
const end = dayNumber('2021-07-02')
describe('shared frames', () => {
  it('twinkles on both sides of the frame while keeping the final position', () => {
    const a = drawVideo(start, end, 19.5),
      b = drawVideo(start, end, 20)
    const differences = a.reduce((n, v, i) => n + (v !== b[i] ? 1 : 0), 0)
    expect(differences).toBeGreaterThan(0)
    expect(differences).toBeLessThan(5000)
    expect(Buffer.from(a).equals(Buffer.from(drawVideo(start, end, 0)))).toBe(false)
  })
  it('keeps a fading tail behind Neptune only on the arc already traveled', () => {
    const frame = drawVideo(start, end, 20)
    const angle = angles(end)[7]
    const blue = (offset: number) => {
      const x = Math.round(270 + 242 * Math.cos(angle - offset))
      const y = Math.round(546 - 242 * Math.sin(angle - offset))
      return frame[4 * (y * width + x) + 2]
    }
    expect(blue(0.15)).toBeGreaterThan(blue(0.45))
    expect(blue(0.45)).toBeGreaterThan(blue(1.5))
    const unmoved = drawVideo(end, end, 20)
    const x = Math.round(270 + 242 * Math.cos(angle - 1.5))
    const y = Math.round(546 - 242 * Math.sin(angle - 1.5))
    expect(blue(1.5)).toEqual(unmoved[4 * (y * width + x) + 2])
  })
  it('renders both outputs from the same interval with consistent dimensions', () => {
    expect(orbitText(2, end - start)).toBe('21 orbits')
    expect(orbitText(2, 365)).toBe('1 orbit')
    for (const buffer of [drawStill(start, end), drawVideo(start, end, 20)]) {
      expect(buffer.length).toBe(width * height * 4)
      expect(buffer.every((v, i) => i % 4 !== 3 || v === 255)).toBe(true)
    }
  })
})
