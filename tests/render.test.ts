import { describe, expect, it } from 'vitest'
import { angles, dayNumber } from '../src/astro.ts'
import { drawStill, drawVideo, orbitText, width, height } from '../src/render.ts'

const start = dayNumber('2000-07-02')
const end = dayNumber('2021-07-02')
describe('shared frames', () => {
  it('holds the last frame and supports zero elapsed time', () => {
    const final = Buffer.from(drawVideo(start, end, 9.5))
    expect(final.equals(Buffer.from(drawVideo(start, end, 10)))).toBe(true)
    expect(
      Buffer.from(drawVideo(start, start, 0)).equals(Buffer.from(drawVideo(start, start, 5))),
    ).toBe(true)
    expect(Buffer.from(drawVideo(start, end, 0)).equals(final)).toBe(false)
  })
  it('keeps a fading tail behind Neptune only on the arc already traveled', () => {
    const frame = drawVideo(start, end, 10)
    const angle = angles(end)[7]
    const blue = (offset: number) => {
      const x = Math.round(135 + 121 * Math.cos(angle - offset))
      const y = Math.round(273 - 121 * Math.sin(angle - offset))
      return frame[4 * (y * width + x) + 2]
    }
    expect(blue(0.15)).toBeGreaterThan(blue(0.45))
    expect(blue(0.45)).toBeGreaterThan(blue(1.5))
  })
  it('renders both outputs from the same interval with consistent dimensions', () => {
    expect(orbitText(2, end - start)).toBe('21 orbits')
    expect(orbitText(2, 365)).toBe('1 orbit')
    for (const buffer of [drawStill(start, end), drawVideo(start, end, 10)]) {
      expect(buffer.length).toBe(width * height * 4)
      expect(buffer.every((v, i) => i % 4 !== 3 || v === 255)).toBe(true)
    }
  })
})
