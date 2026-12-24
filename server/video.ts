import { spawn } from 'node:child_process'
import { mkdtemp, readFile, rm, stat } from 'node:fs/promises'
import { join } from 'node:path'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { dayNumber } from '../src/astro.ts'
import { duration, hold, compileCurve, defaultCurve, validCurve, type Knot } from '../src/curve.ts'
import { drawVideo, width, height } from '../src/render.ts'

const DAY_MS = 86_400_000
const FPS = 60
const FRAME_COUNT = FPS * (duration + hold)
const RAW_FRAME_BYTES = width * height * 4
const MAX_VIDEO_BYTES = 32 * 1024 * 1024

export interface VideoDates {
  birthDay: number
  endDay: number
  curve?: Knot[]
  srgb?: boolean
}

export function parseVideoDates(body: string, now = Date.now()): VideoDates | null {
  let payload: unknown
  try {
    payload = JSON.parse(body)
  } catch {
    return null
  }

  if (
    typeof payload !== 'object' ||
    payload === null ||
    Object.keys(payload).some((key) => !['birth', 'end', 'curve', 'srgb'].includes(key)) ||
    ('srgb' in payload && typeof payload.srgb !== 'boolean') ||
    ('curve' in payload && !validCurve(payload.curve)) ||
    !('birth' in payload) ||
    !('end' in payload) ||
    typeof payload.birth !== 'string' ||
    typeof payload.end !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}$/.test(payload.birth) ||
    !/^\d{4}-\d{2}-\d{2}$/.test(payload.end)
  ) {
    return null
  }

  const birthDay = dayNumber(payload.birth)
  const endDay = dayNumber(payload.end)
  // A visitor's local calendar can be one day ahead of UTC.
  const latestEndDay = Math.floor(now / DAY_MS) + 1.5
  if (
    !Number.isFinite(birthDay) ||
    !Number.isFinite(endDay) ||
    birthDay > endDay ||
    endDay > latestEndDay
  ) {
    return null
  }

  return {
    birthDay,
    endDay,
    ...('srgb' in payload && payload.srgb === true ? { srgb: true } : {}),
    ...('curve' in payload ? { curve: payload.curve as Knot[] } : {}),
  }
}

function* videoFrames({ birthDay, endDay, curve }: VideoDates, signal: AbortSignal) {
  const timing = compileCurve(curve ?? defaultCurve)
  for (let index = 0; index < FRAME_COUNT; index++) {
    signal.throwIfAborted()
    const pixels = drawVideo(
      birthDay,
      endDay,
      index === FRAME_COUNT - 1 ? duration + hold : index / FPS,
      timing,
    )
    if (pixels.byteLength !== RAW_FRAME_BYTES) throw new Error('Invalid video frame size')
    yield Buffer.from(pixels.buffer, pixels.byteOffset, pixels.byteLength)
  }
}

export async function encodeVideo(dates: VideoDates, signal: AbortSignal): Promise<Buffer> {
  signal.throwIfAborted()
  const directory = await mkdtemp('/dev/shm/orbitday-')
  try {
    signal.throwIfAborted()
    const output = join(directory, 'orbitday.mp4')
    // The art is drawn in sRGB. The usual Rec. 709 label plays correctly almost everywhere, but
    // an app that converts between the two lifts the dark tones. This changes only the label.
    const transfer = dates.srgb ? 'iec61966-2-1' : 'bt709'
    const encoder = spawn(
      'ffmpeg',
      [
        '-hide_banner',
        '-loglevel',
        'error',
        '-nostdin',
        '-f',
        'rawvideo',
        '-pixel_format',
        'rgba',
        '-video_size',
        `${width}x${height}`,
        '-framerate',
        String(FPS),
        '-i',
        'pipe:0',
        '-an',
        '-filter_threads',
        '1',
        '-vf',
        `scale=1080:1920:flags=neighbor:in_range=pc:out_range=tv:out_color_matrix=bt709,setsar=1,` +
          `setparams=range=tv:color_primaries=bt709:color_trc=${transfer}:colorspace=bt709`,
        '-c:v',
        'libx264',
        '-profile:v',
        'high',
        '-level:v',
        '4.2',
        '-threads',
        '2',
        '-preset',
        'veryfast',
        '-crf',
        '17',
        '-maxrate',
        '12M',
        '-bufsize',
        '12M',
        '-pix_fmt',
        'yuv420p',
        '-color_range',
        'tv',
        '-colorspace',
        'bt709',
        '-color_primaries',
        'bt709',
        '-color_trc',
        transfer,
        '-map_metadata',
        '-1',
        '-movflags',
        '+faststart',
        output,
      ],
      { stdio: ['pipe', 'ignore', 'ignore'] },
    )

    // A failed spawn also emits close. Wait for that event in every path
    // so the child can no longer write to the temporary directory.
    const closed = new Promise<number | null>((resolve) => encoder.once('close', resolve))
    encoder.once('error', () => undefined)
    const stop = () => encoder.kill('SIGKILL')
    signal.addEventListener('abort', stop, { once: true })

    try {
      await pipeline(Readable.from(videoFrames(dates, signal)), encoder.stdin, { signal })
      if ((await closed) !== 0) throw new Error('Video encoder exited unsuccessfully')
    } finally {
      signal.removeEventListener('abort', stop)
      if (encoder.exitCode === null && encoder.signalCode === null) stop()
      await closed
    }

    signal.throwIfAborted()
    const { size } = await stat(output)
    if (size === 0 || size > MAX_VIDEO_BYTES) throw new Error('Invalid video output size')
    return await readFile(output, { signal })
  } finally {
    await rm(directory, { recursive: true, force: true })
  }
}
