export const strategies = [
  {
    id: 'nearest',
    name: 'Nearest Car',
    family: 'Basic',
    description: 'Sends the car closest to the pickup floor. Ties favor the lighter queue.',
    trade: 'Quick to assign, but the nearest car may be moving away.',
  },
  {
    id: 'round',
    name: 'Round Robin',
    family: 'Basic',
    description: 'Hands each new request to the next car in rotation.',
    trade: 'Shares calls evenly, even when a different car is closer.',
  },
  {
    id: 'fcfs',
    name: 'First Come, First Served',
    family: 'Basic',
    description: 'The next free car takes the oldest call and completes that trip before accepting another.',
    trade: 'Predictable order, but a lot of seats travel empty.',
  },
  {
    id: 'collective',
    name: 'Collective Control',
    family: 'Directional',
    description:
      'Favors cars already headed toward a pickup in the requested direction. Cars sweep floors before reversing.',
    trade: 'Combines stops along a route. Opposite-direction calls can wait longer.',
  },
  {
    id: 'eta',
    name: 'Estimated Arrival',
    family: 'Predictive',
    description:
      'Projects pickup times from current motion, scheduled stops and door delays. The quickest estimate wins.',
    trade: 'Accounts for busy cars. New calls can change the forecast.',
  },
  {
    id: 'zone',
    name: 'Static Zoning',
    family: 'Sectoring',
    description:
      'Divides the upper floors into fixed bands. Lobby riders use the car for their destination band, others use their origin band.',
    trade: 'Limits overlapping trips. A busy zone can overload one car.',
  },
  {
    id: 'destination',
    name: 'Destination Dispatch',
    family: 'Destination',
    description:
      'Riders enter their destination before boarding. The dispatcher groups riders sharing a pickup or destination while considering arrival time.',
    trade: 'Can cut stops and ride time, sometimes at the cost of a longer wait.',
  },
  {
    id: 'adaptive',
    name: 'Dynamic Zoning',
    family: 'Sectoring',
    description:
      'Gives each car a preferred floor band but sends a neighbor when its predicted pickup is much faster.',
    trade: 'Absorbs bursts of demand, with more travel outside assigned zones.',
  },
  {
    id: 'eco',
    name: 'Energy Aware',
    family: 'Optimization',
    description: 'Weighs estimated wait against extra travel and rewards sharing a planned stop.',
    trade: 'Can reduce car travel while increasing waits. Travel is a proxy for energy use.',
  },
] as const

export type Strategy = (typeof strategies)[number]['id']
export const traffic = {
  mixed: 'Mixed traffic',
  up: 'Morning rush',
  down: 'Evening rush',
  inter: 'Interfloor',
  manual: 'Manual calls',
}
export type Config = {
  floors: number
  cars: number
  rate: number
  capacity: number
  traffic: keyof typeof traffic
}
export type Rider = { id: number; from: number; to: number; time: number }
export const bay = 2.56
export function shaft(i: number, cars: number) {
  return (i - (cars - 1) / 2) * bay
}
export type Walker = {
  id: number
  floor: number
  x: number
  z: number
  dx: number
  dz: number
  distance: number
  phase: 'approach' | 'queue' | 'board' | 'exit' | 'leave'
}
function walk(w: Walker, x: number, z: number) {
  const d = Math.hypot(x - w.x, z - w.z)
  const scale = d > 0 ? Math.min(1, 0.185 / d) : 0
  w.dx = (x - w.x) * scale
  w.dz = (z - w.z) * scale
  w.x += w.dx
  w.z += w.dz
  w.distance += d * scale
  return scale === 1 || d === 0
}
export type Car = {
  floor: number
  start: number
  target: number
  direction: number
  elapsed: number
  duration: number
  doors: number
  boarding: Rider[]
  exiting: Rider[]
  inside: Rider[]
  calls: Rider[]
}
const dwell = 3
const travel = (distance: number) => (distance === 0 ? 0 : 1.3 + distance * 1.55)
const dir = (r: Rider) => Math.sign(r.to - r.from)
// A trapezoidal velocity profile with 1.3 s each for acceleration and braking.
export function carPosition(c: Car, offset = 0) {
  if (!c.duration) return c.floor
  const t = Math.min(1, (c.elapsed + offset) / c.duration)
  if (t === 1) return c.target
  const a = 1.3 / c.duration
  const s = t < a ? (t * t) / (2 * a) : t > 1 - a ? 1 - a - (1 - t) ** 2 / (2 * a) : t - a / 2
  return c.start + ((c.target - c.start) * s) / (1 - a)
}
// Which zone a floor above the lobby belongs to.
export const zoneOf = (floor: number, cfg: Config) => Math.floor(((floor - 1) * cfg.cars) / (cfg.floors - 1))
const floorBand = (r: Rider, cfg: Config) => zoneOf(r.from || r.to, cfg)

