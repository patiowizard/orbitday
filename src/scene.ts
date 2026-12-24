import { palette } from './art.ts'
import { seededRandom } from './nebula.ts'

// Scenery for the stats, on a grid of 2 × 2 sprite pixels like the corners.
export type Block = [x: number, y: number, ink: number, alpha: number, glow: number]
const ink = (key: string) => parseInt(palette[key].slice(1), 16)

// The Sun's lower edge and its rays, hand-placed. The other half mirrors this one.
const half = [
  '............544333222211111111',
  '.............54433322221111111',
  '..............5443332222221111',
  '..........3.....54433332222222',
  '........44........544333333222',
  '.......44............544433333',
  '......5.................555444',
  '..............................',
  '...................3..........',
  '...................4.........3',
  '..................44.........3',
  '..................4..........4',
  '.................5...........4',
  '.............................5',
]
const center = 67
const sunlight = half.flatMap((row, y) =>
  [...row].flatMap((symbol, x): Block[] => {
    if (symbol === '.') return []
    const left = center - row.length + x + 0.5
    return [left, 2 * center - left].map((at) => [at, y, ink(symbol), 1, y < 7 ? 1 : 0.8])
  }),
)

// Earth's path around that Sun: flat behind the planet, then up and out through both sides.
const [bright, light, mid, deep] = ['l', 'm', 'n', 'o'].map(ink)
const random = seededRandom(2718)
const orbit: Block[] = []
for (let x = 0; x < 135; x++) {
  const away = Math.abs(x - center) / 80
  const y = Math.round(18 + 32.5 * Math.sqrt(1 - away * away))
  const checker = (x & 1) === 0
  orbit.push([x, y, random() < 0.3 ? bright : light, 0.95, 0.8])
  orbit.push([x, y + 1, random() < 0.75 ? mid : light, 0.85, 0.4])
  orbit.push([x, y - 1, checker ? light : mid, 0.8, 0.3])
  orbit.push([x, y + 2, checker ? deep : mid, 0.8, 0.2])
  // Both edges dissolve into the sky.
  if (checker) orbit.push([x, y - 2, deep, 0.7, 0.1])
  else orbit.push([x, y + 3, deep, 0.6, 0.1])
}

export const scenery = [...orbit, ...sunlight]
