// A still pixel landscape for the page margins. The two exported slides stay plain.
type Point = [number, number]
const skyline: Point[] = [
  [0, 36],
  [17, 46],
  [28, 41],
  [51, 55],
  [61, 53],
  [76, 63],
  [101, 41],
  [107, 42],
  [113, 35],
  [127, 46],
  [130, 45],
  [158, 66],
  [173, 60],
  [191, 67],
  [208, 53],
  [217, 56],
  [231, 42],
  [235, 45],
  [248, 33],
  [264, 50],
  [269, 49],
  [285, 60],
  [307, 50],
  [321, 53],
  [336, 39],
  [344, 40],
  [360, 24],
  [374, 34],
  [381, 29],
  [394, 40],
  [404, 36],
  [432, 53],
]
const pine = [
  '....x....',
  '....x....',
  '...xxx...',
  '....xx...',
  '...xxx...',
  '..xxxxx..',
  '...xxxx..',
  '..xxxxx..',
  '.xxxxxxx.',
  '...xxx...',
  '..xxxxx..',
  '.xxxxxxx.',
  'xxxxxxxxx',
  '...xxx...',
  '....x....',
]
export function paintSky(canvas: HTMLCanvasElement) {
  const scale = Math.max(2, Math.round(Math.min(innerHeight / 280, innerWidth / 170)))
  const w = (canvas.width = Math.ceil(innerWidth / scale))
  const h = (canvas.height = Math.ceil(innerHeight / scale))
  const ctx = canvas.getContext('2d')!
  let seed = 17857
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  function box(x: number, y: number, dx: number, dy: number, color: string) {
    ctx.fillStyle = color
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(dx), Math.round(dy))
  }
  const horizon = Math.round(h * 0.892)
  box(0, 0, w, h, '#0d0e23')
  // Small steps of dusk behind the ridges.
  for (const [i, ink] of [
    '#12132f',
    '#1b1b40',
    '#292454',
    '#403367',
    '#695083',
    '#a57297',
  ].entries()) {
    const level = horizon - Math.round((0.204 - i * 0.028) * h)
    box(0, level, w, horizon - level, ink)
    for (let j = 0; j < w / 4; j++)
      box(random() * w, level - random() * 2, 1 + random() * 14, 2, ink)
  }
  for (let i = 0; i < (w * h) / 310; i++) {
    const x = Math.floor(random() * w),
      y = Math.floor(random() * horizon)
    if (
      Math.abs(x - w / 2) < Math.min(80, w * 0.45) &&
      Math.abs(y - h * 0.465) < Math.min(72, h * 0.31)
    )
      continue
    const color = ['#454475', '#5d5994', '#807aaf', '#aaa2c3', '#ebc88a'][i % 5]
    box(x, y, 1, 1, color)
    if (i % 17 === 0) {
      box(x - 1, y, 3, 1, color)
      box(x, y - 1, 1, 3, color)
      box(x, y, 1, 1, '#ffebbc')
    }
  }
  const ridgeHeight = Math.min(1.15, h / 310)
  const mountain = (x: number) => {
    const u = (x / w) * 432
    const index = skyline.findIndex((p) => p[0] > u)
    const [x1, y1] = skyline[index - 1],
      [x2, y2] = skyline[index]
    return Math.round(horizon - (82 - y1 - ((y2 - y1) * (u - x1)) / (x2 - x1)) * ridgeHeight)
  }
  for (let x = 0; x < w; x++) {
    const y = mountain(x) + Math.floor(random() * 2)
    box(x, y, 1, horizon - y, '#343564')
    const light = mountain(Math.max(0, x - 3)) <= y
    if (light) box(x, y, 1, Math.floor((horizon - y) * (0.36 + 0.24 * random())), '#464375')
    if (y < horizon - 30 * ridgeHeight) {
      const snow = Math.floor((horizon - y - 29 * ridgeHeight) * (0.15 + random() * 0.4))
      box(x, y, 1, snow, light ? '#9c82af' : '#665d90')
      if (random() > 0.5) box(x, y + snow + 2, 1, 2, '#605889')
    }
  }
  // Lake and thin broken reflections.
  box(0, horizon, w, h - horizon, '#292959')
  for (let i = 0; i < w * 0.75; i++) {
    const y = random() * (h - horizon)
    const spread = 16 + y * 2
    const x = i % 3 ? random() * w : w / 2 + (random() - 0.5) * spread
    box(x, horizon + y, random() * 8 + 1, 1, i % 3 ? '#3d3d71' : y < 8 ? '#a582a7' : '#706098')
  }
  function tree(x: number, ground: number, size: number, color: string) {
    const treeHeight = Math.max(2, Math.round(size))
    const width = Math.max(1, Math.round(treeHeight * 0.46))
    for (let row = 0; row < treeHeight; row++) {
      const line = pine[Math.floor((row * pine.length) / treeHeight)]
      const half =
        treeHeight < 25
          ? Math.round(((4 - line.indexOf('x')) * width) / 9)
          : Math.round(
              width * (row / treeHeight) ** 0.85 * (0.22 + 0.34 * ((row % 8) / 8)) + random() * 0.9,
            )
      box(x - half, ground - treeHeight + row, 2 * half + 1, 1, color)
    }
  }
  for (const side of [-1, 1]) {
    const at = (i: number) => (side === 1 ? i : w - 1 - i)
    for (const [depth, ink] of ['#262653', '#191b40', '#10112b', '#090b1c'].entries()) {
      const reach = w * ([0.55, 0.44, 0.34, 0.28][depth] + (side === 1 ? -0.024 : 0.02))
      for (let i = 0; i < reach; i++) {
        const x = at(i),
          f = 1 - i / reach
        const ground =
          horizon +
          Math.round(
            (depth * depth * 4 - 2 - (12 + depth * 5) * f + Math.sin(i / 14 + side) * 2) *
              ridgeHeight,
          )
        const waterline = Math.min(h, Math.round(horizon + [0, 5, 16, 80][depth] * ridgeHeight))
        box(x, ground, 1, waterline - ground, ink)
        if (random() < 0.45 - depth * 0.1)
          tree(x, ground + 1, (2 + random() * (depth + 1) * 4) * (1 + f) * ridgeHeight, ink)
      }
    }
    for (const [position, size] of [
      [0.012, 100],
      [0.054, 76],
      [0.089, 53],
      [0.13, 43],
      [0.16, 27],
      [0.195, 19],
    ]) {
      tree(
        at(Math.round(position * w)),
        h - 4,
        (size + (random() - 0.5) * 19) * ridgeHeight,
        '#090b1c',
      )
    }
  }
}