// LOOK sweep. An opposite-direction call can extend the sweep to its turnaround floor.
function nextStop(at: number, direction: number, drops: number[], calls: Rider[]) {
  const floors = drops.concat(calls.map((r) => r.from))
  if (!direction) direction = Math.sign(floors[0] - at) || dir(calls[0])
  if (!floors.some((f) => (f - at) * direction > 0)) direction *= -1
  const ahead = (f: number) => (f - at) * direction > 0
  const stops = drops.concat(calls.filter((r) => dir(r) === direction).map((r) => r.from)).filter(ahead)
  if (stops.length) return direction > 0 ? Math.min(...stops) : Math.max(...stops)
  return direction > 0 ? Math.max(...floors) : Math.min(...floors)
}

function estimate(c: Car, r: Rider, capacity: number) {
  let cost = c.doors + c.duration - c.elapsed
  let at = c.target
  let direction = c.direction
  let drops = c.inside.map((p) => p.to)
  let calls = [...c.calls, r]
  // Only onboard destinations are known to conventional hall-call dispatchers.
  for (let i = 0, n = drops.length + calls.length; i <= n; i++) {
    drops = drops.filter((f) => f !== at)
    if (at === r.from && drops.length < capacity) return cost
    if (drops.length < capacity) calls = calls.filter((p) => p.from !== at)
    const next = nextStop(at, direction, drops, drops.length < capacity ? calls : [])
    cost += travel(Math.abs(next - at)) + (i ? dwell : c.duration ? dwell : 0)
    direction = Math.sign(next - at)
    at = next
  }
  return cost
}

// Each part of a dispatcher's score, in seconds or floors. The car with the lowest total wins.
export type Term = { label: string; value: number }
export const total = (terms: Term[]) => terms.reduce((sum, t) => sum + t.value, 0)
function scoreTerms(id: Strategy, c: Car, i: number, r: Rider, cfg: Config): Term[] {
  const distance = Math.abs(r.from - c.floor)
  const load = c.calls.length + c.inside.length
  const zones = Math.abs(floorBand(r, cfg) - i)
  if (id === 'nearest')
    return [
      { label: 'Floors away', value: distance },
      { label: 'Tie-break', value: 0.001 * load },
    ]
  if (id === 'zone') return [{ label: 'Zones away', value: zones }]
  if (id === 'collective') {
    const aligned = c.direction === dir(r) && (r.from - c.floor) * c.direction >= 0
    return [
      { label: 'Floors away', value: distance },
      { label: 'Wrong way', value: c.direction && !aligned ? cfg.floors : 0 },
      { label: 'Riders', value: load * 0.7 },
    ]
  }
  const eta = { label: 'Pickup time', value: estimate(c, r, cfg.capacity) }
  if (id === 'adaptive') return [eta, { label: 'Zones away', value: 7 * zones }]
  const shared = c.calls.some((p) => p.from === r.from && dir(p) === dir(r))
  if (id === 'destination') {
    const destinations = [...c.inside, ...c.calls].map((p) => p.to)
    const detour = Math.min(4, ...destinations.map((f) => Math.abs(f - r.to)))
    return [
      eta,
      { label: 'New stop', value: 2.4 * detour },
      { label: 'Shared pickup', value: shared ? -5 : 0 },
      { label: 'Riders', value: 1.6 * load },
      { label: 'Full car', value: load >= cfg.capacity ? 12 : 0 },
    ]
  }
  if (id === 'eco')
    return [
      eta,
      { label: 'Extra travel', value: 3 * distance },
      { label: 'Planned stop', value: shared || c.inside.some((p) => p.to === r.from) ? -10 : 0 },
    ]
  return [eta, { label: 'Riders', value: load * 0.8 }]
}

