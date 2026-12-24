import { test, expect, type Page } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { drawVideo } from '../src/render.ts'
import { compileCurve, type Knot } from '../src/curve.ts'
import { dayNumber } from '../src/astro.ts'

async function enter(page: Page, path = '/') {
  await page.clock.setFixedTime(new Date('2025-07-02T14:00:00Z'))
  await page.goto(path)
  await page.getByLabel('When were you born?').fill('2004-01-01')
  await page.getByRole('button', { name: 'Show' }).click()
}

test('accepts a birthday, exports a local PNG and edits the date', async ({ page }) => {
  const requests: string[] = []
  page.on('request', (req) => requests.push(req.url() + ' ' + req.postData()))
  await enter(page)
  const slide = page.locator('.sheet canvas')
  await expect(slide).toHaveAttribute('aria-label', /Earth 21.5 orbits/)
  await expect(slide).toHaveAttribute('aria-label', /Real data from NASA/)
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Share image' }).click()
  const file = await download
  const image = readFileSync(await file.path())
  expect(file.suggestedFilename()).toBe('orbitday.png')
  expect([image.readUInt32BE(16), image.readUInt32BE(20)]).toEqual([1080, 1920])
  expect(requests.join()).not.toMatch(/2004|2025-07|\/api\//)
  await page.getByText('Edit date').click()
  const date = page.getByLabel('When were you born?')
  await expect(date).toHaveValue('2004-01-01')
  await date.fill('2025-07-03')
  await page.getByText('Show', { exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('earlier')
})

test('motion controls and server failure retain the stats and expose retry', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.route('**/api/video', (route) =>
    route.fulfill({ status: 500, json: { code: 'VIDEO_ENCODE' } }),
  )
  await enter(page)
  await page.keyboard.press('ArrowRight')
  await expect(page.getByRole('complementary')).toHaveCount(0)
  const slide = page.locator('.sheet canvas')
  const frame = () => slide.evaluate((c: HTMLCanvasElement) => c.toDataURL())
  const first = await frame()
  await page.getByRole('button', { name: 'Replay' }).click()
  await expect.poll(frame).not.toBe(first)
  await slide.click()
  const paused = await frame()
  await page.waitForTimeout(300)
  expect(await frame()).toBe(paused)
  await page.getByRole('button', { name: 'Share video' }).click()
  await expect(page.getByRole('alert')).toContainText('VIDEO_ENCODE')
  await expect(page.getByRole('button', { name: 'Share video' })).toBeEnabled()
  await page.keyboard.press('ArrowLeft')
  await expect(page.getByRole('button', { name: 'Share image' })).toBeEnabled()
})

test('prepares one MP4 on Motion and shares directly on the first enabled tap', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const shared: string[] = []
    Object.assign(window, { shared })
    Object.assign(navigator, {
      canShare: () => true,
      share: async ({ files }: { files: File[] }) => {
        if (!navigator.userActivation.isActive) throw new DOMException('', 'NotAllowedError')
        shared.push(files[0].name)
      },
    })
  })
  let renders = 0
  let release!: () => void
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route('**/api/video', async (route) => {
    renders++
    expect(route.request().postDataJSON().fullRange).toBe(true)
    await gate
    await route.fulfill({ contentType: 'video/mp4', body: 'video' })
  })
  await enter(page, '/?fullrange')
  await page.getByRole('button', { name: 'Share image' }).click()
  expect(renders).toBe(0)
  await page.getByText('Motion', { exact: true }).click()
  const share = page.getByRole('button', { name: 'Share video' })
  await expect.poll(() => renders).toBe(1)
  await expect(share).toBeDisabled()
  await page.getByText('Stats', { exact: true }).click()
  await expect(page.getByRole('button', { name: 'Share image' })).toBeEnabled()
  await page.getByText('Motion', { exact: true }).click()
  release()
  await expect(share).toBeEnabled()
  await share.click()
  expect(await page.evaluate(() => (window as unknown as { shared: string[] }).shared)).toEqual([
    'orbitday.png',
    'orbitday.mp4',
  ])
  await page.getByRole('button', { name: 'Replay' }).click()
  expect(renders).toBe(1)
})

