import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Experiment, Bank, traffic } from '../src/simulation.ts'
const base = { floors: 8, cars: 3, rate: 24, capacity: 8, traffic: 'mixed' }
test('Manual calls cross open doors, track both times and clear the landing', () => {
  const e = new Experiment({ ...base, traffic: 'manual' })
  e.advance(300)
  assert.equal(e.arrivals, 0)
  assert.throws(() => e.call(0, 0), RangeError)
  assert.throws(() => e.call(0, 8), RangeError)
  const rider = e.call(0, 7)
  const seen = new Set()
  for (let k = 0; k < 450; k++) {
    e.advance(1)
    const b = e.banks[0],
      w = b.walkers.get(rider.id)
    if (!w) continue
    seen.add(w.phase)
    if (w.phase === 'exit' || w.phase === 'board') {
      const car = b.cars[0]
      assert.equal(car.duration, 0)
      assert.ok(car.doors >= 1 && car.doors <= 2.3)
      assert.equal(b.served, 0)
      assert.equal(b.boarded, w.phase === 'board' ? 0 : 1)
    }
  }
  assert.deepEqual([...seen], ['approach', 'queue', 'board', 'exit', 'leave'])
  for (const b of e.banks) {
    assert.equal(b.walkers.size, 0)
    assert.equal(b.served, 1)
    assert.equal(b.wait, b.tracked.boarded - rider.time)
    assert.equal(b.journey, b.tracked.delivered - b.tracked.boarded)
  }
})
test('A full car lets its passenger out before taking a waiting rider', () => {
  const b = new Bank('nearest', { ...base, capacity: 1 })
  const car = b.cars[0]
  car.inside.push({ from: 2, to: 0, id: 9, time: 0 })
  car.calls.push({ from: 0, to: 3, id: 10, time: 0 })
  for (let k = 1; k <= 300; k++) {
    b.step(k / 10)
    if (b.walkers.get(10)?.phase === 'board') assert.equal(b.served, 1)
    assert.ok(car.inside.length <= 1)
  }
  assert.equal(b.served, 2)
})

test('Switching playback speed preserves every sample and trip', () => {
  const a = new Experiment(base),
    b = new Experiment(base)
  a.advance(900)
  for (let i = 0; i < 90; i++) b.advance(10)
  assert.deepEqual(a, b)
  assert.equal(a.banks.length, 9)
  assert.equal(a.banks[0].history[0].time, 0)
})
test('Riders traveling in opposite directions board separate sweeps', () => {
  const b = new Bank('collective', base)
  b.cars[0].calls.push({ from: 2, to: 0, time: 0, id: 1 }, { from: 2, to: 5, time: 0, id: 2 })
  for (let i = 1; i <= 600; i++) {
    b.step(i / 10)
    assert.ok(b.cars[0].inside.length <= 1)
  }
  assert.equal(b.served, 2)
})
for (const mode of Object.keys(traffic))
  test(mode + ' traffic maintains capacity and passenger counts', () => {
    const e = new Experiment({ ...base, traffic: mode, rate: 48, capacity: 3 })
    for (let k = 0; k < 180; k++) {
      e.advance(10)
      for (const b of e.banks) {
        const sample = b.sample(e.time)
        assert.equal(sample.waiting + b.boarded, e.arrivals)
        assert.equal(b.cars.reduce((sum, c) => sum + c.inside.length, 0) + b.served, b.boarded)
        for (const c of b.cars) {
          assert.ok(c.floor >= 0 && c.floor < e.cfg.floors)
          assert.ok(c.inside.length <= e.cfg.capacity)
          if (c.doors) assert.ok(Number.isInteger(c.floor))
          for (const r of c.inside) {
            if (c.duration) assert.equal(Math.sign(r.to - c.start), c.direction)
            if (mode === 'inter') assert.ok(r.from > 0 && r.to > 0)
          }
        }
      }
    }
    e.cfg.rate = 0
    e.advance(20000)
    for (const b of e.banks) assert.equal(b.served, e.arrivals, b.id + ' should finish every trip')
  })
