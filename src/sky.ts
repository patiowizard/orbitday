// Stable positions keep the sky still while individual stars breathe.
export function seededRandom(seed: number) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
}

export function mountSky(canvas: HTMLCanvasElement) {
  const context = canvas.getContext('2d')!
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let next = 0
  let last = 0
  const stars: {
    x: number
    y: number
    size: number
    phase: number
    rate: number
    tint: string
    rays: boolean
  }[] = []
  function draw(now: number) {
    if (!reduced.matches && !document.hidden) next = requestAnimationFrame(draw)
    if (now - last < 40 && now !== 0) return
    last = now
    context.clearRect(0, 0, innerWidth, innerHeight)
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
    const w = innerWidth,
      h = innerHeight
    canvas.width = Math.round(w * ratio)
    canvas.height = Math.round(h * ratio)
    context.setTransform(ratio, 0, 0, ratio, 0, 0)
    const random = seededRandom(57229)
    const tints = ['#ffcba6', '#d3c9ff', '#b1caff', '#f6eafb', '#fff6da']
    stars.length = 0
    for (let i = 0; i < Math.max(160, (w * h) / 1550); i++) {
      const x = random() * w,
        y = random() * h
      const clear = Math.abs(x - w / 2) < 180 && Math.abs(y - h * 0.47) < 220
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
