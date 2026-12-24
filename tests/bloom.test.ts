import { describe, expect, it } from 'vitest'
import { Bloom } from '../src/bloom.ts'

const size = 160
function spill(under: number) {
  const bloom = new Bloom(size, size)
  bloom.clear()
  for (let y = 38; y < 42; y++) for (let x = 38; x < 42; x++) bloom.add(x, y, 0xf6c276, 4)
  const data = new Uint8ClampedArray(size * size * 4).fill(under)
  bloom.spill(data)
  return (x: number, y: number) => [...data.subarray((y * size + x) * 4, (y * size + x) * 4 + 3)]
}

describe('bloom', () => {
  it('spills a more saturated color that fades with distance', () => {
    const at = spill(0)
    const [red, green, blue] = at(90, 80)
    expect(red).toBeGreaterThan(green)
    expect(blue / red).toBeLessThan(0x76 / 0xf6)
    expect(at(90, 80)[0]).toBeGreaterThan(at(104, 80)[0])
    expect(at(4, 4)).toEqual([0, 0, 0])
  })
  it('leaves full-brightness pixels alone', () => {
    expect(spill(255)(80, 80)).toEqual([255, 255, 255])
  })
})
