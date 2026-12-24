// One pen stroke, reflected across the diagonal. The browser and FFmpeg use
// the same cubic controls so the corner flourishes stay consistent at any size.
const start = [3, 3]
const curves = [
  [19, 4, 23, 23, 37, 19],
  [45, 17, 40, 10, 36, 13],
  [27, 20, 22, 9, 35, 6],
  [50, 3, 60, 24, 72, 14],
  [78, 8, 70, 4, 68, 9],
]
export const flourish = 'M' + start.join(' ') + ' C' + curves.flat().join(' ')

// Only rasterized once. Use round brush coverage for a soft one-pixel edge.
export function ornament(size: number) {
  const result = new Float32Array(size * size)
  const scale = size / 80
  let [x0, y0] = start
  for (const [x1, y1, x2, y2, x3, y3] of curves) {
    for (let step = 0; step <= size; step++) {
      const t = step / size,
        u = 1 - t
      const cubic = (a: number, b: number, c: number, d: number) =>
        scale * (a * u ** 3 + 3 * b * u * u * t + 3 * c * u * t * t + d * t ** 3)
      const x = cubic(x0, x1, x2, x3),
        y = cubic(y0, y1, y2, y3)
      for (let i = Math.floor(x) - 1; i <= Math.ceil(x) + 1; i++)
        for (let j = Math.floor(y) - 1; j <= Math.ceil(y) + 1; j++) {
          const coverage = Math.min(1, scale * 0.94 + 0.5 - Math.hypot(i - x, j - y))
          if (coverage > 0) {
            result[j * size + i] = result[i * size + j] = Math.max(result[j * size + i], coverage)
          }
        }
    }
    x0 = x3
    y0 = y3
  }
  return result
}
