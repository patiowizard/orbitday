import { describe, expect, it } from 'vitest'
import { compileCurve, defaultCurve, duration } from '../src/curve.ts'
import { drawFireworks, finaleStart, shineAt } from '../src/finale.ts'
import { yearCounter } from '../src/render.ts'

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
  it('shines on each planet exactly once', () => {
    for (let planet = 0; planet < 8; planet++) {
      let shines = 0
      for (let frame = 1; frame <= duration * 30; frame++)
        if (shineAt(planet, frame / 30) && !shineAt(planet, (frame - 1) / 30)) shines++
      expect(shines).toBe(1)
      expect(shineAt(planet, duration - 1.4)).toBeDefined()
      expect(shineAt(planet, duration - 0.4)).toBeDefined()
      expect(shineAt(planet, duration)).toBeUndefined()
    }
  })
})
