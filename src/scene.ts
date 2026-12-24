import { palette } from './art.ts'
import { seededRandom } from './nebula.ts'
import { trailPixel, type Plot } from './trail.ts'

// A cropped limb with hot granules and small loops of plasma, in corner-sized pixels.
const limb = [
  '...5423322112211111111111111112211122322345...',
  '...5433222111111112111111122111112223222455...',
  '....54432211221111211111111221112233222345....',
  '.....4332332211111111121111111222322422345....',
  '.....543332222112221111111221123322223345.....',
  '......5544322332222111222222233222334455......',
  '.......5443344322223322222332223243345........',
  '......54.55432223332332223443223334545........',
  '......5....544334432223332333344455...........',
  '.......55....5543333344333344455..45..........',
  '...............54554433445545.....5...........',
  '...................554445...55..55............',
  '..............................55..............',
]

// Two halves of the same Earth trail, meeting behind the equator.
export function drawScene(plot: Plot) {
  // One sky pixel covers four sprite pixels. Keep the trail on the sky grid.
  const block: Plot = (x, y, color, alpha, glow) => {
    for (let i = 0; i < 4; i++) plot(x * 2 + (i & 1), y * 2 + (i >> 1), color, alpha, glow)
  }
  limb.slice(5).forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      if (row[x] === '.') continue
      block(45 + x, y, parseInt(palette[row[x]].slice(1), 16), 1, 1.3)
    }
  })

  const random = seededRandom(2718)
  let wave = 0
  for (let x = 0; x < 135; x++) {
    const away = Math.abs(x - 67) / 67
    const y = 47 - 15.5 * away ** 2.5
    const life = 1 - Math.max(0, away - 0.18) / 0.82
    wave = wave * 0.8 + (random() - 0.5) * 0.4
    for (let py = Math.floor(y) - 2; py <= Math.ceil(y) + 2; py++)
      trailPixel(2, x, py, life, py - y, wave, random(), block)
  }
}
