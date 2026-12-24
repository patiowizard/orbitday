import { faces, surfaces } from './art.ts'

// The surface moves one pixel at a time. Trails change their drawing on the same beat.
export const stepRate = 5
export const stepAt = (seconds: number) => Math.floor(seconds * stepRate + 1e-6)

// Light to dark. The spot on Jupiter borrows its shadow from Mars.
const ramps = ['Fv', '12345', 'abcde', 'fghij', 'kl', 'mnop', 'qrs', 'tuvwx', 'ABCDE', 'GHIJK']
ramps.push('OPQRS', 'TUVWX')
const lighter: Record<string, string> = {},
  darker: Record<string, string> = {}
for (const ramp of ramps)
  [...ramp].forEach((ink, i) => {
    lighter[ink] = ramp[i - 1] ?? ink
    darker[ink] = ramp[i + 1] ?? ink
  })
const shades: Record<string, (ink: string) => string> = {
  '+': (ink) => lighter[ink],
  '-': (ink) => ink,
  '=': (ink) => darker[ink],
  '#': (ink) => darker[darker[ink]],
}

/** How many steps one full turn takes. */
export const turnSteps = (name: string) => surfaces[name][0].length

/** One drawing of a body. The surface slides to the right and wraps around the back. */
export function spinFrame(name: string, step: number): string[] {
  const turn = turnSteps(name)
  return faces[name].map((row, y) =>
    [...row]
      .map((symbol, x) => {
        const shade = shades[symbol]
        return shade ? shade(surfaces[name][y][(((x - step) % turn) + turn) % turn]) : symbol
      })
      .join(''),
  )
}
