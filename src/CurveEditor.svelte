<script lang="ts">
  import { compileCurve, defaultCurve, duration, validCurve, type Knot } from './curve.ts'
  let {
    points,
    time,
    change,
    replay,
    seek,
  }: {
    points: Knot[]
    time: number
    change: (points: Knot[]) => void
    replay: () => void
    seek: (seconds: number) => void
  } = $props()

  let plot = $state<SVGSVGElement>()!
  let selected = $state(1)
  let dragging: number | undefined
  let active = $derived(points[selected])
  let interior = $derived(selected > 0 && selected < points.length - 1)
  let curve = $derived(compileCurve(points))
  const W = 400,
    H = 180
  const x = (t: number) => (t * W) / duration
  const y = (v: number) => H * (1 - v / 2)
  const clamp = (n: number, low: number, high: number) => Math.min(high, Math.max(low, n))
  let line = $derived(
    Array.from(
      { length: W + 1 },
      (_, i) => (i ? 'L' : 'M') + i + ' ' + y(curve.speed((i / W) * duration)),
    ).join(' '),
  )
  function position(e: PointerEvent): Knot {
    const rect = plot.getBoundingClientRect()
    const t = (duration * (e.clientX - rect.left)) / rect.width
    const v = 2 * (1 - (e.clientY - rect.top) / rect.height)
    return [clamp(t, 0, duration), clamp(v, 0, 2)]
  }
  function update(index: number, t: number, speed: number) {
    const next = points.slice()
    const left = points[index - 1],
      right = points[index + 1]
    const second = left && right ? clamp(t, left[0] + 0.1, right[0] - 0.1) : points[index][0]
    next[index] = [Number(second.toFixed(3)), Number(clamp(speed, 0, 2).toFixed(2))]
    if (validCurve(next)) change(next)
  }
  function down(e: PointerEvent) {
    if (e.button !== 0 || !e.isPrimary) return
    const [t, v] = position(e)
    const target = (e.target as SVGElement).closest('[data-index]')
    if (target) {
      selected = Number(target.getAttribute('data-index'))
    } else {
      const index = points.findIndex((p) => p[0] > t)
      if (index < 1 || points.length >= 20) return
      const next = points.slice()
      next.splice(index, 0, [Number(t.toFixed(1)), Number(v.toFixed(2))])
      if (!validCurve(next)) return
      selected = index
      change(next)
    }
    if (target instanceof SVGElement) target.focus()
    dragging = e.pointerId
    plot.setPointerCapture(e.pointerId)
  }
  function move(e: PointerEvent) {
    if (e.pointerId !== dragging) return
    update(selected, ...position(e))
  }
  function remove() {
    if (!interior) return
    const next = points.filter((_, i) => i !== selected)
    if (!validCurve(next)) return
    selected--
    change(next)
  }
  function shortcut(e: KeyboardEvent) {
    if (e.key === 'Insert') {
      const newTime = (active[0] + (points[selected + 1] ?? points[selected - 1])[0]) / 2
      const next = points.slice()
      const index = selected === points.length - 1 ? selected : selected + 1
      next.splice(index, 0, [Number(newTime.toFixed(1)), Number(curve.speed(newTime).toFixed(2))])
      if (validCurve(next)) {
        selected = index
        change(next)
      }
      e.preventDefault()
      return
    }
    if (e.key === 'Delete' || e.key === 'Backspace') remove()
    else if (e.key === 'ArrowUp' || e.key === 'ArrowDown')
      update(selected, active[0], active[1] + (e.key === 'ArrowUp' ? 0.05 : -0.05))
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight')
      update(selected, active[0] + (e.key === 'ArrowLeft' ? -0.1 : 0.1), active[1])
    else return
    e.preventDefault()
  }
</script>

