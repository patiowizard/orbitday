import { describe, expect, it } from 'vitest'
import { faces, palette, surfaces } from '../src/art.ts'
import { spinFrame, stepAt, stepRate, turnSteps } from '../src/spin.ts'

const outline = (rows: string[]) => rows.map((row) => row.replace(/[^.]/g, 'x'))
describe('surface rotation', () => {
  it('turns every surface under an outline that never moves', () => {
    expect(Object.keys(surfaces)).toEqual(Object.keys(faces))
    for (const name of Object.keys(faces)) {
      const steps = turnSteps(name)
      expect(surfaces[name]).toHaveLength(faces[name].length)
      for (const row of surfaces[name]) expect(row).toHaveLength(steps)
      // A strip wider than the disc hides the far side.
      expect(steps).toBeGreaterThan(faces[name][0].length - 6)
      const turn = Array.from({ length: steps }, (_, step) => spinFrame(name, step))
      for (const rows of turn) {
        expect(outline(rows)).toEqual(outline(faces[name]))
        for (const symbol of rows.join('')) expect(symbol === '.' || symbol in palette).toBe(true)
      }
      expect(new Set(turn.map((rows) => rows.join('\n'))).size).toBe(steps)
      expect(spinFrame(name, steps)).toEqual(turn[0])
    }
  })
  it('carries the red spot around Jupiter and brings it back', () => {
    const spot = (step: number) => {
      const row = spinFrame('Jupiter', step)[10]
      return row.includes('F') ? row.indexOf('F') : -1
    }
    expect(spot(2)).toBe(spot(0) + 2)
    expect(spot(16)).toBe(-1)
    expect(spot(turnSteps('Jupiter'))).toBe(spot(0))
  })
  it('moves five pixels a second', () => {
    expect(stepRate).toBe(5)
    expect([0, 0.19, 0.2, 1].map(stepAt)).toEqual([0, 0, 1, 5])
  })
})