test('encode and download a real MP4 with the same timeline as the preview', async ({
  page,
  request,
}) => {
  await enter(page, '/?curve')
  await page.getByText('Motion').click()
  await page.setViewportSize({ width: 1200, height: 840 })
  await page.getByLabel('Speed', { exact: true }).fill('1.25')
  await page.getByLabel('Speed', { exact: true }).press('Tab')
  const pending = page.waitForResponse('**/api/video')
  const download = page.waitForEvent('download', { timeout: 95_000 })
  await page.getByRole('button', { name: 'Share video' }).click()
  await expect(page.getByText('Making your video...')).toBeVisible()
  const busy = await request.post('/api/video', {
    data: { birth: '2004-01-01', end: '2025-07-02' },
  })
  expect(busy.status()).toBe(429)
  const response = await pending
  expect(response.status()).toBe(200)
  const points: Knot[] = response.request().postDataJSON().curve
  expect(points[1][1]).toBe(1.25)
  const timing = compileCurve(points)
  expect(response.headers()['cache-control']).toBe('no-store')
  const file = await download
  const path = await file.path()
  expect(file.suggestedFilename()).toBe('orbitday.mp4')
  const data = JSON.parse(
    execFileSync('ffprobe', ['-loglevel', 'error', '-show_streams', '-of', 'json', path], {
      encoding: 'utf8',
    }),
  )
  expect(data.streams).toHaveLength(1)
  expect(data.streams[0]).toMatchObject({
    codec_name: 'h264',
    color_range: 'tv',
    color_space: 'bt709',
    color_transfer: 'bt709',
    color_primaries: 'bt709',
    width: 1080,
    height: 1920,
    r_frame_rate: '60/1',
    nb_frames: '780',
  })
  expect(Number(data.streams[0].duration)).toBe(13)
  for (const sec of [0, 6.5, 12.2, 12.9]) {
    const decoded = execFileSync(
      'ffmpeg',
      [
        '-loglevel',
        'error',
        '-ss',
        String(sec),
        '-i',
        path,
        '-frames:v',
        '1',
        '-vf',
        'scale=540:960:flags=neighbor',
        '-f',
        'rawvideo',
        '-pix_fmt',
        'rgba',
        '-',
      ],
      { maxBuffer: 4 * 1024 * 1024 },
    )
    const expected = drawVideo(dayNumber('2004-01-01'), dayNumber('2025-07-02'), sec, timing)
    expect(decoded.length).toBe(expected.length)
    let error = 0
    for (let i = 0; i < expected.length; i++) error += Math.abs(decoded[i] - expected[i])
    expect(error / expected.length).toBeLessThan(3)
  }
  await expect(page.locator('aside output')).toHaveText('13.0s', { timeout: 22000 })
})

test('desktop speed control adds, drags, scrubs, replays and resets points', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await enter(page, '/?curve')
  await page.getByText('Motion').click()
  const editor = page.getByRole('complementary', { name: 'Speed curve' })
  await expect(editor).toBeHidden()
  await page.setViewportSize({ width: 1152, height: 800 })
  const graph = page.getByRole('group', { name: 'Edit speed over time' })
  const box = (await graph.boundingBox())!
  const point = editor.locator('g[data-index]')
  await page.mouse.click(box.x + box.width * 0.5, box.y + box.height * 0.5)
  await expect(point).toHaveCount(9)
  const seconds = page.getByLabel('Time (s)')
  await expect(seconds).toHaveValue('6.5')
  await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.5)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width * (7 / 13), Math.round(box.y + box.height * 0.25), {
    steps: 5,
  })
  await page.mouse.up()
  await expect(seconds).toHaveValue('7')
  await expect(page.getByLabel('Speed', { exact: true })).toHaveValue('1.5')
  await page.getByLabel('Seek animation').fill('8')
  await expect(editor.locator('output')).toHaveText('8.0s')
  await editor.getByText('Replay from start').click()
  await expect(editor.locator('output')).not.toHaveText('8.0s')
  await page.locator('.sheet canvas').click()
  await editor.getByText('Remove').click()
  await expect(point).toHaveCount(8)
  await point.nth(2).focus()
  await page.keyboard.press('ArrowRight')
  await expect(seconds).toHaveValue('3.415')
  await editor.getByText('Reset').click()
  await expect(seconds).toHaveValue('1.625')
})

test('Motion renders off-thread and leaves Stats intact after switching back', async ({ page }) => {
  await enter(page)
  const slide = page.locator('.sheet canvas')
  const pixels = () => slide.evaluate((canvas: HTMLCanvasElement) => canvas.toDataURL())
  const stats = await pixels()
  const worker = page.waitForEvent('worker')
  await page.getByText('Motion', { exact: true }).click()
  const playback = await worker
  const initial = await pixels()
  await expect.poll(pixels).not.toBe(initial)
  await page.getByText('Stats', { exact: true }).click()
  await expect.poll(() => page.workers().includes(playback)).toBe(false)
  expect(await pixels()).toBe(stats)
})