<aside aria-label="Speed curve">
  <header>
    <h2>Speed curve</h2>
    <button
      class="reset"
      onclick={() => {
        selected = 1
        change(defaultCurve)
      }}
    >
      Reset
    </button>
  </header>
  <p>Click to add a point. Drag it higher to go faster.</p>
  <div class="graph">
    <svg
      bind:this={plot}
      aria-label="Edit speed over time"
      role="group"
      viewBox="0 0 {W} {H}"
      preserveAspectRatio="none"
      onpointerdown={down}
      onpointermove={move}
      onlostpointercapture={() => (dragging = undefined)}
    >
      {#each [0, 1, 2, 3, 4] as tick}
        <path
          d="M{(tick * W) / 4} 0v{H} M0 {(tick * H) / 4}h{W}"
          stroke="#423550"
          stroke-width="1"
        />
      {/each}
      <path d="{line} L{W} {H}H0Z" fill="#ffbe5d" opacity=".07" />
      <path d={line} fill="none" stroke="#ffcb7b" stroke-width="2.4" />
      <line x1={x(time)} x2={x(time)} y1="0" y2={H} stroke="#a6d8ff" stroke-width="1.5" />
      <circle cx={x(time)} cy={y(curve.speed(time))} r="3.5" fill="#b2e0ff" />
      {#each points as [t, v], i}
        <g
          transform="translate({x(t)} {y(v)})"
          data-index={i}
          role="slider"
          tabindex="0"
          aria-label={'Speed at ' + t + ' seconds'}
          aria-valuemin="0"
          aria-valuemax="2"
          aria-valuenow={v}
          onfocus={() => (selected = i)}
          onkeydown={(event) => {
            selected = i
            shortcut(event)
          }}
        >
          <circle
            r={i === selected ? 6 : 4.5}
            stroke="#ffcf80"
            stroke-width="2"
            fill={i === selected ? '#ffcf80' : '#211733'}
          />
          <circle r="9" fill="transparent" />
        </g>
      {/each}
    </svg>
    <div class="ticks">
      {#each [0, duration / 4, duration / 2, duration * 0.75, duration] as t}<span>
          {t}s
        </span>{/each}
    </div>
  </div>
  <div class="fields">
    <label>
      Time (s)
      <input
        type="number"
        step=".001"
        min="0"
        max={duration}
        disabled={!interior}
        value={active[0]}
        onchange={(e) => {
          update(selected, e.currentTarget.valueAsNumber, active[1])
          e.currentTarget.value = String(active[0])
        }}
      />
    </label>
    <label>
      Speed
      <input
        type="number"
        step=".01"
        min="0"
        max="2"
        value={active[1]}
        onchange={(e) => {
          update(selected, active[0], e.currentTarget.valueAsNumber)
          e.currentTarget.value = String(active[1])
        }}
      />
    </label>
    <button
      disabled={!interior || !points.some((p, i) => i !== selected && p[1] > 0)}
      onclick={remove}
    >
      Remove
    </button>
  </div>
  <div class="timeline">
    <input
      aria-label="Seek animation"
      type="range"
      min="0"
      max={duration}
      step=".01"
      value={time}
      oninput={(e) => seek(e.currentTarget.valueAsNumber)}
    />
    <output>{time.toFixed(1)}s</output>
  </div>
  <button class="gold" onclick={replay}>Replay from start</button>
</aside>

<style>
  aside {
    width: 100%;
    background: #0c091ce8;
    padding: 24px 28px 28px;
    border: 1px solid #775542;
    color: #f9e8c8;
  }
  header,
  .fields,
  .ticks,
  .timeline {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
  }
  h2 {
    font-size: 28px;
    font-weight: 400;
    margin: 0;
  }
  p,
  .ticks,
  label,
  output {
    font:
      14px/1.4 system-ui,
      sans-serif;
    color: #cec5df;
    text-align: left;
  }
  p {
    margin: 4px 0 0;
  }
  .reset {
    background: none;
    color: var(--gold);
    font-size: 18px;
    padding: 0;
    min-height: 34px;
    clip-path: none;
  }
  .reset::before {
    display: none;
  }
  .reset:focus-visible,
  .reset:hover {
    text-decoration: underline;
  }
  .graph {
    margin: 28px 9px 20px;
  }
  svg {
    width: 100%;
    height: auto;
    aspect-ratio: 400/180;
    overflow: visible;
    shape-rendering: geometricPrecision;
    touch-action: none;
    cursor: crosshair;
  }
  g:focus-visible {
    outline: 1px solid #b2e0ff;
    outline-offset: 1px;
  }
  g {
    cursor: grab;
  }
  g:active {
    cursor: grabbing;
  }
  .ticks {
    margin: 12px -8px 0;
    font-size: 12px;
    font-variant-numeric: tabular-nums;
  }
  .fields {
    align-items: flex-end;
  }
  label {
    margin: 0;
    flex: 1;
    min-width: 0;
  }
  input[type='number'] {
    font: 16px system-ui;
    margin-top: 5px;
    height: 38px;
    padding: 0 9px;
    background: #17132b;
    border: 1px solid #564765;
    cursor: text;
    color: #fff;
  }
  input:focus-visible {
    outline: 2px solid var(--gold);
  }
  .fields button {
    min-height: 38px;
    font-size: 18px;
  }
  :disabled {
    opacity: 0.5;
    cursor: default;
  }
  .timeline {
    margin: 20px 0 14px;
  }
  input[type='range'] {
    padding: 0;
    accent-color: #adcefa;
    height: 28px;
    margin: 0;
  }
  output {
    min-width: 48px;
    text-align: right;
    font-variant-numeric: tabular-nums;
    color: #b2e0ff;
  }
  .gold {
    width: 100%;
  }
</style>
