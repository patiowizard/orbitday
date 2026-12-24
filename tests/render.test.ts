import { describe, expect, it } from 'vitest'
import { glyphs } from '../src/glyphs.ts'
import { drawScene } from '../src/scene.ts'
import { angles, dayNumber, names } from '../src/astro.ts'
import {
  drawStill,
  leaderDots,
  drawVideo,
  orbitText,
  sun,
  width,
  height,
  yearCounter,
} from '../src/render.ts'
import { duration, hold } from '../src/curve.ts'

const start = dayNumber('2000-07-02')
const end = dayNumber('2021-07-02')
describe('shared frames', () => {
  it('keeps twinkling and drifting through the final hold', () => {
    const a = Buffer.from(drawVideo(start, end, 12.675)),
      b = Buffer.from(drawVideo(start, end, 13))
    expect(a.equals(b)).toBe(false)
    expect(b.equals(Buffer.from(drawVideo(start, end, 13)))).toBe(true)
  })
  it('rests on the result with a living sky for the end of the export', () => {
    const a = Buffer.from(drawVideo(start, end, duration + 0.5)),
      b = Buffer.from(drawVideo(start, end, duration + hold))
    expect(a.equals(b)).toBe(false)
    expect(b.equals(Buffer.from(drawVideo(start, end, duration + hold + 1)))).toBe(true)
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

describe('Stats details', () => {
  it('centers the dots to within one pixel of the visible text at different ages', () => {
    for (const days of [0, 1, 365, end - start, 82000]) {
      names.forEach((name, i) => {
        if (name === 'Earth') return
        const count = orbitText(i, days)
        const dots = leaderDots(name, count)
        const ink = (text: string) => {
          let x = 0
          const pixels: number[] = []
          for (const c of text) {
            const [advance, ...rows] = glyphs[c]
            for (let j = 0; j < 16; j++)
              if (rows.some((bits) => bits & (1 << j))) pixels.push(x + j - 2)
            x += advance
          }
          return { first: Math.min(...pixels), last: Math.max(...pixels), width: x }
        }
        const number = ink(count)
        const left = dots[0] - (61 + ink(name).last + 1)
        const right = 242 - number.width + number.first - (dots.at(-1)! + 2)
        expect(Math.abs(left - right)).toBeLessThanOrEqual(1)
        expect(Math.min(left, right)).toBeGreaterThanOrEqual(5)
      })
    }
  })

  it('tapers the equatorial band on both sides', () => {
    const columns = Array.from({ length: 270 }, () => [] as number[])
    drawScene((x, y) => {
      if (y > 50) columns[x].push(y)
    })
    for (let x = 0; x < columns.length; x += 2) {
      expect(columns[x]).toEqual(columns[x + 1])
      for (const y of columns[x]) expect(columns[x]).toContain(y ^ 1)
    }
    for (const x of [110, 159]) {
      const ys = columns[x]
      expect(Math.abs((Math.min(...ys) + Math.max(...ys)) / 2 - 94.5)).toBeLessThanOrEqual(1)
      expect(ys.length).toBeGreaterThan(columns[x < 135 ? 56 : 213].length)
    }
    for (const ys of [...columns.slice(0, 15), ...columns.slice(-15)])
      expect(ys.length).toBeLessThanOrEqual(2)
  })
})
