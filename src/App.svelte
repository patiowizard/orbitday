<script lang="ts">
  import { onMount, tick } from 'svelte'
  import { dayNumber, names, today } from './astro.ts'
  import { drawStill, drawVideo, exportPng, height, orbitText, paint, width } from './render.ts'
  import { flourish } from './scroll.ts'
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
    SHARE_FAILED: 'Couldn’t share. Try saving the file.',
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
  let movie = $state.raw<File>()
  let file = $derived(slide === 'still' ? still : movie)
  let shareable = $derived(!!file && navigator.canShare?.({ files: [file] }))
  let failure = $state<keyof typeof errors>()
  let rendering = $state(false)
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
    const cleanup = mountSky(sky)
    return () => {
      cleanup()
      pause()
      request?.abort()
    }
  })

  function pause() {
    cancelAnimationFrame(frame)
    playing = false
  }

  function draw() {
    paint(canvas, drawVideo(startDay, endDay, time, timing))
  }

  function invalidateMovie() {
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
  }

  function seek(seconds: number) {
    pause()
    time = seconds
    finished = seconds === duration
    draw()
  }

  function replay() {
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
      draw()
      if (time < duration) frame = requestAnimationFrame(advance)
      else {
        playing = false
        finished = true
      }
    }
    frame = requestAnimationFrame(advance)
  }

  async function show(next: 'still' | 'video') {
    if (next === slide && failure !== 'PNG_FAILED') return
    pause()
    failure = undefined
    slide = next
    await tick()
    if (next === 'still') {
      const pixels = drawStill(startDay, endDay)
      paint(canvas, pixels)
      const date = birthday
      if (!still) {
        try {
          const blob = await exportPng(pixels)
          if (date === birthday) still = new File([blob], 'orbitday.png', { type: blob.type })
        } catch {
          failure = 'PNG_FAILED'
        }
      }
    } else {
      time = 0
      finished = false
      draw()
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) play()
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
    if (rendering) return
    failure = undefined
    rendering = true
    const controller = new AbortController()
    request = controller
    const timeout = setTimeout(() => controller.abort('timeout'), 95_000)
    try {
      const response = await fetch('/api/video', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ birth: birthday, end, curve: points }),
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

  function save() {
    if (!file) return
    const url = URL.createObjectURL(file)
    const link = document.createElement('a')
    link.download = file.name
    link.href = url
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 60_000)
  }

  async function share() {
    if (!file) return
    failure = undefined
    try {
      await navigator.share({ files: [file] })
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError')) failure = 'SHARE_FAILED'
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
    <svg
      viewBox="0 0 80 80"
      fill="none"
      stroke="currentColor"
      stroke-width="1.45"
      stroke-linecap="round"
    >
      <path d={flourish} />
      <path d={flourish} transform="matrix(0 1 1 0 0 0)" />
    </svg>
  {/each}
</div>
<main class={{ results: slide !== 'form', editing: slide === 'video' }}>
  {#if slide === 'form'}
    <div class="intro">
      <div class="emblem" aria-hidden="true">
        <span></span><span></span>
        <img src="/sprites/Saturn.png" width="130" height="70" alt="" />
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
      <div class="toolbar">
        <button class="edit" onclick={edit}>{@render arrow(true)} Edit date</button>
        <div class="tabs">
          <button aria-pressed={slide === 'still'} onclick={() => show('still')}>Stats</button>
          <button aria-pressed={slide === 'video'} onclick={() => show('video')}>Motion</button>
        </div>
      </div>
      <div
        class="sheet"
        ontouchstart={(e) => (touch = e.touches[0])}
        ontouchend={swipe}
        role="group"
        aria-label="Slide"
      >
        <canvas
          {width}
          {height}
          bind:this={canvas}
          aria-label={slide === 'still'
            ? 'Since I was born. ' +
              names.map((n, i) => n + ' ' + orbitText(i, endDay - startDay)).join(', ')
            : 'The eight planets orbiting the Sun from birth to today.'}
        ></canvas>
      </div>
      <div class="actions">
        {#if slide === 'video'}
          <button class="play" onclick={() => (playing ? pause() : play())}>
            {playing ? 'Pause' : finished ? 'Replay' : 'Play'}
          </button>
        {/if}
        {#if slide === 'video' && !movie}
          <button class="gold" disabled={rendering} onclick={makeMovie}>
            {rendering ? 'Rendering...' : failure ? 'Retry' : 'Create MP4'}
          </button>
        {:else if slide === 'still' && failure === 'PNG_FAILED'}
          <button class="gold" onclick={() => show('still')}>Retry</button>
        {:else}
          <button class="gold" disabled={!file} onclick={save}>
            Save {slide === 'still' ? 'PNG' : 'MP4'}
          </button>
          {#if shareable}<button onclick={share}>Share</button>{/if}
        {/if}
      </div>
      <div class="notice" aria-live="polite">
        {#if failure && (slide === 'video' || !failure.startsWith('VIDEO_'))}
          <p role="alert">{errors[failure]} <small>{failure}</small></p>
        {:else if slide === 'video' && !movie}
          <p>Video export sends the dates to our server. We don’t save them.</p>
        {/if}
      </div>
    </section>
    {#if slide === 'video'}
      <CurveEditor {points} {time} change={changeCurve} {replay} {seek} />
    {/if}
  {/if}
</main>
