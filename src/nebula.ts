// Drifting clouds in a fixed set of inks. Ordered dithering blends the bands, so
// no in-between colors are ever drawn. The page and both slides share this field.
export function seededRandom(seed: number) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
}

// Clouds move in small steps, like a sprite animation, while stars stay smooth.
export const nebulaRate = 12

// Dark to light for each cloud color. All three share the same empty space.
const ramps = [
  ['#050412', '#0f061a', '#190820', '#270c25', '#361129'],
  ['#050412', '#0c0820', '#130b2c', '#1e1039', '#2a1747'],
  ['#050412', '#080921', '#0a102f', '#0e1b3e', '#13294d'],
].map((ramp) => ramp.map((hex) => parseInt(hex.slice(1), 16)))
const levels = ramps[0].length - 1

const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((n) => (n + 0.5) / 16)

const random = seededRandom(90417)
const lattice = Float32Array.from({ length: 32 ** 3 }, random)
const ease = (t: number) => t * t * t * (t * (t * 6 - 15) + 10)

function noise(x: number, y: number, z: number) {
  const x0 = Math.floor(x),
    y0 = Math.floor(y),
    z0 = Math.floor(z)
  const u = ease(x - x0),
    v = ease(y - y0),
    w = ease(z - z0)
  const left = x0 & 31,
    right = (x0 + 1) & 31
  const row = (j: number, k: number) => {
    const line = (((y0 + j) & 31) << 5) | (((z0 + k) & 31) << 10)
    return lattice[left | line] * (1 - u) + lattice[right | line] * u
  }
  const near = row(0, 0) * (1 - v) + row(1, 0) * v
  const far = row(0, 1) * (1 - v) + row(1, 1) * v
  return near * (1 - w) + far * w
}

// How the clouds move and where they thin out. Distances are in cloud widths.
const flow = {
  change: 0.032, // how quickly clouds change shape
  spin: 0.012, // radians per second around the center
  curl: 1.1, // how far the clouds wind into a spiral
  start: 240, // seconds to skip, so red, purple and blue all open the scene
  gap: 0.92, // radius of the dark middle
  clear: 0.62, // how strongly the middle pushes clouds away
}

// Sample the noise around a slowly turning center. Pulling the rings closer together
// stretches each cloud along its orbit, and the thinned middle keeps a ragged edge.
function cloud(dx: number, dy: number, seconds: number) {
  const t = seconds * flow.change
  const r = Math.hypot(dx, dy)
  const angle = Math.atan2(dy, dx) + seconds * flow.spin + flow.curl * Math.exp(-r / 1.6)
  const ring = r * Math.sqrt(0.35 + 0.6 * r)
  const x = 16 + ring * Math.cos(angle),
    y = 16 + ring * Math.sin(angle)
  // Fold the noise back on itself so the clouds bulge and roll as they turn.
  const px = x + 1.5 * noise(x + 11, y + 3, t),
    py = y + 1.5 * noise(x + 5, y + 17, t + 9)
  const density =
    0.55 * noise(px, py, t * 0.8) +
    0.3 * noise(px * 2.1, py * 2.1, t * 1.2 + 4) +
    0.15 * noise(px * 4.3, py * 4.3, t * 1.5 + 8)
  const hue = noise(px * 0.62 + 20, py * 0.62 + 7, t * 0.6 + 13)
  const hollow = flow.clear * Math.exp(-((r / flow.gap) ** 4))
  const rim = 0.16 * Math.exp(-((r - 1.55) ** 2) / 0.3)
  return [(density - 0.25) * 2.1 + rim - hollow, (hue - 0.5) * 2.5 + 0.5]
}

// Keep each band flat through its middle and dither only where two bands meet.
function band(value: number, threshold: number, top: number) {
  const v = Math.max(0, Math.min(top, value * top))
  const base = Math.floor(v)
  return Math.min(top, base + ((v - base - 0.25) / 0.5 > threshold ? 1 : 0))
}

/**
 * Fill `out` with one 0xRRGGBB ink per cell. `scale` is the number of cells per cloud.
 * The clouds circle `cx`, `cy`, given in cells. `fade` thins them to empty space over that
 * many cells at the top and bottom.
 */
export function drawNebula(
  out: Uint32Array,
  width: number,
  height: number,
  seconds: number,
  scale: number,
  cx: number,
  cy: number,
  fade = 0,
) {
  const time = flow.start + Math.floor(seconds * nebulaRate + 1e-6) / nebulaRate
  // The field is smooth, so sample it coarsely and interpolate between samples.
  const step = Math.max(4, Math.round(scale / 14))
  const columns = Math.ceil(width / step) + 1,
    rows = Math.ceil(height / step) + 1
  const density = new Float32Array(columns * rows),
    hue = new Float32Array(columns * rows)
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < columns; i++)
      [density[j * columns + i], hue[j * columns + i]] = cloud(
        (i * step - cx) / scale,
        (j * step - cy) / scale,
        time,
      )
  for (let y = 0; y < height; y++) {
    const line = Math.floor(y / step) * columns,
      v = (y % step) / step
    const lightRow = (y & 3) * 4,
      hueRow = ((y + 1) & 3) * 4
    const thin = fade ? ease(Math.min(1, y / fade, (height - 1 - y) / fade)) : 1
    for (let i = 0; i * step < width; i++) {
      const p = line + i,
        q = p + columns
      const d0 = density[p] * (1 - v) + density[q] * v,
        h0 = hue[p] * (1 - v) + hue[q] * v
      const d1 = (density[p + 1] * (1 - v) + density[q + 1] * v - d0) / step,
        h1 = (hue[p + 1] * (1 - v) + hue[q + 1] * v - h0) / step
      const x0 = i * step
      for (let k = 0; k < step && x0 + k < width; k++) {
        const x = x0 + k
        const level = band((d0 + d1 * k) * thin, bayer[lightRow + (x & 3)], levels)
        // Offset the second matrix so hue and brightness never switch on the same dots.
        const ramp = band(h0 + h1 * k, bayer[hueRow + ((x + 2) & 3)], 2)
        out[y * width + x] = ramps[ramp][level]
      }
    }
  }
}

/** Pack a 0xRRGGBB ink for a Uint32 view of canvas pixels. */
export function rgba(ink: number) {
  return (0xff000000 | ((ink & 255) << 16) | (ink & 0xff00) | (ink >> 16)) >>> 0
}
