export const names = [
  'Mercury',
  'Venus',
  'Earth',
  'Mars',
  'Jupiter',
  'Saturn',
  'Uranus',
  'Neptune',
] as const

// JPL sidereal orbital periods in Julian years, converted to days.
// https://ssd.jpl.nasa.gov/planets/phys_par.html
export const periods = [
  0.2408467, 0.61519726, 1.0000174, 1.8808476, 11.862615, 29.447498, 84.016846, 164.79132,
].map((years) => years * 365.25)

const millisecondsPerDay = 86_400_000
const j2000UnixDay = 10_957.5
const radiansPerDegree = Math.PI / 180
const turn = Math.PI * 2

// JPL Table 1 for 1800–2050, in planet order. Earth uses the Earth–Moon barycenter.
// Columns are eccentricity, inclination, mean longitude, longitude of perihelion,
// and longitude of the ascending node. Each second row gives rates per century.
// The semimajor axis cancels when taking the angle of the projected position.
// https://ssd.jpl.nasa.gov/planets/approx_pos.html
const elements = [
  [
    [0.20563593, 7.00497902, 252.2503235, 77.45779628, 48.33076593],
    [0.00001906, -0.00594749, 149472.67411175, 0.16047689, -0.12534081],
  ],
  [
    [0.00677672, 3.39467605, 181.9790995, 131.60246718, 76.67984255],
    [-0.00004107, -0.0007889, 58517.81538729, 0.00268329, -0.27769418],
  ],
  [
    [0.01671123, -0.00001531, 100.46457166, 102.93768193, 0],
    [-0.00004392, -0.01294668, 35999.37244981, 0.32327364, 0],
  ],
  [
    [0.0933941, 1.84969142, -4.55343205, -23.94362959, 49.55953891],
    [0.00007882, -0.00813131, 19140.30268499, 0.44441088, -0.29257343],
  ],
  [
    [0.04838624, 1.30439695, 34.39644051, 14.72847983, 100.47390909],
    [-0.00013253, -0.00183714, 3034.74612775, 0.21252668, 0.20469106],
  ],
  [
    [0.05386179, 2.48599187, 49.95424423, 92.59887831, 113.66242448],
    [-0.00050991, 0.00193609, 1222.49362201, -0.41897216, -0.28867794],
  ],
  [
    [0.04725744, 0.77263783, 313.23810451, 170.9542763, 74.01692503],
    [-0.00004397, -0.00242939, 428.48202785, 0.40805281, 0.04240589],
  ],
  [
    [0.00859048, 1.77004347, -55.12002969, 44.96476227, 131.78422574],
    [0.00005105, 0.00035372, 218.45945325, -0.32241464, -0.00508664],
  ],
] as const

/** Days since the Unix epoch at noon UTC, with invalid calendar dates returning NaN. */
export function dayNumber(iso: string): number {
  if (iso.length !== 10 || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return NaN

  const year = Number(iso.slice(0, 4))
  if (year < 1800 || year > 2050) return NaN

  const month = Number(iso.slice(5, 7))
  const day = Number(iso.slice(8, 10))
  const noon = Date.UTC(year, month - 1, day, 12)
  if (new Date(noon).toISOString().slice(0, 10) !== iso) return NaN
  return noon / millisecondsPerDay
}

export function today(): string {
  const now = new Date()
  const year = String(now.getFullYear()).padStart(4, '0')
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/** Continuous counterclockwise angles in radians projected onto the J2000 ecliptic. */
export function angles(day: number): number[] {
  const centuries = (day - j2000UnixDay) / 36525
  return elements.map(([epoch, rates]) => {
    const eccentricity = epoch[0] + rates[0] * centuries
    const inclination = (epoch[1] + rates[1] * centuries) * radiansPerDegree
    const longitude = (epoch[2] + rates[2] * centuries) * radiansPerDegree
    const perihelion = (epoch[3] + rates[3] * centuries) * radiansPerDegree
    const node = (epoch[4] + rates[4] * centuries) * radiansPerDegree

    const anomaly = longitude - perihelion
    const meanAnomaly = anomaly - Math.round(anomaly / turn) * turn
    let eccentricAnomaly = meanAnomaly + eccentricity * Math.sin(meanAnomaly)
    for (let step = 0; step < 4; step += 1) {
      eccentricAnomaly -=
        (eccentricAnomaly - eccentricity * Math.sin(eccentricAnomaly) - meanAnomaly) /
        (1 - eccentricity * Math.cos(eccentricAnomaly))
    }

    const x = Math.cos(eccentricAnomaly) - eccentricity
    const y = Math.sqrt(1 - eccentricity ** 2) * Math.sin(eccentricAnomaly)
    const argument = perihelion - node
    const xProjected = x * Math.cos(argument) - y * Math.sin(argument)
    const yProjected = (x * Math.sin(argument) + y * Math.cos(argument)) * Math.cos(inclination)
    const projectedLongitude = Math.atan2(yProjected, xProjected) + node

    // Select the revolution nearest to the mean longitude so trails can span zero.
    return projectedLongitude + Math.round((longitude - projectedLongitude) / turn) * turn
  })
}

// Integral of a half-cosine ramp from rest to peak speed.
function rampArea(seconds: number, duration: number): number {
  return (seconds - (duration / Math.PI) * Math.sin((Math.PI * seconds) / duration)) / 2
}

export function progress(seconds: number): number {
  if (seconds <= 0) return 0
  if (seconds < 4) return rampArea(seconds, 4) / 5.75
  if (seconds <= 6) return (seconds - 2) / 5.75
  if (seconds < 9.5) return 1 - rampArea(9.5 - seconds, 3.5) / 5.75
  return 1
}

const tenths = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1, useGrouping: false })
const hundredths = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2, useGrouping: false })

export function formatOrbits(orbits: number): string {
  const rounded = (orbits >= 10 ? tenths : hundredths).format(orbits)
  return orbits > 0 && rounded === '0' ? '<0.01' : rounded
}
