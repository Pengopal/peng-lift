// Measures every algorithm on the same passengers and writes src/benchmark.json for the lessons.
import { writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { Experiment } from '../src/simulation.ts'

export const setup = { floors: 8, cars: 3, capacity: 8, rate: 24, minutes: 20, seeds: [2026, 7, 91] }

export function benchmark() {
  const { minutes, seeds, ...building } = setup
  const results = {}
  for (const traffic of ['mixed', 'up', 'down', 'inter']) {
    const sums = {}
    for (const seed of seeds) {
      const e = new Experiment({ ...building, traffic })
      e.seed = seed
      e.advance(minutes * 600)
      // Stop arrivals and let everyone finish, so nobody still queueing is left out of the averages.
      e.cfg.rate = 0
      while (e.banks.some((b) => b.served < e.arrivals)) e.advance(100)
      for (const b of e.banks) {
        const s = (sums[b.id] ??= { riders: 0, wait: 0, ride: 0, distance: 0 })
        s.riders += b.served
        s.wait += b.wait
        s.ride += b.journey
        s.distance += b.distance
      }
    }
    results[traffic] = Object.fromEntries(
      Object.entries(sums).map(([id, s]) => [
        id,
        Object.fromEntries(
          ['wait', 'ride', 'distance'].map((k) => [k, Number((s[k] / s.riders).toFixed(1))]),
        ),
      ]),
    )
  }
  return { setup, results }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href)
  writeFileSync('src/benchmark.json', JSON.stringify(benchmark(), null, 2) + '\n')
