import { describe, expect, it, vi } from 'vitest'
import { angles, dayNumber, formatOrbits, names, periods, progress, today } from '../src/astro.ts'

// JPL Horizons geometric vectors in the J2000 ecliptic, centered on the Sun.
// Targets 199, 299, 3, 499, 5, 6, 7, 8. Longitudes are atan2(y, x) in degrees
// at 12:00 TDB (within about a minute of the app's noon UTC calendar samples).
// https://ssd-api.jpl.nasa.gov/doc/horizons.html
const horizons = [
  [
    '1800-01-01',
    [132.868133, 149.763835, 103.73777, -134.41005, 90.372004, 128.668871, 176.931036, -132.076287],
  ],
  [
    '2000-01-01',
    [-106.217072, -177.397103, 100.379415, -0.552719, 36.294598, 45.722234, -43.581361, -56.071139],
  ],
  [
    '2024-02-29',
    [-16.289081, -78.859954, 160.057804, -66.913038, 50.869492, -20.53115, 51.939412, -3.073563],
  ],
  [
    '2050-12-31',
    [-176.057088, 145.005363, 99.278366, 46.451199, 146.268187, -50.335466, 171.843947, 56.503273],
  ],
] as const

describe('calendar dates', () => {
  it('uses noon UTC and UTC day differences across leap days and DST', () => {
    expect(dayNumber('1970-01-01')).toBe(0.5)
    expect(dayNumber('1969-12-31')).toBe(-0.5)
    expect(dayNumber('2000-03-01') - dayNumber('2000-02-28')).toBe(2)
    expect(dayNumber('1900-03-01') - dayNumber('1900-02-28')).toBe(1)
    expect(dayNumber('2024-03-11') - dayNumber('2024-03-10')).toBe(1)
  })

  it.each([
    '',
    '1800-01-00',
    '1799-12-31',
    '2051-01-01',
    '1900-02-29',
    '2023-02-29',
    '2024-04-31',
    '2024-13-01',
    '2024-00-01',
    '2024-2-29',
    '2024-02-29\n',
    '2024-02-29T12:00:00Z',
  ])('rejects %j', (date) => {
    expect(dayNumber(date)).toBeNaN()
  })

  it('reads the local date on each side of the UTC day boundary', () => {
    vi.useFakeTimers()
    try {
      vi.setSystemTime(new Date(2024, 1, 29, 0, 15))
      expect(today()).toBe('2024-02-29')
      vi.setSystemTime(new Date(2024, 1, 29, 23, 45))
      expect(today()).toBe('2024-02-29')
    } finally {
      vi.useRealTimers()
    }
  })
})

describe('planet positions', () => {
  it.each(horizons)(
    'matches Horizons on %s within the approximate model tolerance',
    (date, expected) => {
      const toleranceDegrees = [0.01, 0.01, 0.01, 0.03, 0.12, 0.2, 0.05, 0.02]
      angles(dayNumber(date)).forEach((actual, index) => {
        const difference = actual - (expected[index]! * Math.PI) / 180
        const wrappedDegrees =
          (Math.atan2(Math.sin(difference), Math.cos(difference)) * 180) / Math.PI
        expect(Math.abs(wrappedDegrees), names[index]).toBeLessThan(toleranceDegrees[index]!)
      })
    },
  )

  it('preserves complete revolutions and counterclockwise motion across zero', () => {
    const start = dayNumber('2000-01-01')
    const initial = angles(start)
    expect(initial).toHaveLength(names.length)
    expect(angles(start + 100)[0]! - initial[0]!).toBeGreaterThan(2 * Math.PI)

    let previous = initial
    for (let day = 1; day <= 100; day += 1) {
      const current = angles(start + day)
      current.forEach((angle, index) => expect(angle).toBeGreaterThan(previous[index]!))
      previous = current
    }
  })
})

describe('orbit counts', () => {
  it('matches the display examples using sidereal periods in days', () => {
    const elapsedDays = 21 * periods[2]!
    expect(formatOrbits(elapsedDays / periods[0]!)).toBe('87.2')
    expect(formatOrbits(elapsedDays / periods[2]!)).toBe('21')
    expect(formatOrbits(elapsedDays / periods[5]!)).toBe('0.71')
    expect(formatOrbits(elapsedDays / periods[7]!)).toBe('0.13')
    expect(formatOrbits((dayNumber('2021-07-02') - dayNumber('2000-01-01')) / periods[2]!)).toBe(
      '21.5',
    )
  })

  it('distinguishes zero from tiny positive values and trims trailing zeros', () => {
    expect(formatOrbits(0)).toBe('0')
    expect(formatOrbits(1 / periods[7]!)).toBe('<0.01')
    expect(formatOrbits(0.005)).toBe('0.01')
    expect(formatOrbits(1.205)).toBe('1.21')
    expect(formatOrbits(0.7)).toBe('0.7')
  })
})

describe('animation clock', () => {
  const speed = (second: number) => (progress(second + 0.001) - progress(second - 0.001)) / 0.002

  it('starts at zero and holds exactly at completion', () => {
    expect(progress(-1)).toBe(0)
    expect(progress(0)).toBe(0)
    expect(progress(9.499)).toBeLessThan(1)
    expect(progress(9.5)).toBe(1)
    expect(progress(10)).toBe(1)
    expect(progress(11)).toBe(1)
  })

  it('accelerates for four seconds, cruises for two, then decelerates to rest', () => {
    expect(speed(0)).toBeCloseTo(0, 7)
    expect(speed(1)).toBeLessThan(speed(2))
    expect(speed(2)).toBeLessThan(speed(3))
    expect(speed(3)).toBeLessThan(speed(3.9))

    expect(progress(4)).toBeCloseTo(2 / 5.75, 12)
    expect(progress(6)).toBeCloseTo(4 / 5.75, 12)
    for (const time of [4, 5, 6]) {
      expect(speed(time)).toBeCloseTo(1 / 5.75, 7)
    }

    expect(speed(6.1)).toBeLessThan(speed(6))
    expect(speed(7)).toBeLessThan(speed(6.1))
    expect(speed(8)).toBeLessThan(speed(7))
    expect(speed(9)).toBeLessThan(speed(8))
    expect(speed(9.5)).toBeCloseTo(0, 7)
  })
})