export type Sample = {
  time: number
  wait: number
  ride: number
  waiting: number
  served: number
  distance: number
  stops: number
}
export class Bank {
  id: Strategy
  cfg: Config
  cars: Car[]
  queue: Rider[] = []
  walkers = new Map<number, Walker>()
  tracked?: { rider: Rider; boarded?: number; delivered?: number }
  time = 0
  history: Sample[] = []
  boarded = 0
  wait = 0
  journey = 0
  served = 0
  distance = 0
  stops = 0
  constructor(id: Strategy, cfg: Config) {
    this.id = id
    this.cfg = cfg
    this.cars = Array.from({ length: cfg.cars }, (_, i) => {
      const floor = Math.round((i * (cfg.floors - 1)) / (cfg.cars - 1))
      return {
        floor,
        start: floor,
        target: floor,
        direction: 0,
        elapsed: 0,
        duration: 0,
        doors: 0,
        boarding: [],
        exiting: [],
        inside: [],
        calls: [],
      }
    })
    this.history.push(this.sample(0))
  }
  // Round Robin and First Come, First Served pick without scoring, so they return no terms.
  explain(p: Rider): Term[][] {
    if (this.id === 'fcfs' || this.id === 'round') return []
    return this.cars.map((c, i) => scoreTerms(this.id, c, i, p, this.cfg))
  }
  assign(p: Rider) {
    if (this.id === 'fcfs') return void this.queue.push(p)
    let best = Infinity,
      index = p.id % this.cars.length
    this.explain(p).forEach((terms, i) => {
      const s = total(terms)
      if (s < best) {
        best = s
        index = i
      }
    })
    this.cars[index].calls.push(p)
  }
  sample(time: number): Sample {
    return {
      time,
      wait: this.wait / (this.boarded || 1),
      ride: this.journey / (this.served || 1),
      waiting: this.queue.length + this.cars.reduce((n, c) => n + c.calls.length, 0),
      served: this.served,
      distance: this.distance,
      stops: this.stops,
    }
  }
  private walker(r: Rider) {
    let w = this.walkers.get(r.id)
    if (!w) {
      w = {
        id: r.id,
        floor: r.from,
        x: (-bay * this.cfg.cars) / 2 - 2.44,
        z: -1.32,
        dx: 0,
        dz: 0,
        distance: 0,
        phase: 'approach',
      }
      this.walkers.set(r.id, w)
    }
    return w
  }
  private line(riders: Rider[], x: number, assigned: boolean) {
    const count = Array(this.cfg.floors).fill(0)
    for (const r of riders) {
      const k = count[r.from]++
      if (k >= 3 && !this.walkers.has(r.id) && this.tracked?.rider.id !== r.id) continue
      const w = this.walker(r)
      if (w.phase === 'board') continue
      // Arrivals walk down the entrance hall before turning along the landing.
      if (w.phase === 'approach') {
        if (walk(w, w.x, assigned ? 3.22 : 1.5)) w.phase = 'queue'
        continue
      }
      const slot = Math.min(k, 3)
      const dest = x - (slot === 3 ? 1.84 : 0.8)
      const depth = assigned ? 2.34 + Math.min(slot, 2) * 0.61 : 1.54 - slot * 0.65
      walk(w, dest, Math.abs(w.x - dest) > 0.4 && assigned ? 3.22 : depth)
    }
  }
  private transfer(c: Car, x: number) {
    // Reserve places at opening, then account for each individual at the threshold.
    const out = c.exiting[0],
      incoming = c.boarding[0]
    if (c.doors <= 2.3 && out) {
      if (!this.walkers.has(out.id))
        this.walkers.set(out.id, {
          id: out.id,
          floor: c.floor,
          x,
          z: 1.14,
          dx: 0,
          dz: 0,
          distance: 0,
          phase: 'exit',
        })
      const w = this.walkers.get(out.id)!
      if (walk(w, x, 2.4)) {
        c.exiting.shift()
        c.inside = c.inside.filter((r) => r !== out)
        this.served++
        this.journey += this.time - out.time
        if (this.tracked?.rider.id === out.id) this.tracked.delivered = this.time
        w.phase = 'leave'
      }
    } else if (c.doors <= 2.3 && incoming) {
      const w = this.walker(incoming)
      if (w.phase === 'queue' && Math.abs(w.x - x) < 1 && w.z <= 2.52) w.phase = 'board'
      if (w.phase === 'board') {
        if (Math.abs(w.x - x) > 0.01) walk(w, x, 2.38)
        else if (walk(w, x, 1.14)) {
          c.boarding.shift()
          c.calls = c.calls.filter((r) => r !== incoming)
          this.wait += this.time - incoming.time
          this.boarded++
          if (this.tracked?.rider.id === incoming.id) this.tracked.boarded = this.time
          c.inside.push({ ...incoming, time: this.time })
          this.walkers.delete(incoming.id)
        }
      }
    }
    c.doors = Math.max(out || incoming ? 1 : 0, c.doors - 0.1)
  }
  step(time: number) {
    this.time = time
    const edge = (bay * this.cars.length) / 2
    for (const w of this.walkers.values()) {
      if (w.phase !== 'leave') continue
      if (w.x < edge + 2.46) walk(w, edge + 2.5, 2.61)
      else if (walk(w, edge + 2.5, 1.36)) this.walkers.delete(w.id)
    }
    this.line(this.queue, -edge - 0.15, false)
    for (const [i, c] of this.cars.entries()) {
      const x = shaft(i, this.cars.length)
      this.line(c.calls, x, true)
      if (c.duration) {
        c.elapsed = Math.min(c.duration, c.elapsed + 0.1)
        const floor = carPosition(c)
        this.distance += Math.abs(floor - c.floor)
        c.floor = floor
        if (c.elapsed < c.duration) continue
        c.duration = c.elapsed = 0
      }
      if (c.doors > 0) {
        this.transfer(c, x)
        continue
      }
      if (this.queue.length && !c.inside.length && !c.calls.length) c.calls.push(this.queue.shift()!)
      const exits = c.inside.filter((r) => r.to === c.floor)
      const space = this.cfg.capacity - c.inside.length + exits.length
      const here = c.calls.filter((r) => r.from === c.floor)
      // At a turnaround the empty car can accept passengers for the reverse trip.
      if (here.length && exits.length === c.inside.length && !here.some((r) => dir(r) === c.direction)) {
        c.direction = dir(here[0])
      }
      const enters = here.filter((r) => dir(r) === c.direction).slice(0, space)
      if (exits.length || enters.length) {
        this.stops++
        c.exiting = exits
        c.boarding = enters
        // Let matching riders pass anyone queued for the opposite direction.
        if (enters.length) c.calls = [...enters, ...c.calls.filter((r) => !enters.includes(r))]
        c.doors = dwell
        continue
      }
      if (!c.inside.length && !c.calls.length) {
        c.direction = 0
        continue
      }
      c.start = c.floor
      c.target = nextStop(
        c.floor,
        c.direction,
        c.inside.map((r) => r.to),
        space > 0 ? c.calls : [],
      )
      c.direction = Math.sign(c.target - c.start)
      c.duration = travel(Math.abs(c.target - c.start))
    }
  }
}

