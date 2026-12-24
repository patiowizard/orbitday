import { drawVideo } from './render.ts'
import { compileCurve, type Knot } from './curve.ts'

let timing: ReturnType<typeof compileCurve> | undefined
self.onmessage = ({
  data,
}: MessageEvent<{
  start: number
  end: number
  seconds: number
  points?: Knot[]
  target?: Uint8ClampedArray<ArrayBuffer>
}>) => {
  if (data.points) timing = compileCurve(data.points)
  const pixels = drawVideo(data.start, data.end, data.seconds, timing, data.target)
  self.postMessage(pixels, { transfer: [pixels.buffer] })
}
