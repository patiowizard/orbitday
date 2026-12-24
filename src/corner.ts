// Hand-placed pixels for the top-left corner: a gold line that sweeps around a
// small star. Only the half above the diagonal is drawn here. The other half mirrors it.
// h, g and s are light, middle and dark gold. r is the ruby in the star.
const inks: Record<string, number> = {
  h: 0xffe9ad,
  g: 0xf2b75f,
  s: 0xa9643f,
  r: 0xc92f4e,
}
const half = [
  '..............g...............',
  '.....h.......hhggggggggsss.s.s',
  '.....h.......hgs..............',
  '.....g.......hg...............',
  '....hgs......hg...............',
  '.....rggs...hhg...............',
  '......s.....hg................',
  '...........hhg................',
  '...........hg.................',
  '..........hg..................',
  '..........g...................',
]
export const cornerSize = half[0].length

/** Every pixel of the top-left corner as [x, y, color]. */
export const corner = half.flatMap((row, y) =>
  [...row].flatMap((symbol, x): [number, number, number][] => {
    if (symbol === '.') return []
    const ink = inks[symbol]
    return x === y
      ? [[x, y, ink]]
      : [
          [x, y, ink],
          [y, x, ink],
        ]
  }),
)
