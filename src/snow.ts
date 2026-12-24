import { finaleStart } from './finale.ts'
import type { Plot } from './trail.ts'

// Hand-placed snowflakes for birthdays on December 24 and 25. They take the place of the
// fireworks around the total and stay through the last frame.
const inks: Record<string, number> = { W: 0xffffff, l: 0xd2efff, b: 0x86c8ff }
export const flakes = {
  large: [
    '......b......',
    '....l.W.l....',
    '.....lWl.....',
    '.l....W....l.',
    '..l...W...l..',
    '.l.W..W..W.l.',
    '....W.W.W....',
    'bWWWWWWWWWWWb',
    '....W.W.W....',
    '.l.W..W..W.l.',
    '..l...W...l..',
    '.l....W....l.',
    '.....lWl.....',
    '....l.W.l....',
    '......b......',
  ],
  medium: [
    '....b....',
    '...lWl...',
    '.l..W..l.',
    '..W.W.W..',
    '...WWW...',
    'bWWWWWWWb',
    '...WWW...',
    '..W.W.W..',
    '.l..W..l.',
    '...lWl...',
    '....b....',
  ],
  small: ['..b..', 'l.W.l', '.WWW.', 'l.W.l', '..b..'],
}

// Around the total and clear of the heading, the label and the corners. The number can be
// four characters wide, so nothing sits between x = 84 and x = 186 beside it.
const placed: [keyof typeof flakes, number, number][] = [
  ['large', 56, 86],
  ['large', 217, 84],
  ['large', 27, 142],
  ['large', 244, 146],
  ['medium', 29, 90],
  ['medium', 243, 106],
  ['medium', 78, 104],
  ['medium', 193, 104],
  ['medium', 92, 154],
  ['medium', 182, 152],
  ['small', 78, 72],
  ['small', 193, 70],
  ['small', 40, 108],
  ['small', 243, 80],
  ['small', 60, 154],
  ['small', 135, 148],
  ['small', 214, 160],
  ['small', 16, 116],
]
export const snowStart = finaleStart - 0.6

export function isChristmasBirthday(birthDay: number) {
  const date = new Date(birthDay * 86_400_000)
  return date.getUTCMonth() === 11 && (date.getUTCDate() === 24 || date.getUTCDate() === 25)
}

export function drawSnow(seconds: number, plot: Plot) {
  placed.forEach(([kind, x, y], i) => {
    const age = seconds - snowStart - ((i * 7) % placed.length) * 0.035
    if (age <= 0) return
    const shown = Math.min(1, age / 0.35)
    // Each one settles gently, sways and breathes on its own beat.
    const sway = Math.sin(age * 1.9 + i * 2.1) * 2
    const px = Math.round(x + sway),
      py = Math.round(y - 5 + 5 * (1 - Math.exp(-age * 1.6)))
    // A brighter pop of light as it appears.
    const glow = shown * (2.5 + 1.1 * Math.sin(age * 3.2 + i) + 3 * Math.exp(-age * 4))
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