export class Experiment {
  banks: Bank[]
  ticks = 0
  seed = 2026
  arrivals = 0
  cfg: Config
  constructor(cfg: Config) {
    this.cfg = cfg
    this.banks = strategies.map((a) => new Bank(a.id, cfg))
  }
  random() {
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0
    return this.seed / 4294967296
  }
  get time() {
    return this.ticks / 10
  }
  call(from: number, to: number, manual = true) {
    if (
      !Number.isInteger(from) ||
      !Number.isInteger(to) ||
      from < 0 ||
      to < 0 ||
      from >= this.cfg.floors ||
      to >= this.cfg.floors ||
      from === to
    )
      throw new RangeError('Choose two different floors in the building.')
    const rider = { id: this.arrivals++, from, to, time: this.time }
    for (const b of this.banks) {
      if (manual) b.tracked = { rider }
      b.assign(rider)
    }
    return rider
  }
  advance(ticks: number) {
    const { rate, floors, traffic } = this.cfg
    for (let i = 0; i < ticks; i++) {
      this.ticks++
      if (traffic !== 'manual' && this.random() < rate / 600) {
        let from = Math.floor(this.random() * floors)
        let to = (from + 1 + Math.floor(this.random() * (floors - 1))) % floors
        const upper = 1 + Math.floor(this.random() * (floors - 1))
        const roll = this.random()
        if (roll < (traffic === 'up' ? 0.85 : traffic === 'mixed' ? 0.22 : 0)) {
          from = 0
          to = upper
        } else if (roll < (traffic === 'down' ? 0.85 : traffic === 'mixed' ? 0.44 : 0)) {
          from = upper
          to = 0
        } else if (traffic === 'inter') {
          from = upper
          to = 1 + ((upper + Math.floor(this.random() * (floors - 2))) % (floors - 1))
        }
        this.call(from, to, false)
      }
      for (const b of this.banks) {
        b.step(this.time)
        if (this.ticks % 50 === 0) {
          b.history.push(b.sample(this.time))
          if (b.history.length > 120) b.history.shift()
        }
      }
    }
  }
}
