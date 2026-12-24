<script lang="ts">
  import { onMount, tick } from 'svelte'
  import { dayNumber, names, today } from './astro.ts'
  import {
    drawStill,
    drawVideo,
    exportPng,
    heading,
    height,
    orbitText,
    paint,
    width,
  } from './render.ts'
  import { corner, cornerSize } from './corner.ts'
  import { icons } from './icons.ts'
  import { turnSteps, stepRate } from './spin.ts'
  import { mountSky } from './sky.ts'
  import CurveEditor from './CurveEditor.svelte'
  import { compileCurve, defaultCurve, duration, type Knot } from './curve.ts'

  const errors = {
    VIDEO_BUSY: 'Another video is rendering. Try again shortly.',
    VIDEO_TIMEOUT: 'The video took too long. Try again.',
    VIDEO_ENCODE: 'Couldn’t create the MP4. Try again.',
    VIDEO_INVALID: 'Check your birth date.',
    VIDEO_NETWORK: 'Couldn’t reach the server. Check your connection.',
    PNG_FAILED: 'Couldn’t create the image. Try again.',
    SHARE_FAILED: 'Couldn’t share. Try again.',
  }
  let sky: HTMLCanvasElement
  let canvas = $state<HTMLCanvasElement>()!
  let dateInput = $state<HTMLInputElement>()!
  let result = $state<HTMLElement>()!
  let birthday = $state('')
  let end = $state(today())
  let slide = $state<'form' | 'still' | 'video'>('form')
  let validation = $state('')
  let startDay = $derived(dayNumber(birthday))
  let endDay = $derived(dayNumber(end))
  let still = $state.raw<File>()
  let stillReady: Promise<void> | undefined
  let movie = $state.raw<File>()
  // Safari must receive the file within the gesture that opens its share sheet.
  const nativeVideo =
    typeof navigator.share === 'function' &&
    navigator.canShare?.({
      files: [new File(['x'], 'orbitday.mp4', { type: 'video/mp4' })],
    })
  let prepareTimer: ReturnType<typeof setTimeout> | undefined
  let spins = $state(0)
  // The speed curve editor stays out of the public site. Open it with ?curve.
  const options = new URLSearchParams(location.search)
  const editor = options.has('curve')
  const fullRange = options.has('fullrange')
  let failure = $state<keyof typeof errors>()
  let rendering = $state(false)
  let preparing = $derived(slide === 'video' && (rendering || (nativeVideo && !movie && !failure)))
  let playing = $state(false)
  let finished = $state(false)
  let points = $state.raw<Knot[]>(defaultCurve)
  let timing = $derived(compileCurve(points))
  let time = $state(0)
  let startTime = 0
  let frame = 0
  let request: AbortController | undefined
  let touch: Touch | undefined

  onMount(() => {
    const cleanup = mountSky(sky, () => playing)
    return () => {
      clearTimeout(prepareTimer)
      cleanup()
      pause()
      request?.abort()
    }
  })

  // One frame in flight. Slow devices skip directly to the current time.
  let worker: Worker | undefined
  let spare: Uint8ClampedArray<ArrayBuffer> | undefined
  let pending = false
  let busy = false
  let unavailable = false

  function stopWorker() {
    worker?.terminate()
    worker = undefined
    pending = false
    busy = false
  }

  function preview() {
    if (unavailable || editor) return draw()
    if (busy) {
      pending = true
      return
    }
    try {
      const first = !worker
      if (!worker) {
        worker = new Worker(new URL('./playback.worker.ts', import.meta.url), { type: 'module' })
        worker.onmessage = ({ data }) => {
          busy = false
          paint(canvas, data)
          spare = data
          if (pending) {
            pending = false
            preview()
          }
        }
        worker.onerror = () => {
          unavailable = true
          stopWorker()
        }
      }
      busy = true
      // putImageData copies synchronously, so return the same storage for the next frame.
      worker.postMessage(
        {
          start: startDay,
          end: endDay,
          seconds: time,
          points: first ? points : undefined,
          target: spare,
        },
        spare ? [spare.buffer] : [],
      )
      spare = undefined
    } catch {
      unavailable = true
      stopWorker()
      draw()
    }
  }

  function pause() {
    stopWorker()
    cancelAnimationFrame(frame)
    playing = false
  }

  function draw() {
    paint(canvas, drawVideo(startDay, endDay, time, timing))
  }

  function invalidateMovie() {
    clearTimeout(prepareTimer)
    request?.abort()
    request = undefined
    rendering = false
    movie = undefined
    failure = undefined
  }

  function changeCurve(next: Knot[]) {
    points = next
    invalidateMovie()
    draw()
    // Wait for a drag to finish before sending the revised curve.
    if (nativeVideo)
      prepareTimer = setTimeout(() => {
        if (slide === 'video') void makeMovie()
      }, 1200)
  }

  function seek(seconds: number) {
    pause()
    time = seconds
    finished = seconds === duration
    draw()
  }

  async function replay() {
    spins++
    if (slide !== 'video') {
      await show('video')
      if (!playing) play()
      return
    }
    seek(0)
    play()
  }

  function play() {
    if (finished) time = 0
    finished = false
    playing = true
    startTime = performance.now() - time * 1000
    const advance = (now: number) => {
      time = Math.max(0, Math.min(duration, (now - startTime) / 1000))
      if (time < duration) {
        preview()
        frame = requestAnimationFrame(advance)
      } else {
        stopWorker()
        draw()
        playing = false
        finished = true
      }
    }
    frame = requestAnimationFrame(advance)
  }

  function toggle() {
    if (slide !== 'video') return
    if (playing) pause()
    else play()
  }

  async function show(next: 'still' | 'video') {
    if (next === slide && failure !== 'PNG_FAILED') return
    pause()
    failure = undefined
    slide = next
    await tick()
    if (next === 'still') {
      stillReady = makeStill()
      await stillReady
    } else {
      time = 0
      finished = false
      draw()
      if (nativeVideo && !movie) void makeMovie()
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) play()
    }
  }

  async function makeStill() {
    const pixels = drawStill(startDay, endDay)
    paint(canvas, pixels)
    const date = birthday
    if (still) return
    try {
      const blob = await exportPng(pixels)
      if (date === birthday) still = new File([blob], 'orbitday.png', { type: blob.type })
    } catch {
      failure = 'PNG_FAILED'
    }
  }

  async function submit(event: SubmitEvent) {
    event.preventDefault()
    end = today()
    if (!Number.isFinite(startDay) || startDay > endDay) {
      validation =
        startDay > endDay
          ? 'Choose today or an earlier date.'
          : 'Enter a valid date from 1800 onwards.'
      dateInput.focus()
      return
    }
    validation = ''
    const ready = show('still')
    await tick()
    result.focus()
    await ready
  }

  async function edit() {
    pause()
    invalidateMovie()
    slide = 'form'
    still = undefined
    await tick()
    dateInput.focus()
  }

  async function makeMovie() {
    if (rendering || movie) return
    failure = undefined
    rendering = true
    const controller = new AbortController()
    request = controller
    const timeout = setTimeout(() => controller.abort('timeout'), 95_000)
    try {
      const response = await fetch('/api/video', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ birth: birthday, end, curve: points, fullRange }),
        signal: controller.signal,
      })
      if (!response.ok) {
        const code = (await response.json().catch(() => null))?.code
        if (!controller.signal.aborted)
          failure = Object.hasOwn(errors, code) ? code : 'VIDEO_ENCODE'
        return
      }
      const data = await response.blob()
      if (controller.signal.aborted) return
      if (!data.size || data.type !== 'video/mp4') {
        failure = 'VIDEO_ENCODE'
        return
      }
      movie = new File([data], 'orbitday.mp4', { type: data.type })
    } catch {
      if (request === controller)
        failure = controller.signal.reason === 'timeout' ? 'VIDEO_TIMEOUT' : 'VIDEO_NETWORK'
    } finally {
      clearTimeout(timeout)
      if (request === controller) rendering = false
    }
  }

  function save(file: File) {
    const url = URL.createObjectURL(file)
    const link = document.createElement('a')
    link.download = file.name
    link.href = url
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 60_000)
  }

  // Open the share sheet, or download where files can't be shared.
  async function send() {
    const from = slide
    if (from === 'still' && !still) {
      if (failure === 'PNG_FAILED') return show('still')
      // A quick tap can arrive before the image is ready.
      await stillReady
    }
    if (from === 'video' && !movie) {
      // Only a failed native preparation needs a retry. Download-only browsers
      // continue to encode on demand and save when the request completes.
      if (nativeVideo) return makeMovie()
      await makeMovie()
    }
    const file = from === 'still' ? still : movie
    if (!file || slide !== from) return
    failure = undefined
    if (typeof navigator.share !== 'function' || !navigator.canShare?.({ files: [file] }))
      return save(file)
    try {
      await navigator.share({ files: [file] })
    } catch (error) {
      const reason = error instanceof DOMException ? error.name : ''
      if (reason === 'NotAllowedError') save(file)
      else if (reason !== 'AbortError') failure = 'SHARE_FAILED'
    }
  }

  function swipe(event: TouchEvent) {
    const end = event.changedTouches[0]
    if (
      touch &&
      Math.abs(touch.clientY - end.clientY) < 55 &&
      Math.abs(touch.clientX - end.clientX) > 45
    )
      void show(end.clientX < touch.clientX ? 'video' : 'still')
    touch = undefined
  }
