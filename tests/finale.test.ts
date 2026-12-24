import { describe, expect, it } from 'vitest'
import { compileCurve, defaultCurve, duration } from '../src/curve.ts'
import { angles, dayNumber } from '../src/astro.ts'
import {
  drawFireworks,
  drawShootingStars,
  finaleStart,
  flashStart,
  shineAt,
} from '../src/finale.ts'
import { drawVideo, sun, width, yearCounter } from '../src/render.ts'

const sparks = (seconds: number) => {
  let count = 0
  drawFireworks(seconds, () => count++)
  return count
}
describe('finale', () => {
  it('starts once the total has settled and is over before the last frame', () => {
    const days = 21.5 * 365.25636
    const fraction = compileCurve(defaultCurve).progress(finaleStart)
    expect(yearCounter(21.5 * fraction, days, fraction)).toBe('21.5')
    expect(sparks(finaleStart - 0.01)).toBe(0)
    expect(sparks(finaleStart + 0.5)).toBeGreaterThan(50)
    expect(sparks(duration - 1 / 30)).toBe(0)
  })
  it('sends shooting stars across only after the total has settled', () => {
    const pixels = (seconds: number) => {
      let count = 0
      drawShootingStars(seconds, () => count++)
      return count
    }
    expect(pixels(finaleStart)).toBe(0)
    expect(pixels(flashStart)).toBeGreaterThan(400)
    expect(pixels(duration)).toBe(0)
  })
  it('covers every planet completely, then flashes them all at once', () => {
    for (let planet = 0; planet < 8; planet++) {
      expect(shineAt(planet, flashStart - 0.7)).toBeUndefined()
      expect(shineAt(planet, flashStart - 0.01)).toMatchObject({ cover: 1, flash: false })
      expect(shineAt(planet, flashStart)).toEqual({ cover: 1, fade: 0, flash: true })
      expect(shineAt(planet, duration)).toBeUndefined()
    }
  })
  it('turns the whole of Neptune white at the flash', () => {
    const end = dayNumber('2021-07-02')
    const angle = angles(end)[7]
    const frame = drawVideo(dayNumber('2000-07-02'), end, flashStart + 1 / 60)
    for (let dy = -10; dy <= 10; dy += 2)
      for (let dx = -10; dx <= 10; dx += 2) {
        const x = Math.round(sun.x * 2 + 242 * Math.cos(angle)) + dx,
          y = Math.round(sun.y * 2 - 242 * Math.sin(angle)) + dy
        expect(
          Math.min(...frame.subarray((y * width + x) * 4, (y * width + x) * 4 + 3)),
        ).toBeGreaterThan(220)
      }
  })
})
