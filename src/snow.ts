import { finaleStart } from './finale.ts'
import type { Plot } from './trail.ts'

// Hand-placed snowflakes for birthdays on December 24 and 25. They take the place of the
// fireworks around the total and stay through the last frame.
const inks: Record<string, number> = { W: 0xffffff, l: 0xd2efff, b: 0x86c8ff }
export const flakes = {
  large: [
    '..........b..........',
    '..........l..........',
    '.......bW.W.Wb.......',
    '........lWWWl........',
    '.........lWl.........',
    '....b..lW.W.Wl..b....',
    '.b..l...lWWWl...l..b.',
    'bWW.W..l.lWl.l..W.WWb',
    '..WWW..l..W..l..WWW..',
    '...WWW.Wl.W.lW.WWW...',
    '.ll..lWWWlWlWWWl..ll.',
    '....l..WWWWWWW..l....',
    '.......bWWWWWb.......',
    '....l..WWWWWWW..l....',
    '.ll..lWWWlWlWWWl..ll.',
    '...WWW.Wl.W.lW.WWW...',
    '..WWW..l..W..l..WWW..',
    'bWW.W..l.lWl.l..W.WWb',
    '.b..l...lWWWl...l..b.',
    '....b..lW.W.Wl..b....',
    '.........lWl.........',
    '........lWWWl........',
    '.......bW.W.Wb.......',
    '..........l..........',
    '..........b..........',
  ],
  medium: [
    '.......b.......',
    '.......l.......',
    '.....b.W.b.....',
    '.....lWWWl.....',
    '..l...lWl...l..',
    'bWW..l.W.l..WWb',
    '.lWWW.lWl.WWWl.',
    '..l.WWWWWWW.l..',
    '.....WWWWW.....',
    '..l.WWWWWWW.l..',
    '.lWWW.lWl.WWWl.',
    'bWW..l.W.l..WWb',
    '..l...lWl...l..',
    '.....lWWWl.....',
    '.....b.W.b.....',
    '.......l.......',
    '.......b.......',
  ],
  small: [
    '....b....',
    '....l....',
    '.l.lWl.l.',
    'bWl.W.lWb',
    '..WWWWW..',
    '..lWWWl..',
    '..WWWWW..',
    'bWl.W.lWb',
    '.l.lWl.l.',
    '....l....',
    '....b....',
  ],
}

// Around the total and clear of the heading, the label and the corners. The number can be
// four characters wide, so nothing sits between x = 84 and x = 186 beside it.
type Placed = [keyof typeof flakes, number, number][]
const motion: Placed = [
  ['large', 54, 88],
  ['large', 218, 86],
  ['large', 27, 150],
  ['large', 243, 152],
  ['medium', 27, 110],
  ['medium', 245, 114],
  ['medium', 181, 157],
  ['small', 80, 106],
  ['small', 192, 108],
  ['small', 92, 154],
]
// Stats keeps clear of Earth's path above the number and the list below it.
const stats: Placed = [
  ['large', 48, 136],
  ['large', 222, 138],
  ['medium', 24, 184],
  ['medium', 246, 186],
  ['medium', 24, 112],
  ['small', 81, 160],
  ['small', 190, 156],
  ['small', 248, 114],
]
export const snowStart = finaleStart - 0.6

export function isChristmasBirthday(birthDay: number) {
  const date = new Date(birthDay * 86_400_000)
  return date.getUTCMonth() === 11 && (date.getUTCDate() === 24 || date.getUTCDate() === 25)
}

/** Stats is a still image, so it shows the snow after it has settled. */
export function drawStillSnow(plot: Plot) {
  drawSnow(snowStart + 3, plot, stats)
}

export function drawSnow(seconds: number, plot: Plot, placed = motion) {
  placed.forEach(([kind, x, y], i) => {
    const age = seconds - snowStart - ((i * 7) % placed.length) * 0.06
    if (age <= 0) return
    const shown = Math.min(1, age / 0.35)
    // Each one settles gently, sways and breathes on its own beat.
    const sway = Math.sin(age * 1.9 + i * 2.1) * 2
    const px = Math.round(x + sway),
      py = Math.round(y - 5 + 5 * (1 - Math.exp(-age * 1.6)))
    // A brighter pop of light as it appears.
    const glow = shown * (1.7 + 0.7 * Math.sin(age * 3.2 + i) + 2 * Math.exp(-age * 4))
    const rows = flakes[kind]
    rows.forEach((row, j) => {
      for (let k = 0; k < row.length; k++) {
        const ink = inks[row[k]]
        if (ink === undefined) continue
        const left = px + k - (row.length >> 1),
          top = py + j - (rows.length >> 1)
        plot(left, top, ink, shown, 0)
        // The light is bluer than the flake itself.
        plot(left, top, 0x5cb4ff, 0, glow)
      }
    })
  })
}