</script>

<svelte:window
  onkeydown={(e) => {
    if (
      slide === 'form' ||
      e.defaultPrevented ||
      (e.target instanceof Element && e.target.closest('aside'))
    )
      return
    if (e.key === 'Escape') void edit()
    if (e.key === 'ArrowLeft') void show('still')
    if (e.key === 'ArrowRight') void show('video')
    if (e.key === ' ' && !(e.target instanceof Element && e.target.closest('button'))) {
      e.preventDefault()
      toggle()
    }
  }}
/>
<svelte:document
  onvisibilitychange={() => {
    if (document.hidden && playing) pause()
  }}
/>

{#snippet arrow(back = false)}
  <svg aria-hidden="true" width="20" height="16" viewBox="0 0 10 8" class={{ back }}>
    <path fill="currentColor" d="M6 0h1v1h1v1h1v1h1v2H9v1H8v1H7v1H6V6h1V5H0V3h7V2H6z" />
  </svg>
{/snippet}

<canvas class="sky" aria-hidden="true" bind:this={sky}></canvas>
<div class="corners" aria-hidden="true">
  {#each [0, 1, 2, 3] as _}
    <svg viewBox="0 0 {cornerSize} {cornerSize}">
      {#each corner as [x, y, ink]}
        <rect {x} {y} width="1" height="1" fill={'#' + ink.toString(16)} />
      {/each}
    </svg>
  {/each}
</div>
<main class={{ results: slide !== 'form', editing: editor && slide === 'video' }}>
  {#if slide === 'form'}
    <div class="intro">
      <div class="emblem" aria-hidden="true">
        <span></span><span></span>
        <div
          class="saturn"
          style:--steps={turnSteps('Saturn')}
          style:--period={turnSteps('Saturn') / stepRate + 's'}
        ></div>
        <span></span><span></span>
      </div>
      <h1>Orbitday</h1>
      <div class="divider" aria-hidden="true"><i></i></div>
      <form onsubmit={submit} novalidate>
        <label for="birthday">When were you born?</label>
        <div class="date">
          <input
            bind:this={dateInput}
            id="birthday"
            type="date"
            autocomplete="bday"
            min="1800-01-01"
            max={end}
            required
            bind:value={birthday}
            aria-invalid={!!validation}
            aria-describedby={validation ? 'validation' : undefined}
            oninput={() => (validation = '')}
          />
          <svg class="calendar" aria-hidden="true" viewBox="0 0 16 16">
            <path
              fill="currentColor"
              fill-rule="evenodd"
              d="M3 1h2v2h6V1h2v2h2v1h1v10h-1v1H1v-1H0V4h1V3h2zM2 7v6h12V7zM4 9h2v2H4zm3 0h2v2H7zm3 0h2v2h-2z"
            />
          </svg>
        </div>
        {#if validation}<p id="validation" role="alert">{validation}</p>{/if}
        <button class="gold submit" type="submit">Show {@render arrow()}</button>
      </form>
    </div>
    <a class="credit" href="https://www.dafont.com/alagard.font" target="_blank" rel="noreferrer">
      Alagard by Hewett Tsoi
    </a>
  {:else}
    <section class="viewer" tabindex="-1" bind:this={result} aria-label="Your orbits">
      <button class="edit" onclick={edit}>{@render arrow(true)} Edit date</button>
      <!-- Tap the animation to pause it. The space bar does the same. -->
      <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
      <div
        class="sheet"
        ontouchstart={(e) => (touch = e.touches[0])}
        ontouchend={swipe}
        onclick={toggle}
        role="group"
        aria-label="Slide"
      >
        <canvas
          {width}
          {height}
          bind:this={canvas}
          aria-label={slide === 'still'
            ? heading +
              ' ' +
              names.map((n, i) => n + ' ' + orbitText(i, endDay - startDay)).join(', ') +
              '. Real data from NASA'
            : 'The eight planets orbiting the Sun from birth to today. Real data from NASA.'}
        ></canvas>
      </div>
      <div class="controls">
        <button class="square" aria-label="Replay" title="Replay" onclick={replay}>
          {#key spins}
            <svg class={{ icon: true, spin: spins > 0 }} aria-hidden="true" viewBox="0 0 16 16">
              <path fill="currentColor" d={icons.replay} />
            </svg>
          {/key}
        </button>
        <div class="tabs">
          <button aria-pressed={slide === 'still'} onclick={() => show('still')}>Stats</button>
          <button aria-pressed={slide === 'video'} onclick={() => show('video')}>Motion</button>
        </div>
        <button
          class={{ square: true, gold: true, ready: slide === 'video' && nativeVideo && !!movie }}
          aria-label={slide === 'still' ? 'Share image' : 'Share video'}
          title="Share"
          aria-busy={preparing}
          disabled={preparing}
          onclick={send}
        >
          <svg class="icon" aria-hidden="true" viewBox="0 0 16 16">
            {#if preparing}
              {#each [[7, 0], [12, 2], [14, 7], [12, 12], [7, 14], [2, 12], [0, 7], [2, 2]] as [x, y], i}
                <rect
                  class="dot"
                  {x}
                  {y}
                  width="2"
                  height="2"
                  fill="currentColor"
                  style:animation-delay="{i / 8 - 1}s"
                />
              {/each}
            {:else}
              <path fill="currentColor" d={icons.share} />
            {/if}
          </svg>
        </button>
      </div>
      <div class="notice" aria-live="polite">
        {#if failure && (slide === 'video' || !failure.startsWith('VIDEO_'))}
          <p role="alert">{errors[failure]} <small>{failure}</small></p>
        {:else if preparing}
          <p>Making your video...</p>
        {/if}
      </div>
    </section>
    {#if editor && slide === 'video'}
      <CurveEditor {points} {time} change={changeCurve} {replay} {seek} />
    {/if}
  {/if}
</main>
