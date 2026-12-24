import { drawNebula, nebulaRate, rgba, seededRandom } from './nebula.ts'

const cell = 4
// Browser bars on phones are painted in the color of empty space, so clouds thin out into it.
const edge = matchMedia('(pointer: coarse)').matches ? 18 : 0

// Stable positions keep the stars in place while the clouds drift behind them.
export function mountSky(canvas: HTMLCanvasElement, playing: () => boolean) {
  const context = canvas.getContext('2d', { alpha: false })!
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const clouds = document.createElement('canvas')
  const cloudContext = clouds.getContext('2d')!
  let cloudPixels: ImageData
  let cloudInks: Uint32Array
  let cloudStep = -1
  let next = 0
  let last = 0
  let shownWidth = 0,
    shownHeight = 0,
    middle = 0
  const stars: {
    x: number
    y: number
    size: number
    phase: number
    rate: number
    tint: string
    rays: boolean
  }[] = []
  function drawClouds(seconds: number) {
    const step = Math.floor(seconds * nebulaRate)
    if (step !== cloudStep) {
      cloudStep = step
      const { width, height } = clouds
      const scale = Math.max(48, Math.min(105, width * 0.32))
      drawNebula(cloudInks, width, height, seconds, scale, width / 2, middle / cell, edge)
      const pixels = new Uint32Array(cloudPixels.data.buffer)
      for (let i = 0; i < pixels.length; i++) pixels[i] = rgba(cloudInks[i])
      cloudContext.putImageData(cloudPixels, 0, 0)
    }
    context.globalAlpha = 1
    context.imageSmoothingEnabled = false
    context.drawImage(clouds, 0, 0, clouds.width * cell, clouds.height * cell)
  }
  function draw(now: number) {
    if (!reduced.matches && !document.hidden) next = requestAnimationFrame(draw)
    // On phones the slide covers most of the viewport. Keep its own sky animated
    // without repainting the full-screen layer underneath it during playback.
    if (now !== 0 && (now - last < 40 || (playing() && innerWidth <= 600))) return
    last = now
    drawClouds(now / 1000)
    for (const { x, y, size, phase, rate, tint, rays } of stars) {
      const pulse = Math.sin(phase + rate * now)
      const shine = (0.5 + 0.5 * pulse) ** 3
      context.globalAlpha = 0.46 + 0.24 * pulse + 0.25 * shine
      context.fillStyle = tint
      context.beginPath()
      context.arc(x, y, size, 0, Math.PI * 2)
      context.fill()
      if (size < 0.95) continue
      const radius = size * (rays ? 11 : 5)
      const light = context.createRadialGradient(x, y, 0, x, y, radius)
      light.addColorStop(0, tint)
      light.addColorStop(0.16, tint + '60')
      light.addColorStop(0.45, tint + '17')
      light.addColorStop(1, tint + '00')
      context.fillStyle = light
      context.fillRect(x - radius, y - radius, 2 * radius, 2 * radius)
      if (!rays) continue
      const length = size * (3.5 + 3.4 * shine)
      context.fillStyle = tint
      context.beginPath()
      for (let k = 0; k < 8; k++) {
        const a = (k * Math.PI) / 4
        const distance = k % 2 ? size * 0.82 : length
        context.lineTo(x + Math.cos(a) * distance * 0.76, y + Math.sin(a) * distance)
      }
      context.closePath()
      context.fill()
      context.globalAlpha = 0.9
      context.fillStyle = '#fffbed'
      context.beginPath()
      context.arc(x, y, size * 0.82, 0, Math.PI * 2)
      context.fill()
    }
  }
  function reset() {
    cancelAnimationFrame(next)
    if (document.hidden) return
    const ratio = Math.min(devicePixelRatio, 2)
    // On iPhone the canvas also runs behind the address bar.
    const w = canvas.clientWidth,
      h = canvas.clientHeight
    if (w === shownWidth && h === shownHeight) return draw(0)
    shownWidth = w
    shownHeight = h
    middle = Math.min(h, innerHeight) * 0.47
    canvas.width = Math.round(w * ratio)
    canvas.height = Math.round(h * ratio)
    context.setTransform(ratio, 0, 0, ratio, 0, 0)
    clouds.width = Math.ceil(w / cell)
    clouds.height = Math.ceil(h / cell)
    cloudPixels = cloudContext.createImageData(clouds.width, clouds.height)
    cloudInks = new Uint32Array(clouds.width * clouds.height)
    cloudStep = -1
    const random = seededRandom(57229)
    const tints = ['#ffcba6', '#d3c9ff', '#b1caff', '#f6eafb', '#fff6da']
    stars.length = 0
    for (let i = 0; i < Math.max(160, (w * h) / 1550); i++) {
      const x = random() * w,
        y = 6 + random() * (h - 12)
      const clear = Math.abs(x - w / 2) < 180 && Math.abs(y - middle) < 220
      const rays = !clear && random() < 0.044
      const size = clear
        ? 0.27 + random() * 0.4
        : rays
          ? 1.1 + random() * 0.82
          : 0.3 + random() ** 3 * 1.02
      stars.push({
        x,
        y,
        size,
        rays,
        phase: random() * Math.PI * 2,
        rate: 0.00075 + random() * 0.00135,
        tint: tints[i % tints.length],
      })
    }
    draw(0)
  }
  window.addEventListener('resize', reset)
  document.addEventListener('visibilitychange', reset)
  reduced.addEventListener('change', reset)
  reset()
  return () => {
    cancelAnimationFrame(next)
    window.removeEventListener('resize', reset)
    document.removeEventListener('visibilitychange', reset)
    reduced.removeEventListener('change', reset)
  }
}
