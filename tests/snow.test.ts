import { describe, expect, it } from 'vitest'
import { dayNumber } from '../src/astro.ts'
import { duration, hold } from '../src/curve.ts'
import { drawSnow, drawStillSnow, flakes, isChristmasBirthday, snowStart } from '../src/snow.ts'

describe('Christmas snow', () => {
  it('only recognizes December 24 and 25, in any year', () => {
    for (const year of [1800, 1969, 1970, 2004, 2025]) {
      expect(isChristmasBirthday(dayNumber(`${year}-12-24`))).toBe(true)
      expect(isChristmasBirthday(dayNumber(`${year}-12-25`))).toBe(true)
      for (const date of ['12-23', '12-26', '11-24', '11-25'])
        expect(isChristmasBirthday(dayNumber(`${year}-${date}`))).toBe(false)
    }
  })
  it('keeps clear of the number, label and list on Stats', () => {
    let count = 0
    drawStillSnow((x, y) => {
      count++
      expect(x >= 88 && x <= 182 && y >= 129 && y <= 178).toBe(false)
      expect(x >= 43 && x <= 227 && y >= 180 && y <= 207).toBe(false)
      expect(y).toBeLessThan(222)
    })
    expect(count).toBeGreaterThan(300)
  })
  it('appears at the end, stays for the last frame and keeps clear of the number', () => {
    for (const rows of Object.values(flakes))
      expect(new Set(rows.map((row) => row.length)).size).toBe(1)
    const pixels = (seconds: number) => {
      const seen: [number, number][] = []
      drawSnow(seconds, (x, y) => seen.push([x, y]))
      return seen
    }
    expect(pixels(snowStart)).toHaveLength(0)
    expect(pixels(duration).length).toBeGreaterThan(500)
    for (let seconds = snowStart; seconds <= duration + hold; seconds += 0.1)
      for (const [x, y] of pixels(seconds)) {
        expect(x >= 88 && x <= 182 && y >= 66 && y <= 112).toBe(false)
        expect(x >= 0 && x < 270).toBe(true)
      }
  })
})
