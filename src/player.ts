import { lessons, prepare, previewStart, when } from './lessons.ts'
import { drawFrame } from './stage.ts'
import type { Strategy } from './simulation.ts'

// Plays a lesson one step at a time. Moving time and reading time are budgeted separately, so a
// caption is never cut short by a quick scene. Returns a function that stops the player.
const simulatedPerSecond = 3.6
const reading = (text: string) => 1100 + text.length * 42

export function startPlayer(root: HTMLElement, id: Strategy) {
  const { film, steps } = prepare(id)
  const lesson = lessons[id]
  const svg = root.querySelector('svg')!
  const list = [...root.querySelectorAll<HTMLElement>('.steps button')]
  const play = root.querySelector<HTMLButtonElement>('[data-player=play]')!
  const back = root.querySelector<HTMLButtonElement>('[data-player=back]')!
  const next = root.querySelector<HTMLButtonElement>('[data-player=next]')!
  const count = root.querySelector<HTMLElement>('.step-count')!
  const captions = root.querySelector<HTMLElement>('.steps')!
  const ends = steps.map((s) => when(film, s.until))
  const calm = matchMedia('(prefers-reduced-motion: reduce)')
  let step = 0
  let elapsed = 0
  let playing = false
  // Play runs through the whole lesson. Choosing a step plays only that one.
  let through = true
  let last = 0
  let request = 0

  const start = () => (step ? ends[step - 1] : 0)
  const moving = () => ((ends[step] - start()) / simulatedPerSecond) * 1000
  const length = () => Math.max(moving() + 700, reading(steps[step].text))
  const finished = () => step === steps.length - 1 && elapsed >= length()
  function draw() {
    const share = moving() ? Math.min(1, elapsed / moving()) : 1
    svg.innerHTML = drawFrame(film, start() + (ends[step] - start()) * share, {
      decide: steps[step].decide,
      pick: lesson.pick,
      zones: lesson.zones,
    })
  }
  function controls() {
    list.forEach((b, i) => {
      if (i === step) b.setAttribute('aria-current', 'step')
      else b.removeAttribute('aria-current')
    })
    // Announce captions only when the reader moves through them, not on every automatic change.
    captions.setAttribute('aria-live', playing ? 'off' : 'polite')
    back.disabled = step === 0
    next.disabled = step === steps.length - 1
    const label = playing ? 'Pause' : finished() ? 'Replay' : 'Play'
    play.dataset.state = label.toLowerCase()
    play.querySelector('span')!.textContent = label
    count.textContent = `Step ${step + 1} of ${steps.length}`
  }
  function frame(now: number) {
    elapsed += Math.min(100, now - last)
    last = now
    if (elapsed >= length()) {
      if (through && step < steps.length - 1) {
        step++
        elapsed = 0
      } else playing = false
      controls()
    }
    draw()
    if (playing) request = requestAnimationFrame(frame)
  }
  function run(on: boolean) {
    playing = on
    cancelAnimationFrame(request)
    last = performance.now()
    if (on) request = requestAnimationFrame(frame)
    controls()
  }
  function go(to: number) {
    step = to
    elapsed = 0
    through = false
    // Without motion, a step shows its result straight away.
    if (calm.matches) elapsed = moving()
    run(!calm.matches)
    draw()
  }
  play.onclick = () => {
    if (finished()) step = elapsed = 0
    if (!playing) through = true
    run(!playing)
  }
  back.onclick = () => go(step - 1)
  next.onclick = () => go(step + 1)
  list.forEach((b, i) => (b.onclick = () => go(i)))
  if (calm.matches) elapsed = moving()
  draw()
  run(!calm.matches)
  return () => cancelAnimationFrame(request)
}

// Overview pictures come alive under the pointer or keyboard focus, and rest otherwise.
export function startPreviews(root: HTMLElement) {
  let request = 0
  let active: HTMLElement | undefined
  const rest = () => {
    cancelAnimationFrame(request)
    if (active) show(active, 0)
    active = undefined
  }
  function show(card: HTMLElement, seconds: number) {
    const id = card.dataset.id as Strategy
    const { film } = prepare(id)
    const from = previewStart(id)
    const span = (film.frames.length - 1) / 10 - from
    card.querySelector('.stage')!.innerHTML = drawFrame(
      film,
      from + ((seconds * simulatedPerSecond) % span),
      {
        zones: lessons[id].zones,
      },
    )
  }
  const wake = (e: Event) => {
    const card = (e.target as HTMLElement).closest<HTMLElement>('a[data-id]')
    if (!card || card === active || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    rest()
    active = card
    const began = performance.now()
    const frame = (now: number) => {
      show(card, Math.max(0, now - began) / 1000)
      request = requestAnimationFrame(frame)
    }
    request = requestAnimationFrame(frame)
  }
  root.onpointerover = wake
  root.addEventListener('focusin', wake)
  root.onpointerleave = rest
  root.addEventListener('focusout', rest)
  return rest
}
