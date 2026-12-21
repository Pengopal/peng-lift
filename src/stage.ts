import type { Film, Trip } from './film.ts'
import { zoneOf } from './simulation.ts'

// Draws one moment of a film as SVG. The street side of the simulator's towers, seen flat.
const width = 480
const top = 66
const storey = 46
const landing = { left: 30, right: 196 }
const shafts = { left: 196, right: 406 }
const zoneColors = ['#1965f5', '#7a55e0', '#05907f', '#dd5215']
const hair = ['#3b2620', '#e2a13b', '#1f2a36', '#7a3b22']
const clamp = (v: number) => Math.min(1, Math.max(0, v))
// One decimal, with a real minus sign.
export const decimals = (v: number, digits = 1) => v.toFixed(digits).replace('-', '−')
const round = (v: number) => Math.round(v * 10) / 10

export type View = {
  // The rider whose choice is being explained: every car shows its score for them.
  decide?: number
  pick?: string
  zones?: boolean
}

function person(x: number, feet: number, trip: Trip, label: boolean) {
  const shirt = trip.extra ? '#7f96ad' : '#ffd443'
  const px = round(x)
  const y = round(feet)
  return `<g transform="translate(${px} ${y})">
    <path fill="#24364a" d="M-4 0v-7h8v7h-3v-4h-2v4Z"/><path fill="${shirt}" stroke="#15222e" stroke-width=".8" d="M-5.500-18h11v11h-11Z"/>
    <path fill="#e8b088" d="M-4-27h8v9h-8Z"/><path fill="${hair[trip.id % 4]}" d="M-4.500-28.500h9v4h-9Z"/>
    ${label ? `<text y="-32" class="stage-to">${trip.to > trip.from ? '↑' : '↓'}${trip.to + 1}</text>` : ''}</g>`
}

export function stageSize(film: Film) {
  return { width, height: top + film.cfg.floors * storey + 6 }
}

