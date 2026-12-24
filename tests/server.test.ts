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
