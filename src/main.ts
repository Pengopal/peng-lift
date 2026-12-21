import '@fontsource-variable/inter'
import './style.css'
import './guide.css'
import {
  createIcons,
  CircleHelp,
  RotateCcw,
  Pause,
  Play,
  Users,
  ChevronDown,
  SlidersHorizontal,
  Minus,
  Plus,
  Scan,
  Maximize,
  Check,
  X,
  ArrowRight,
  ArrowLeft,
  Building2,
  StepBack,
  StepForward,
} from 'lucide'
import { Experiment, strategies, traffic, type Sample, type Config } from './simulation'
import { View } from './view'
import {
  algorithmGlyph,
  assignButtons,
  buildingGuide,
  buildingPair,
  lessonPage,
  meter,
  overview,
} from './guide'
import { startPlayer, startPreviews } from './player'
import { offline, resolve, type Route } from './routes'
let place = 0

const icons = {
  CircleHelp,
  RotateCcw,
  Pause,
  Play,
  Users,
  ChevronDown,
  SlidersHorizontal,
  Minus,
  Plus,
  Scan,
  Maximize,
  Check,
  X,
  ArrowRight,
  ArrowLeft,
  Building2,
  StepBack,
  StepForward,
}
const icon = (name: string) => `<i data-lucide="${name}"></i>`
const refreshIcons = () => createIcons({ icons })
const el = <T extends HTMLElement = HTMLElement>(selector: string) => document.querySelector<T>(selector)!
const all = (selector: string) => document.querySelectorAll<HTMLElement>(selector)
const menu = el('#menu'),
  dialog = el<HTMLDialogElement>('dialog')
const canvas = el<HTMLCanvasElement>('#city')
const cfg: Config = { floors: 8, cars: 3, capacity: 8, rate: 24, traffic: 'mixed' }
const chosen = [0, 6]
let experiment = new Experiment(cfg)
let fromFloor = 0,
  toFloor = -1,
  refresh = 0
experiment.advance(900)
let playing = true,
  speed = 1,
  page = '',
  fractional = 0
const pair = () => chosen.map((i) => experiment.banks[i])
const colors = ['#1965f5', '#f36b22']
const timeLabel = (seconds: number) =>
  [Math.floor(seconds / 60), Math.floor(seconds % 60)].map((n) => String(n).padStart(2, '0')).join(':')
const selector = (
  i: number,
) => `<button class="selector side${i}" data-action="choose" data-side="${i}" title="Choose algorithm ${i ? 'B' : 'A'}">
  <b>${i ? 'B' : 'A'}</b>${strategies[chosen[i]].name}${icon('chevron-down')}</button>`
const metricInfo = {
  wait: ['Average wait', 's', 'Time from arrival to boarding, averaged over boarded riders.'],
  ride: ['Average ride', 's', 'Time spent inside the car, averaged over completed trips.'],
  served: ['Served', '', 'Passengers who reached their destination.'],
  waiting: ['Waiting', '', 'Passengers still waiting to board.'],
  distance: ['Car travel', ' floors', 'Total distance traveled by all cars, measured in floors.'],
  stops: ['Stops', '', 'Number of door cycles across all cars.'],
}
type Metric = keyof typeof metricInfo
let metric: Metric = 'wait'
const formatMetric = (s: Sample) =>
  s[metric].toFixed(['wait', 'ride', 'distance'].includes(metric) ? 1 : 0) + metricInfo[metric][1]
