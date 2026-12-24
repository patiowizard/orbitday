import { describe, expect, it } from 'vitest'
import { angles, dayNumber } from '../src/astro.ts'
import { drawStill, drawVideo, orbitText, sun, width, height, yearCounter } from '../src/render.ts'

const start = dayNumber('2000-07-02')
const end = dayNumber('2021-07-02')
describe('shared frames', () => {
  it('keeps twinkling and drifting through the final hold', () => {
    const a = Buffer.from(drawVideo(start, end, 12.675)),
      b = Buffer.from(drawVideo(start, end, 13))
    expect(a.equals(b)).toBe(false)
    expect(b.equals(Buffer.from(drawVideo(start, end, 13)))).toBe(true)
  })
  it('keeps a fading tail behind Neptune only on the arc already traveled', () => {
    const angle = angles(end)[7]
    const frame = drawVideo(start, end, 13),
      unmoved = drawVideo(end, end, 13)
    // Compare with the same sky so clouds and stars behind the tail cancel out. The pixels of
    // the tail change with each drawing, so add up a short stretch of the line.
    const tail = (offset: number) => {
      let blue = 0
      for (let step = -0.06; step <= 0.06; step += 0.004)
        for (let r = 236; r <= 248; r += 2) {
          const x = Math.round(sun.x * 2 + r * Math.cos(angle - offset - step))
          const y = Math.round(sun.y * 2 - r * Math.sin(angle - offset - step))
          const p = 4 * (y * width + x) + 2
          blue += frame[p] - unmoved[p]
        }
      return blue
    }
    expect(tail(0.2)).toBeGreaterThan(tail(0.6))
    expect(tail(0.6)).toBeGreaterThan(0)
    expect(tail(1.7)).toBe(0)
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
    for (const buffer of [drawStill(start, end), drawVideo(start, end, 13)]) {
      expect(buffer.length).toBe(width * height * 4)
      expect(buffer.every((v, i) => i % 4 !== 3 || v === 255)).toBe(true)
    }
  })
})
