import { describe, expect, it } from 'vitest'
import { compileCurve, defaultCurve, duration, validCurve } from '../src/curve.ts'
import type { Knot } from '../src/curve.ts'

describe('speed curve validation', () => {
  it('accepts valid curves, including decimal positions spaced 0.1 seconds apart', () => {
    expect(validCurve(defaultCurve)).toBe(true)
    expect(
      validCurve([
        [0, 0],
        [12.8, 1],
        [12.9, 2],
        [13, 0],
      ]),
    ).toBe(true)
    expect(
      validCurve([
        [0, Number.MIN_VALUE],
        [13, 0],
      ]),
    ).toBe(true)
  })

  it('rejects malformed, out-of-range, stationary, and overly dense curves', () => {
    const invalid: unknown[] = [
      null,
      [],
      [[0, 1]],
      [[0, 0], , [13, 1]],
      [
        [0, 0, 1],
        [13, 1],
      ],
      [
        [0, 1],
        ['13', 1],
      ],
      [
        [0, 1],
        [13, '1'],
      ],
      [
        [0, 1],
        [Infinity, 1],
        [13, 1],
      ],
      [
        [0, 1],
        [NaN, 1],
        [13, 1],
      ],
      [
        [0, 1],
        [13, NaN],
      ],
      [
        [0, 1],
        [13, Infinity],
      ],
      [
        [0, 1],
        [13, -0.01],
      ],
      [
        [0, 1],
        [13, 2.01],
      ],
      [
        [0, 0],
        [13, 0],
      ],
      [
        [0.1, 1],
        [13, 1],
      ],
      [
        [0, 1],
        [12.9, 1],
      ],
      [
        [0, 1],
        [0.09, 1],
        [13, 1],
      ],
      [
        [0, 1],
        [10, 1],
        [10, 1],
        [13, 1],
      ],
      [
        [0, 1],
        [10, 1],
        [9, 1],
        [13, 1],
      ],
      Array.from({ length: 21 }, (_, second) => [second, 1]),
    ]
    for (const curve of invalid) expect(validCurve(curve)).toBe(false)
  })
})

describe('compiled speed curve', () => {
  it('hits each default speed and holds the exact result over its final zero-speed segment', () => {
    const { speed, progress } = compileCurve(defaultCurve)
    for (const [second, expectedSpeed] of defaultCurve) expect(speed(second)).toBe(expectedSpeed)
    expect(speed(-1)).toBe(defaultCurve[0]![1])
    expect(speed(duration + 1)).toBe(0)
    expect(progress(-1)).toBe(0)
    expect(progress(0)).toBe(0)
    expect(progress(12.674)).toBeLessThan(1)
    for (const second of [12.675, 12.85, duration, duration + 1]) expect(progress(second)).toBe(1)
  })

  it('preserves the range and direction between knots and has continuous speed slopes', () => {
    const knots: Knot[] = [
      [0, 0.4],
      [0.1, 1.7],
      [12, 1.85],
      [12.3, 0],
      [12.6, 0],
      [13, 2],
    ]
    const { speed, progress } = compileCurve(knots)
    for (let index = 1; index < knots.length; index += 1) {
      const [start, startSpeed] = knots[index - 1]!
      const [end, endSpeed] = knots[index]!
      let previousSpeed = startSpeed
      let previousProgress = progress(start)
      for (let sample = 1; sample <= 100; sample += 1) {
        const second = start + ((end - start) * sample) / 100
        const currentSpeed = speed(second)
        const currentProgress = progress(second)
        expect(currentSpeed).toBeGreaterThanOrEqual(Math.min(startSpeed, endSpeed))
        expect(currentSpeed).toBeLessThanOrEqual(Math.max(startSpeed, endSpeed))
        expect(
          (currentSpeed - previousSpeed) * Math.sign(endSpeed - startSpeed),
        ).toBeGreaterThanOrEqual(0)
        expect(currentProgress).toBeGreaterThanOrEqual(previousProgress)
        previousSpeed = currentSpeed
        previousProgress = currentProgress
      }
    }
    const step = 1e-8
    for (const [second, value] of knots) {
      const leftSlope = (value - speed(second - step)) / step
      const rightSlope = (speed(second + step) - value) / step
      expect(leftSlope).toBeCloseTo(rightSlope, 4)
    }
    expect(progress(12.3)).toBe(progress(12.6))
  })

  it('integrates the speed and retains its shape when scaled or compiled from subnormal speeds', () => {
    const rising = compileCurve([
      [0, 0],
      [duration, 2],
    ])
    const tiny = compileCurve([
      [0, 0],
      [duration, Number.MIN_VALUE],
    ])
    for (const fraction of [0, 0.25, 0.5, 0.75, 1]) {
      // With zero endpoint slopes the speed is 2(3t² − 2t³), and the total area is 13.
      const second = duration * fraction
      const expected = 2 * fraction ** 3 - fraction ** 4
      expect(rising.speed(second)).toBe(2 * (3 * fraction ** 2 - 2 * fraction ** 3))
      expect(rising.progress(second)).toBeCloseTo(expected, 14)
      expect(tiny.progress(second)).toBeCloseTo(expected, 14)
    }
  })

  it('keeps the compiled curve independent of subsequent edits', () => {
    const knots: Knot[] = [
      [0, 1],
      [duration, 1],
    ]
    const compiled = compileCurve(knots)
    knots[0]![1] = 0
    expect(compiled.speed(0)).toBe(1)
    expect(compiled.progress(duration / 4)).toBe(0.25)
    expect(compileCurve(knots).progress(duration / 4)).toBeLessThan(0.25)
  })
})