export function drawFrame(film: Film, time: number, view: View = {}) {
  const { floors, cars } = film.cfg
  const last = film.frames.length - 1
  const at = Math.min(last, Math.max(0, time * 10))
  const now = film.frames[Math.floor(at)]
  const next = film.frames[Math.min(last, Math.floor(at) + 1)]
  const part = at - Math.floor(at)
  const base = (floor: number) => top + (floors - floor) * storey
  const pitch = (shafts.right - shafts.left) / cars
  const center = (car: number) => shafts.left + pitch * (car + 0.5)
  const body = 50
  const walk = 0.9
  // Riders walk up just before they press the button.
  const trips = film.trips.filter((t) => t.time - walk <= time + 0.001)
  const subject = view.decide === undefined ? undefined : film.trips.filter((t) => !t.extra)[view.decide]
  const deciding = subject && subject.time <= time + 0.05 ? subject : undefined
  let out = ''

  // The building: dark floor numbers, a landing, the shafts and the far side where riders leave.
  out += `<path fill="#c4e3f9" d="M0 ${top}h${width}v${floors * storey}H0Z"/>
    <path fill="#f6fbff" d="M0 ${top - 12}h${width}v12H0Z"/><path fill="${view.zones ? '#536373' : '#1965f5'}" d="M0 ${top - 9}h${width}v5H0Z"/>
    <path fill="#8fa3b5" d="M0 ${top + floors * storey}h${width}v6H0Z"/>`
  for (let f = 0; f < floors; f++) {
    const y = base(f)
    if (view.zones && f > 0)
      out += `<path fill="${zoneColors[zoneOf(f, film.cfg)]}" opacity=".2" d="M${landing.left} ${y - storey}h${landing.right - landing.left}v${storey}h-${landing.right - landing.left}Z"/>`
    // Windows on both sides, and a call button beside the shafts.
    out += `<path fill="#e3f3fe" d="M${landing.left + 12} ${y - 37}h26v20h-26Zm30 0h26v20h-26ZM${shafts.right + 22} ${y - 37}h22v20h-22Zm26 0h22v20h-22Z"/>
      <path fill="#24394f" d="M${landing.right - 5} ${y - 24}h5v10h-5ZM0 ${y - storey}h${landing.left}v${storey}H0Z"/>
      <text x="${landing.left / 2}" y="${y - 17}" class="stage-floor">${f + 1}</text>`
  }
  for (let c = 0; c < cars; c++)
    out += `<path fill="#2b4560" d="M${center(c) - body / 2 - 4} ${top}h${body + 8}v${floors * storey}h-${body + 8}Z"/>
      <path stroke="#4b6885" d="M${center(c)} ${top}v${floors * storey}"/>`
  for (let f = 0; f < floors; f++) out += `<path fill="#f6fbff" d="M0 ${base(f) - 3}h${width}v3H0Z"/>`

  // Planned stops, and the shaft each waiting rider has been promised.
  now.forEach((car, c) => {
    for (const f of car.stops)
      out += `<circle cx="${center(c) - body / 2 + 3}" cy="${base(f) - storey / 2}" r="3.500" fill="#ffffff" opacity=".85"/>`
  })
  for (const t of trips) {
    if (t.extra || t.car === undefined || t.assigned! > time + 0.001) continue
    if (t.boarded! <= time) continue
    out += `<path fill="none" stroke="#ffd443" stroke-width="2.500" d="M${center(t.car) - body / 2 - 2} ${base(t.from) - storey + 3}h${body + 4}v${storey - 8}h-${body + 4}Z"/>`
  }

  // Cars, with the riders inside behind glass.
  now.forEach((car, c) => {
    const floor = car.floor + (next[c].floor - car.floor) * part
    const x = center(c) - body / 2
    const y = base(floor) - 3
    const color = view.zones ? zoneColors[c] : '#1965f5'
    const height = 38
    out += `<path fill="${color}" d="M${x} ${round(y - height)}h${body}v${height}h-${body}Z"/>
      <path fill="${car.open ? '#eaf6ff' : '#a9d5f5'}" d="M${x + 4} ${round(y - height + 5)}h${body - 8}v${height - 7}h-${body - 8}Z"/>`
    const inside = car.inside.map((id) => film.trips.find((t) => t.id === id)!)
    const gap = Math.min(11, 32 / Math.max(1, inside.length - 1))
    inside.forEach((t, k) => {
      // Someone who has just crossed the threshold is drawn on the landing side below.
      out += person(center(c) + (k - (inside.length - 1) / 2) * gap, y - 2, t, false)
    })
    if (!car.open)
      out += `<path fill="#d7efff" opacity=".35" d="M${x + 4} ${round(y - height + 5)}h${body - 8}v${height - 7}h-${body - 8}Z"/>
        <path stroke="${color}" stroke-width="2" d="M${center(c)} ${round(y - height + 4)}v${height - 5}"/>`
    if (car.direction && !car.open)
      out += `<path fill="#ffffff" d="M${center(c)} ${round(y - height + (car.direction > 0 ? -9 : -3))}l5 ${car.direction > 0 ? 6 : -6}h-10Z"/>`
  })

  // Riders on the landing. Each keeps a place in line that closes up as others board.
  for (const t of trips) {
    if (t.boarded !== undefined && t.boarded <= time) {
      if (t.extra || t.served === undefined || t.served > time) continue
      const slot = trips.filter((o) => !o.extra && o.to === t.to && o.served! < t.served!).length
      const x =
        center(t.car!) + (shafts.right + 14 + slot * 13 - center(t.car!)) * clamp((time - t.served) / walk)
      out += person(x, base(t.to) - 3, t, false)
      continue
    }
    const ahead = trips
      .filter((o) => o.from === t.from && o !== t && (o.time < t.time || (o.time === t.time && o.id < t.id)))
      .reduce((sum, o) => sum + (o.boarded === undefined ? 1 : clamp((o.boarded - time) / walk)), 0)
    const place = landing.right - 19 - ahead * 24
    const arriving = t.extra ? 1 : clamp((time - t.time) / walk + 1)
    let x = landing.left + 8 + (place - landing.left - 8) * arriving
    if (t.boarded !== undefined && t.boarded - time < walk)
      x += (center(t.car!) - x) * (1 - (t.boarded - time) / walk)
    out += person(x, base(t.from) - 3, t, !t.extra)
  }

  // One tag per car. While a choice is explained it carries the score, and the winner turns yellow.
  for (let c = 0; c < cars; c++) {
    const won = !!deciding && deciding.car === c
    const score = deciding?.scores[c]?.total
    const value = score !== undefined ? decimals(score) : won ? (view.pick ?? '') : ''
    out += `<path fill="${won ? '#ffd443' : '#ffffff'}" stroke="${won ? '#15222e' : '#cbd0d3'}" d="M${center(c) - 32} 1h64v47h-64Z"/>
      <text x="${center(c)}" y="${value ? 18 : 29}" class="stage-car">Car ${c + 1}</text>
      ${value ? `<text x="${center(c)}" y="38" class="${score === undefined ? 'stage-pick' : 'stage-score'}">${value}</text>` : ''}`
  }
  if (deciding?.scores.length)
    out += `<text x="${landing.right - 6}" y="38" class="stage-hint">Lowest wins</text>`
  return out
}