function rankings(samples: Sample[]) {
  const order = samples
    .map((_, i) => i)
    .sort((a, b) => (samples[a][metric] - samples[b][metric]) * (metric === 'served' ? -1 : 1))
  const max = Math.max(1, ...samples.map((s) => s[metric]))
  el('#ranking').innerHTML = order
    .map((i) => {
      const v = samples[i][metric]
      return `<div class="row side${chosen.indexOf(i)}"><span>${strategies[i].name}</span>${meter(v / max)}<strong>${formatMetric(samples[i])}</strong></div>`
    })
    .join('')
  el('#definition').textContent = metricInfo[metric][2]
  el('#measure').textContent = metricInfo[metric][0] + (metricInfo[metric][1] === 's' ? ' (seconds)' : '')
}
function chart() {
  const series = pair().map((b) => [...b.history, b.sample(experiment.time)])
  const max = Math.max(4, ...series.flat().map((s) => s[metric]))
  const step = Math.ceil(max / 4)
  const minTime = series[0][0].time,
    span = Math.max(1, experiment.time - minTime)
  const x = (t: number) => 44 + (434 * (t - minTime)) / span
  const y = (v: number) => 218 - (49 * v) / step
  const lines = series.map((data, i) => {
    const last = data[data.length - 1]
    return `<polyline stroke="${colors[i]}" fill="none" stroke-width="3" stroke-linejoin="round" points="${data.map((s) => x(s.time) + ',' + y(s[metric])).join(' ')}"/><circle r="4" fill="${colors[i]}" cx="${x(last.time)}" cy="${y(last[metric])}"/>`
  })
  el('#plot').innerHTML =
    `<svg viewBox="0 0 504 252" role="img" aria-label="${metricInfo[metric][0]} over simulation time">
    ${[0, 1, 2, 3, 4]
      .map(
        (k) => `<path d="M44 ${y(k * step)}h434" stroke="#e3e9f1" stroke-dasharray="4 3"/>
    <text x="34" y="${y(k * step) + 4}" text-anchor="end">${k * step}</text>
    <text x="${44 + (434 * k) / 4}" y="243" text-anchor="middle">${timeLabel(minTime + (span * k) / 4)}</text>`,
      )
      .join('')}
    ${lines.join('')}</svg>`
  const plot = el('#plot')
  const legend = (index: number) => {
    el('#legend').innerHTML = series
      .map(
        (data, i) =>
          `<div class="side${i}"><span></span>${strategies[chosen[i]].name}<strong>${formatMetric(data[index])}</strong></div>`,
      )
      .join('')
    el('#sample-time').textContent = timeLabel(series[0][index].time)
  }
  const inspect = () => {
    const fraction = Number(plot.dataset.fraction)
    const index = Number.isFinite(fraction)
      ? series[0].reduce(
          (closest, s, k) =>
            Math.abs(s.time - minTime - fraction * span) <
            Math.abs(series[0][closest].time - minTime - fraction * span)
              ? k
              : closest,
          0,
        )
      : series[0].length - 1
    legend(index)
    plot.querySelector('g')?.remove()
    if (!Number.isFinite(fraction)) return
    const px = x(series[0][index].time)
    plot
      .querySelector('svg')!
      .insertAdjacentHTML(
        'beforeend',
        `<g><path d="M${px} 22v196" stroke="#7394b6" stroke-dasharray="3 3"/>${series.map((data, i) => `<circle cx="${px}" cy="${y(data[index][metric])}" r="5" fill="${colors[i]}" stroke="white" stroke-width="2"/>`).join('')}</g>`,
      )
  }
  plot.onpointermove = plot.onpointerdown = (e) => {
    const rect = plot.getBoundingClientRect()
    plot.dataset.fraction = String((((e.clientX - rect.left) * 504) / rect.width - 44) / 434)
    inspect()
  }
  plot.onpointerleave = () => {
    delete plot.dataset.fraction
    inspect()
  }
  inspect()
  rankings(experiment.banks.map((b) => b.sample(experiment.time)))
}
const address = () => (offline ? location.hash.slice(1) || '/' : location.pathname)
let route: Route = resolve(address())
let stopPlayer = () => {}
// Where the reader was on each page, so Back returns to the same place.
const places = new Map<string, number>()
function navigate(path: string) {
  places.set(route.path, el('main:not([hidden])').scrollTop)
  if (offline) location.hash = path
  else {
    history.pushState(null, '', path)
    arrive(0)
  }
}
function arrive(scroll: number) {
  route = resolve(address())
  pages()
  const main = el('main:not([hidden])')
  main.scrollTop = scroll
  main.focus({ preventScroll: true })
}
function pages() {
  menu.hidden = true
  stopPlayer()
  stopPlayer = () => {}
  page = route.page
  document.title = route.title
  all('main').forEach((m) => (m.hidden = m.id !== page))
  document.body.dataset.page = page
  all('nav a').forEach((a) => {
    if (a.dataset.page === page) a.setAttribute('aria-current', 'page')
    else a.removeAttribute('aria-current')
  })
  el('#config').textContent = `${cfg.floors} floors, ${cfg.cars} cars`
  el('#traffic').textContent = traffic[cfg.traffic]
  el('#speed').innerHTML = [1, 2, 5, 10]
    .map(
      (s) =>
        `<button data-action="speed" data-value="${s}" class="${s === speed ? 'active' : ''}">${s}×</button>`,
    )
    .join('')
  if (page === 'simulator') {
    refresh++
    el('#landings').innerHTML = chosen
      .map((_, i) =>
        Array.from(
          { length: cfg.floors },
          (_, f) =>
            `<button class="landing-call side${i}" data-side="${i}" data-value="${f}" data-action="call" title="Call from floor ${f + 1} · Tower ${i ? 'B' : 'A'}" hidden>
      <span>Call ${f + 1}</span></button>`,
        ).join(''),
      )
      .join('')
    all('.panel').forEach((node, i) => {
      node.innerHTML =
        selector(i) +
        `<div class="stats">
        <span>Avg wait <strong></strong></span>
        <span>Waiting <strong></strong></span>
        <span>Served <strong></strong></span>
        </div><div class="trip" hidden><b></b><span></span><button data-action="untrack" title="Hide trip details">${icon('x')}</button>
        </div>`
    })
  } else if (page === 'compare') {
    el('#compare').innerHTML = `<div class="wrap">
      <div class="page-title"><h1>Performance</h1>
      <div class="context">${icon('building-2')}${cfg.capacity} riders per car · ${cfg.traffic === 'manual' ? 'Manual calls only' : cfg.rate + ' arrivals/min'}</div></div>
      <div class="bar">${selector(0)}${selector(1)}
        <select aria-label="Comparison metric" id="metric">${Object.entries(metricInfo)
          .map(
            ([key, [title]]) =>
              `<option value="${key}" ${key === metric ? 'selected' : ''}>${title}</option>`,
          )
          .join('')}</select>
      </div>
      <div class="charts"><article><h2><span id="measure"></span><span id="sample-time"></span></h2><p id="definition"></p><div id="plot"></div><div id="legend"></div></article>
      <article><h2>All algorithms</h2><div id="ranking"></div></article></div>
      </div>`
    el<HTMLSelectElement>('#metric').onchange = (e) => {
      metric = (e.target as HTMLSelectElement).value as Metric
      chart()
    }
  } else if (route.id) {
    el('#algorithms').innerHTML = lessonPage(route.id, chosen)
    stopPlayer = startPlayer(el('.player'), route.id)
  } else if (page === 'algorithms') {
    el('#algorithms').innerHTML = overview(place)
    stopPlayer = startPreviews(el('.library'))
  }
  refreshIcons()
  update()
}
function update() {
  el('time').textContent = timeLabel(experiment.time)
  if (page === 'compare') return chart()
  if (page !== 'simulator') return
  all('.panel').forEach((panel, i) => {
    const bank = pair()[i]
    const stats = bank.sample(experiment.time)
    const t = bank.tracked,
      trip = panel.querySelector<HTMLElement>('.trip')!
    trip.hidden = !t
    panel.querySelector<HTMLElement>('.stats')!.hidden = !!t
    if (t) {
      const { rider, boarded, delivered } = t
      const car = bank.cars.findIndex((c) => [...c.calls, ...c.inside].some((r) => r.id === rider.id))
      const wait = ((boarded ?? experiment.time) - rider.time).toFixed(1) + 's'
      const ride = ((delivered ?? experiment.time) - (boarded ?? experiment.time)).toFixed(1) + 's'
      trip.querySelector('b')!.textContent = `${rider.from + 1} → ${rider.to + 1}`
      trip.querySelector('span')!.textContent = delivered
        ? `Arrived · ${wait} wait · ${ride} ride`
        : (car >= 0 ? `Car ${car + 1} · ` : '') +
          (boarded
            ? 'Riding ' + ride
            : bank.walkers.get(rider.id)?.phase === 'board'
              ? 'Boarding'
              : 'Waiting ' + wait)
    }
    const values = [stats.wait.toFixed(1) + 's', stats.waiting, stats.served]
    panel.querySelectorAll('strong').forEach((n, k) => (n.textContent = String(values[k])))
  })
}
function popup(button: HTMLElement, markup: string) {
  menu.innerHTML = markup
  menu.hidden = false
  refreshIcons()
  const box = button.getBoundingClientRect()
  menu.style.left =
    Math.max(
      8,
      Math.min(innerWidth - menu.offsetWidth - 8, box.left + box.width / 2 - menu.offsetWidth / 2),
    ) + 'px'
  menu.style.top =
    (box.bottom + menu.offsetHeight + 12 > innerHeight
      ? Math.max(8, box.top - menu.offsetHeight - 8)
      : box.bottom + 8) + 'px'
  menu.querySelector('button')?.focus({ preventScroll: true })
}
function modal(title: string, content: string) {
  el('#modal').innerHTML =
    `<div class="title"><h2>${title}</h2><button data-action="close" title="Close">${icon('x')}</button></div>` +
    content
  refreshIcons()
  dialog.showModal()
}
function reset() {
  experiment = new Experiment(cfg)
  fractional = 0
  pages()
}
function toggle() {
  playing = !playing
  const button = el('[data-action=play]')
  button.innerHTML = icon(playing ? 'pause' : 'play')
  button.title = playing ? 'Pause simulation' : 'Resume simulation'
  document.body.classList.toggle('paused', !playing)
  update()
  refreshIcons()
}
function settings() {
  const ranges = {
    floors: ['Floors', 5, 12, 1],
    cars: ['Elevators', 2, 4, 1],
    capacity: ['Capacity per car', 2, 12, 1],
    rate: ['Arrivals per minute', 6, 60, 2],
  } as const
  modal(
    'Simulation settings',
    `<form>${(Object.keys(ranges) as (keyof typeof ranges)[])
      .map((k) => {
        const [label, min, max, step] = ranges[k]
        return `<label>${label}<output>${cfg[k]}</output><input type="range" name="${k}" min="${min}" max="${max}" step="${step}" value="${cfg[k]}"></label>`
      })
      .join(
        '',
      )}<p>Applies to every algorithm and restarts the clock.</p><button class="primary">Apply and restart</button></form>`,
  )
  el('form').oninput = (e) => {
    const field = e.target as HTMLInputElement
    field.previousElementSibling!.textContent = field.value
  }
  el<HTMLFormElement>('form').onsubmit = (e) => {
    e.preventDefault()
    for (const [name, v] of new FormData(el<HTMLFormElement>('form')))
      Object.assign(cfg, { [name]: Number(v) })
    dialog.close()
    view.reset()
    reset()
  }
}
function zoom(n: number) {
  view.zoom = Math.max(0.65, Math.min(2.3, view.zoom + n))
}
function chooseTrip() {
  const buttons = (kind: 'from' | 'to', selected: number) =>
    Array.from(
      { length: cfg.floors },
      (_, floor) =>
        `<button data-action="${kind}" data-value="${floor}" aria-pressed="${floor === selected}" ${kind === 'to' && floor === fromFloor ? 'disabled' : ''}>${floor + 1}</button>`,
    ).join('')
  modal(
    'Call an elevator',
    `<p>Follow the rider in yellow. Both towers get your call at the same moment.</p>
    <h3>Starting floor</h3><div class="keypad">${buttons('from', fromFloor)}</div>
    <h3>Destination</h3><div class="keypad">${buttons('to', toFloor)}</div>
    <p>${cfg.traffic === 'manual' ? 'Manual calls only. No automatic passengers will arrive.' : 'For an empty building, choose Manual calls in the traffic menu.'}</p>
    <button class="primary request" data-action="send" ${toFloor === -1 ? 'disabled' : ''}>${toFloor === -1 ? 'Choose a destination' : 'Call from ' + (fromFloor + 1) + ' to ' + (toFloor + 1)}${icon('arrow-right')}</button>`,
  )
}
document.addEventListener('click', (e) => {
  const target = e.target as HTMLElement
  const button = target.closest<HTMLElement>('button[data-action]')
  const sameMenu =
    button && !menu.hidden && menu.dataset.trigger === button.dataset.action + String(button.dataset.side)
  menu.hidden = true
  if (!button || sameMenu) return
  const { action, side, value } = button.dataset
  menu.dataset.trigger = action + String(side)
  const i = Number(side)
  switch (action) {
    case 'place':
      place = Number(value)
      el('#places').innerHTML = buildingGuide(place)
      el('[data-action=place][aria-pressed=true]').focus({ preventScroll: true })
      break
    case 'try':
      if (!chosen.includes(Number(value))) chosen[0] = Number(value)
      navigate('/')
      break
    case 'pair':
      chosen.splice(0, 2, ...buildingPair(Number(value)))
      navigate('/compare')
      break
    case 'call':
      fromFloor = Number(value ?? 0)
      toFloor = -1
      chooseTrip()
      break
    case 'from':
      fromFloor = Number(value)
      if (toFloor === fromFloor) toFloor = -1
      chooseTrip()
      break
    case 'to':
      toFloor = Number(value)
      chooseTrip()
      el('[data-action=send]').focus()
      break
    case 'send':
      dialog.close()
      experiment.call(fromFloor, toFloor)
      if (!playing) toggle()
      refresh++
      update()
      break
    case 'untrack':
      for (const bank of experiment.banks) bank.tracked = undefined
      refresh++
      update()
      break
    case 'reset':
      reset()
      break
    case 'play':
      toggle()
      break
    case 'speed':
      speed = Number(value)
      all('#speed button').forEach((b) => b.classList.toggle('active', b === button))
      break
    case 'in':
      zoom(0.15)
      break
    case 'out':
      zoom(-0.15)
      break
    case 'center':
      view.reset()
      break
    case 'full':
      if (document.fullscreenElement) document.exitFullscreen()
      else document.documentElement.requestFullscreen()
      break
    case 'close':
      dialog.close()
      break
    case 'help':
      modal(
        'Using PengLift',
        `<p>Each building runs a different dispatch strategy. Both receive identical passengers, even when you switch algorithms.</p>
      <p>Tap a <strong>floor number</strong> or choose <strong>Call elevator</strong> and set your destination. Follow the rider in yellow. A call resumes a paused run.</p>
      <p>Cars are numbered from left to right. Only the front of each queue is visible on crowded floors. Choose <strong>Manual calls</strong> in the traffic menu to turn off automatic arrivals.</p>
      <p>Drag to rotate or use + and − to zoom. When zoomed in, drag vertically to explore the floors. Space pauses the run.</p>
      <p>The clock starts 90 simulated seconds into a repeatable run. Restart to watch from zero. Changing traffic or settings also restarts the run.</p>
      <p>These teaching models simplify real dispatch systems. Travel, door times and demand are simulated.</p>`,
      )
      break
    case 'settings':
      settings()
      break
    case 'choose':
      popup(
        button,
        `<small>Algorithm ${i ? 'B' : 'A'}</small>` +
          strategies
            .map(
              (s, k) =>
                `<button data-action="assign" data-value="${k}" data-side="${i}">${algorithmGlyph(s.id)}<span>${s.name}</span>${chosen[i] === k ? icon('check') : chosen[1 - i] === k ? '⇄' : ''}</button>`,
            )
            .join(''),
      )
      break
    case 'assign': {
      if (chosen[1 - i] === Number(value)) chosen[1 - i] = chosen[i]
      chosen[i] = Number(value)
      if (route.id) {
        // Keep the lesson playing.
        el('.assign').outerHTML = assignButtons(route.id, chosen)
        refreshIcons()
        el(`.assign [data-side="${i}"]`).focus()
      } else pages()
      break
    }
    case 'traffic':
      popup(
        button,
        '<small>Traffic · restarts run</small>' +
          Object.entries(traffic)
            .map(
              ([v, t]) =>
                `<button data-action="change" data-value="${v}">${t}${v === cfg.traffic ? icon('check') : ''}</button>`,
            )
            .join(''),
      )
      break
    case 'change':
      if (value !== cfg.traffic) {
        cfg.traffic = value as Config['traffic']
        reset()
      }
      break
  }
})
document.addEventListener('click', (e) => {
  const a = (e.target as HTMLElement).closest<HTMLAnchorElement>('a[href]')
  if (offline || !a || a.target || a.origin !== location.origin) return
  // Leave new tabs and windows to the browser.
  if (e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return
  e.preventDefault()
  if (a.pathname !== location.pathname) navigate(a.pathname)
})
if (offline) window.onhashchange = () => arrive(0)
else {
  history.scrollRestoration = 'manual'
  window.onpopstate = () => {
    places.set(route.path, el('main:not([hidden])').scrollTop)
    arrive(places.get(resolve(address()).path) ?? 0)
  }
  // Links shared before pages had their own addresses.
  const old = /^#(simulator|compare|algorithms)$/.exec(location.hash)
  if (old && location.pathname === '/') {
    history.replaceState(null, '', old[1] === 'simulator' ? '/' : '/' + old[1])
    route = resolve(address())
  }
}
window.onresize = () => {
  menu.hidden = true
}
window.onkeydown = (e) => {
  if (e.key === 'Escape') menu.hidden = true
  if (!['simulator', 'compare'].includes(page)) return
  if (e.code === 'Space' && !dialog.open && !/INPUT|SELECT|BUTTON/.test((e.target as HTMLElement).tagName)) {
    e.preventDefault()
    if (!e.repeat) toggle()
  }
}
canvas.onpointerdown = (e) => canvas.setPointerCapture(e.pointerId)
canvas.onpointermove = (e) => {
  if (!canvas.hasPointerCapture(e.pointerId)) return
  view.yaw = Math.min(1.25, Math.max(-1.25, view.yaw - e.movementX * 0.006))
  if (view.zoom > 1) view.pan = Math.min(1.2, Math.max(-1.2, view.pan + e.movementY * 0.006))
  else view.pitch = Math.min(0.78, Math.max(0.012, view.pitch + e.movementY * 0.005))
}
pages()
const view = new View(canvas)
let last = performance.now(),
  lastUpdate = 0,
  lastRender = ''
function frame(now: number) {
  if (playing && !document.hidden) {
    fractional += (Math.min(500, now - last) * speed) / 100
    const ticks = Math.floor(fractional)
    if (ticks > 0) experiment.advance(ticks)
    fractional -= ticks
  }
  last = now
  if (playing && now - lastUpdate > 220) {
    update()
    lastUpdate = now
  }
  const renderKey = [
    refresh,
    Math.floor((experiment.ticks + fractional) * 3),
    ...chosen,
    view.yaw,
    view.pitch,
    view.zoom,
    view.pan,
    innerWidth,
    innerHeight,
    page,
    cfg.cars,
    cfg.floors,
  ].join('/')
  if (page === 'simulator' && renderKey !== lastRender) view.draw(pair(), fractional / 10)
  lastRender = renderKey
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
