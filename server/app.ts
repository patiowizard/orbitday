import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { extname, resolve, sep } from 'node:path'
import { pipeline } from 'node:stream/promises'
import { fileURLToPath } from 'node:url'
import { encodeVideo, parseVideoDates } from './video.ts'

const DIST = fileURLToPath(new URL('../dist', import.meta.url))
const MAX_BODY_BYTES = 1024
const BODY_TIMEOUT_MS = 5_000
const VIDEO_TIMEOUT_MS = 90_000
const VIDEO_START_INTERVAL_MS = 1_000

const STATIC_TYPES: Record<string, string> = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.js': 'text/javascript; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ttf': 'font/ttf',
  '.woff2': 'font/woff2',
}

const VIDEO_STATUS = {
  VIDEO_BUSY: 429,
  VIDEO_TIMEOUT: 504,
  VIDEO_ENCODE: 500,
  VIDEO_INVALID: 400,
}

function sendJson(response: ServerResponse, status: number, value: object, head = false) {
  const body = JSON.stringify(value)
  response.writeHead(status, {
    'Cache-Control': 'no-store',
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
  })
  response.end(head ? undefined : body)
}

function sendVideoError(response: ServerResponse, code: keyof typeof VIDEO_STATUS) {
  if (code === 'VIDEO_BUSY') response.setHeader('Retry-After', '1')
  sendJson(response, VIDEO_STATUS[code], { code })
}

function readBody(request: IncomingMessage, signal: AbortSignal): Promise<string | null> {
  if (signal.aborted || Number(request.headers['content-length']) > MAX_BODY_BYTES) {
    return Promise.resolve(null)
  }

  return new Promise((resolveBody) => {
    const chunks: Buffer[] = []
    let bytes = 0

    const cleanup = () => {
      signal.removeEventListener('abort', invalid)
      request.removeListener('data', data)
      request.removeListener('end', end)
      request.removeListener('error', invalid)
    }
    const invalid = () => {
      cleanup()
      resolveBody(null)
    }
    const data = (chunk: Buffer) => {
      bytes += chunk.length
      if (bytes > MAX_BODY_BYTES) invalid()
      else chunks.push(chunk)
    }
    const end = () => {
      cleanup()
      resolveBody(Buffer.concat(chunks).toString('utf8'))
    }

    signal.addEventListener('abort', invalid, { once: true })
    request.on('data', data)
    request.once('end', end)
    request.once('error', invalid)
  })
}

async function serveStatic(request: IncomingMessage, response: ServerResponse, pathname: string) {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.writeHead(405, { Allow: 'GET, HEAD' }).end()
    return
  }

  const path = resolve(DIST, pathname === '/' ? 'index.html' : `.${pathname}`)
  if (!path.startsWith(DIST + sep)) {
    response.writeHead(404).end()
    return
  }

  try {
    const file = await stat(path)
    if (!file.isFile()) {
      response.writeHead(404).end()
      return
    }

    response.writeHead(200, {
      'Cache-Control': 'no-cache',
      'Content-Type': STATIC_TYPES[extname(path)] ?? 'application/octet-stream',
      'Content-Length': file.size,
      'X-Content-Type-Options': 'nosniff',
    })
    if (request.method === 'HEAD') response.end()
    else await pipeline(createReadStream(path), response)
  } catch {
    if (!response.headersSent && !response.destroyed) response.writeHead(404).end()
    else if (!response.destroyed) response.destroy()
  }
}

export function createApp() {
  let rendering = false
  let nextVideoStartAt = 0
  const server = createServer(
    {
      headersTimeout: 10_000,
      requestTimeout: 15_000,
      connectionsCheckingInterval: 1_000,
      maxHeaderSize: 8_192,
    },
    (request, response) => {
      void handleRequest(request, response).catch(() => {
        if (!response.headersSent && !response.destroyed) response.writeHead(500).end()
        else if (!response.destroyed) response.destroy()
      })
    },
  )

  async function serveVideo(request: IncomingMessage, response: ServerResponse) {
    if (request.method !== 'POST') {
      response.setHeader('Allow', 'POST')
      sendJson(response, 405, { code: 'VIDEO_INVALID' }, request.method === 'HEAD')
      return
    }

    const client = new AbortController()
    response.once('close', () => client.abort())
    const contentType = request.headers['content-type']?.split(';', 1)[0]?.trim().toLowerCase()
    const body =
      contentType === 'application/json'
        ? await readBody(
            request,
            AbortSignal.any([client.signal, AbortSignal.timeout(BODY_TIMEOUT_MS)]),
          )
        : null
    if (client.signal.aborted) return

    const dates = body === null ? null : parseVideoDates(body)
    if (dates === null) {
      if (!request.complete) response.setHeader('Connection', 'close')
      sendVideoError(response, 'VIDEO_INVALID')
      return
    }

    if (rendering || Date.now() < nextVideoStartAt) {
      sendVideoError(response, 'VIDEO_BUSY')
      return
    }
    rendering = true
    nextVideoStartAt = Date.now() + VIDEO_START_INTERVAL_MS
    const timeout = AbortSignal.timeout(VIDEO_TIMEOUT_MS)

    try {
      const mp4 = await encodeVideo(dates, AbortSignal.any([client.signal, timeout]))
      if (client.signal.aborted) return
      if (timeout.aborted) {
        sendVideoError(response, 'VIDEO_TIMEOUT')
        return
      }

      response.writeHead(200, {
        'Cache-Control': 'no-store',
        'Content-Type': 'video/mp4',
        'Content-Disposition': 'attachment; filename="orbitday.mp4"',
        'Content-Length': mp4.byteLength,
        'X-Content-Type-Options': 'nosniff',
      })
      response.end(mp4)
    } catch {
      if (!client.signal.aborted) {
        if (response.headersSent) response.destroy()
        else sendVideoError(response, timeout.aborted ? 'VIDEO_TIMEOUT' : 'VIDEO_ENCODE')
      }
    } finally {
      rendering = false
    }
  }

  async function handleRequest(request: IncomingMessage, response: ServerResponse) {
    let pathname: string
    try {
      pathname = decodeURIComponent(request.url?.split('?', 1)[0] ?? '')
      if (!pathname.startsWith('/') || pathname.includes('\0')) throw new Error('Invalid path')
    } catch {
      response.writeHead(400).end()
      return
    }

    if (pathname === '/api/video') {
      await serveVideo(request, response)
      return
    }

    if (pathname === '/health') {
      if (request.method === 'GET' || request.method === 'HEAD') {
        sendJson(response, 200, { ok: true }, request.method === 'HEAD')
      } else {
        response.writeHead(405, { Allow: 'GET, HEAD' }).end()
      }
      return
    }

    await serveStatic(request, response, pathname)
  }

  return server
}
