import { describe, expect, it } from 'vitest'
import { palette, sprites } from '../src/art.ts'
import { boilFrame, boilRate, frames } from '../src/boil.ts'

describe('line boil', () => {
  it('redraws every sprite twice at the same size with palette colors', () => {
    expect(Object.keys(frames)).toEqual(Object.keys(sprites))
    for (const [name, drawings] of Object.entries(frames)) {
      expect(drawings).toHaveLength(3)
      expect(drawings[0]).toEqual(sprites[name as keyof typeof sprites])
      for (const rows of drawings) {
        expect(rows.map((row) => row.length)).toEqual(drawings[0].map((row) => row.length))
        for (const symbol of rows.join('')) expect(symbol === '.' || symbol in palette).toBe(true)
      }
      expect(new Set(drawings.map((rows) => rows.join('\n'))).size).toBe(3)
    }
  })
  it('returns to the original between redraws', () => {
    expect([0, 1, 2, 3, 4].map((step) => boilFrame(step / boilRate))).toEqual([0, 1, 0, 2, 0])
  })
})
