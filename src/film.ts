import { Bank, total, type Config, type Rider, type Strategy, type Term } from './simulation.ts'

// Runs one small scenario through the real engine and records it, so the lessons can be paused,
// stepped and replayed. Floors are counted from 0 here, as in the engine; readers see them from 1.
export type Scene = {
  cfg?: Partial<Config>
  cars: { floor: number; inside?: number[]; calls?: [from: number, to: number][] }[]
  calls: { at: number; from: number; to: number }[]
}
export type Trip = Rider & {
  // Riders already on board or assigned when the scene opens are not part of the lesson.
  extra: boolean
  car?: number
  assigned?: number
  boarded?: number
  served?: number
  scores: { terms: Term[]; total: number }[]
}
export type Frame = {
  floor: number
  direction: number
  open: boolean
  inside: number[]
  stops: number[]
}[]
export type Film = {
  id: Strategy
  cfg: Config
  frames: Frame[]
  trips: Trip[]
  distance: number
  stops: number
}
const defaults: Config = { floors: 8, cars: 3, capacity: 8, rate: 0, traffic: 'manual' }
const limit = 3000

export function record(id: Strategy, scene: Scene): Film {
  const cfg = { ...defaults, ...scene.cfg, cars: scene.cars.length }
  const bank = new Bank(id, cfg)
  const trips: Trip[] = []
  const add = (from: number, to: number, time: number, extra: boolean) => {
    // The lesson's own calls take the lowest ids: Round Robin deals cars by id.
    const rider = { id: extra ? 1000 + trips.length : trips.filter((t) => !t.extra).length, from, to, time }
    trips.push({ ...rider, extra, scores: [] })
    return rider
  }
  scene.cars.forEach((car, i) => {
    const c = bank.cars[i]
    c.floor = c.start = c.target = car.floor
    for (const to of car.inside ?? []) c.inside.push(add(car.floor, to, 0, true))
    for (const [from, to] of car.calls ?? []) c.calls.push(add(from, to, 0, true))
  })
  const frames: Frame[] = []
  const shoot = () => {
    const time = frames.length / 10
    for (const trip of trips) {
      const has = (list: Rider[]) => list.some((r) => r.id === trip.id)
      const car = bank.cars.findIndex((c) => has(c.calls) || has(c.inside))
      if (car >= 0 && trip.car === undefined) {
        trip.car = car
        trip.assigned = time
      }
      if (car >= 0 && has(bank.cars[car].inside)) trip.boarded ??= time
      else if (trip.boarded !== undefined) trip.served ??= time
    }
    frames.push(
      bank.cars.map((c) => ({
        floor: c.floor,
        direction: c.direction,
        open: c.doors > 0,
        inside: c.inside.map((r) => r.id),
        stops: [...new Set([...c.inside.map((r) => r.to), ...c.calls.map((r) => r.from)])],
      })),
    )
  }
  shoot()
  const waiting = [...scene.calls]
  while (waiting.length || trips.some((t) => t.served === undefined)) {
    const tick = frames.length
    if (tick > limit) throw new Error(id + ' never finishes this scene')
    while (waiting.length && Math.round(waiting[0].at * 10) <= tick) {
      const { from, to } = waiting.shift()!
      const rider = add(from, to, tick / 10, false)
      const terms = bank.explain(rider)
      trips.at(-1)!.scores = terms.map((t) => ({ terms: t, total: total(t) }))
      bank.assign(rider)
    }
    bank.step(tick / 10)
    shoot()
  }
  // Give the last rider a moment to walk away.
  for (let i = 0; i < 12; i++) {
    bank.step(frames.length / 10)
    shoot()
  }
  return { id, cfg, frames, trips, distance: bank.distance, stops: bank.stops }
}

export const lessonTrips = (film: Film) => film.trips.filter((t) => !t.extra)
const mean = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length
export function summary(film: Film) {
  const trips = lessonTrips(film)
  return {
    wait: mean(trips.map((t) => t.boarded! - t.time)),
    ride: mean(trips.map((t) => t.served! - t.boarded!)),
    distance: film.distance,
    stops: film.stops,
  }
}
