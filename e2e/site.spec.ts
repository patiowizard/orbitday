import { test, expect, type Page } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { drawVideo } from '../src/render.ts'
import { compileCurve, type Knot } from '../src/curve.ts'
import { dayNumber } from '../src/astro.ts'

async function enter(page: Page) {
  await page.clock.setFixedTime(new Date('2025-07-02T14:00:00Z'))
  await page.goto('/')
  await page.getByLabel('When were you born?').fill('2004-01-01')
  await page.getByRole('button', { name: 'Show' }).click()
}

test('accepts a birthday, exports a local PNG and edits the date', async ({ page }) => {
  const requests: string[] = []
  page.on('request', (req) => requests.push(req.url() + ' ' + req.postData()))
  await enter(page)
  const slide = page.locator('.sheet canvas')
  await expect(slide).toHaveAttribute('aria-label', /Earth 21.5 orbits/)
  const save = page.getByText('Save PNG')
  const download = page.waitForEvent('download')
  await save.click()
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
  await page.getByText('Play', { exact: true }).click()
  await page.getByText('Pause', { exact: true }).click()
  await page.getByText('Create MP4').click()
  await expect(page.getByRole('alert')).toContainText('VIDEO_ENCODE')
  await expect(page.getByText('Retry')).toBeEnabled()
  await page.keyboard.press('ArrowLeft')
  await expect(page.getByText('Save PNG')).toBeEnabled()
})

test('encode and download a real MP4 with the same timeline as the preview', async ({
  page,
  request,
}) => {
  await enter(page)
  await page.getByText('Motion').click()
  await expect(page.getByText('Pause')).toBeVisible()
  await page.setViewportSize({ width: 1200, height: 840 })
  await page.getByLabel('Speed', { exact: true }).fill('1.25')
  await page.getByLabel('Speed', { exact: true }).press('Tab')
  const pending = page.waitForResponse('**/api/video')
  await page.getByText('Create MP4').click()
  await expect(page.getByText('Rendering...')).toBeVisible()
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
  const download = page.waitForEvent('download')
  await page.getByText('Save MP4').click()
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
    width: 1080,
    height: 1920,
    r_frame_rate: '60/1',
    nb_frames: '1200',
  })
  expect(Number(data.streams[0].duration)).toBe(20)
  for (const sec of [0, 10, 19.9]) {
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
  await expect(page.getByText('Replay', { exact: true })).toBeVisible({ timeout: 22000 })
  await page.getByText('Reset').click()
  await expect(page.getByText('Create MP4')).toBeVisible()
})

test('desktop speed control adds, drags, scrubs, replays and resets points', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await enter(page)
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
  await expect(seconds).toHaveValue('10')
  await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.5)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width * 0.55, box.y + box.height * 0.25, { steps: 5 })
  await page.mouse.up()
  await expect(seconds).toHaveValue('11')
  await expect(page.getByLabel('Speed', { exact: true })).toHaveValue('1.5')
  await page.getByLabel('Seek animation').fill('8')
  await expect(editor.locator('output')).toHaveText('8.0s')
  await editor.getByText('Replay from start').click()
  await expect(page.getByText('Pause')).toBeVisible()
  await page.getByText('Pause').click()
  await editor.getByText('Remove').click()
  await expect(point).toHaveCount(8)
  await point.nth(2).focus()
  await page.keyboard.press('ArrowRight')
  await expect(seconds).toHaveValue('5.2')
  await editor.getByText('Reset').click()
  await expect(seconds).toHaveValue('2.5')
})
