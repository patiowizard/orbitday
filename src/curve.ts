export type Knot = [number, number]

export const duration = 13
// Extra time the exported video rests on the result while the sky keeps moving.
export const hold = 2
export const defaultCurve: Knot[] = [
  [0, 0.27],
  [1.625, 0.3],
  [3.315, 0.91],
  [4.745, 1.65],
  [8.385, 1.07],
  [9.815, 0.39],
  [12.675, 0],
  [duration, 0],
]

export function validCurve(input: unknown): input is Knot[] {
  if (!Array.isArray(input) || input.length < 2 || input.length > 20) return false

  let previous = -Infinity
  let hasMotion = false
  for (const knot of input) {
    if (!Array.isArray(knot) || knot.length !== 2) return false
    const [second, speed] = knot
    // Decimal positions 0.1 seconds apart can subtract to slightly less than 0.1.
    if (!Number.isFinite(second) || second - previous < 0.1 - 1e-12) return false
    if (!Number.isFinite(speed) || speed < 0 || speed > 2) return false
    previous = second
    hasMotion ||= speed > 0
  }
  return input[0][0] === 0 && previous === duration && hasMotion
}

export function compileCurve(points: Knot[]): {
  speed: (seconds: number) => number
  progress: (seconds: number) => number
} {
  if (!validCurve(points)) throw new RangeError('Invalid speed curve')

  // Scale before integration so even a curve of subnormal speeds has a usable area.
  const peak = Math.max(...points.map(([, speed]) => speed))
  const speeds = points.map(([, speed]) => speed / peak)
  const widths = points.slice(1).map(([second], index) => second - points[index]![0])
  const slopes = widths.map((width, index) => (speeds[index + 1]! - speeds[index]!) / width)
  const tangents = points.map((_, index) => {
    if (index === 0 || index === points.length - 1) return 0

    const left = slopes[index - 1]!
    const right = slopes[index]!
    if (left === 0 || right === 0 || Math.sign(left) !== Math.sign(right)) return 0

    // The weighted harmonic mean preserves each segment's direction of change.
    const leftWidth = widths[index - 1]!
    const rightWidth = widths[index]!
    const leftWeight = 2 * rightWidth + leftWidth
    const rightWeight = rightWidth + 2 * leftWidth
    const smallest = Math.min(Math.abs(left), Math.abs(right))
    return (
      ((leftWeight + rightWeight) * smallest * Math.sign(left)) /
      (leftWeight * (smallest / Math.abs(left)) + rightWeight * (smallest / Math.abs(right)))
    )
  })

  let total = 0
  const segments = widths.map((width, index) => {
    const [start, startSpeed] = points[index]!
    const [end, endSpeed] = points[index + 1]!
    // Convert the Hermite segment to cubic Bézier controls for evaluation and integration.
    const a = speeds[index]!
    const b = a + (width * tangents[index]!) / 3
    const d = speeds[index + 1]!
    const c = d - (width * tangents[index + 1]!) / 3
    const areaBefore = total
    const controlSum = a + b + c + d
    total += (width * controlSum) / 4
    return { start, end, width, startSpeed, endSpeed, a, b, c, d, areaBefore, controlSum }
  })

  const firstSpeed = points[0]![1]
  const lastSpeed = points[points.length - 1]![1]
  return {
    speed(seconds) {
      if (seconds <= 0) return firstSpeed
      const segment = segments.find(({ end }) => seconds < end)
      if (!segment) return lastSpeed
      const { start, width, startSpeed, endSpeed, a, b, c, d } = segment
      if (seconds === start) return startSpeed
      const t = (seconds - start) / width
      const remaining = 1 - t
      const speed =
        peak *
        (a * remaining ** 3 + 3 * b * remaining ** 2 * t + 3 * c * remaining * t ** 2 + d * t ** 3)
      return Math.max(
        Math.min(startSpeed, endSpeed),
        Math.min(Math.max(startSpeed, endSpeed), speed),
      )
    },
    progress(seconds) {
      if (seconds <= 0) return 0
      const segment = segments.find(({ end }) => seconds < end)
      if (!segment) return 1
      const { start, width, a, b, c, areaBefore, controlSum } = segment
      const t = (seconds - start) / width
      const remaining = 1 - t
      // The quartic antiderivative uses prefix sums of the speed controls.
      const area =
        (width *
          t *
          (4 * a * remaining ** 3 +
            6 * (a + b) * remaining ** 2 * t +
            4 * (a + b + c) * remaining * t ** 2 +
            controlSum * t ** 3)) /
        4
      return Math.max(0, Math.min(1, (areaBefore + area) / total))
    },
  }
}
