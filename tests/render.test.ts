import { describe, expect, it } from 'vitest'
import { angles, dayNumber } from '../src/astro.ts'
import { drawStill, drawVideo, orbitText, width, height, yearCounter } from '../src/render.ts'

const start = dayNumber('2000-07-02')
const end = dayNumber('2021-07-02')
describe('shared frames', () => {
  it('keeps twinkling and drifting through the final hold', () => {
    const a = Buffer.from(drawVideo(start, end, 19.5)),
      b = Buffer.from(drawVideo(start, end, 20))
    expect(a.equals(b)).toBe(false)
    expect(b.equals(Buffer.from(drawVideo(start, end, 20)))).toBe(true)
  })
  it('keeps a fading tail behind Neptune only on the arc already traveled', () => {
    const angle = angles(end)[7]
    const frame = drawVideo(start, end, 20),
      unmoved = drawVideo(end, end, 20)
    // Compare with the same sky so clouds and stars behind the tail cancel out.
    const tail = (offset: number) => {
      const x = Math.round(270 + 242 * Math.cos(angle - offset))
      const y = Math.round(546 - 242 * Math.sin(angle - offset))
      const p = 4 * (y * width + x) + 2
      return frame[p] - unmoved[p]
    }
    expect(tail(0.15)).toBeGreaterThan(tail(0.45))
    expect(tail(0.45)).toBeGreaterThan(0)
    expect(tail(1.5)).toBe(0)
  })
  it('never shows a trailing .0 on whole years', () => {
    const days = end - start,
      year = 365.25
    for (let day = 0; day <= days; day += 5)
      expect(yearCounter(day / year, days, day / days)).not.toMatch(/\.0+$/)
    expect(yearCounter(20.97, days, 0.999)).toBe('21')
    expect(yearCounter(21, days, 1)).toBe('21')
    expect(yearCounter(14.5, days, 0.7)).toBe('14.5')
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
