import { describe, expect, it } from 'vitest'
import { dayNumber } from '../src/astro.ts'
import { parseVideoDates } from '../server/video.ts'

const today = Date.UTC(2026, 11, 24, 12)

describe('video export date validation', () => {
  it('uses the same day numbers as the preview', () => {
    expect(parseVideoDates('{"birth":"2004-02-29","end":"2026-12-24"}', today)).toEqual({
      birthDay: dayNumber('2004-02-29'),
      endDay: dayNumber('2026-12-24'),
    })
  })

  it('only accepts a boolean for the full-range export trial', () => {
    const body = { birth: '2000-01-01', end: '2021-01-01', fullRange: true }
    expect(parseVideoDates(JSON.stringify(body), today)?.fullRange).toBe(true)
    expect(parseVideoDates(JSON.stringify({ ...body, fullRange: 'true' }), today)).toBeNull()
  })

  it('allows a newborn and an end date one day ahead of UTC', () => {
    const date = dayNumber('2026-12-25')
    expect(parseVideoDates('{"birth":"2026-12-25","end":"2026-12-25"}', today)).toEqual({
      birthDay: date,
      endDay: date,
    })
  })

  it.each([
    '{',
    'null',
    '["2000-01-01","2026-12-24"]',
    '{"birth":"2000-01-01"}',
    '{"birth":20000101,"end":"2026-12-24"}',
    '{"birth":"2000-01-01","end":"2026-12-24","fps":30}',
    '{"birth":"2000-01-01T00:00:00Z","end":"2026-12-24"}',
    '{"birth":"2001-02-29","end":"2026-12-24"}',
    '{"birth":"2000-01-01","end":"2026-12-26"}',
    '{"birth":"2000-01-02","end":"2000-01-01"}',
  ])('rejects invalid export input %s', (body) => {
    expect(parseVideoDates(body, today)).toBeNull()
  })
})

describe('speed curve validation', () => {
  const json = (curve: unknown) => JSON.stringify({ birth: '2000-01-01', end: '2020-01-01', curve })
  it('keeps user timing points for the encoder', () => {
    const curve = [
      [0, 0],
      [8, 2],
      [13, 0],
    ]
    expect(parseVideoDates(json(curve), today)?.curve).toEqual(curve)
  })
  it('rejects invalid curves before rendering', () => {
    for (const invalid of [
      null,
      [],
      [
        [0, 0],
        [13, 0],
      ],
      [
        [0, 0],
        [21, 2],
      ],
      [
        [0, 1],
        [7, -1],
        [13, 1],
      ],
      'curve',
    ]) {
      expect(parseVideoDates(json(invalid), today)).toBeNull()
    }
  })
})
