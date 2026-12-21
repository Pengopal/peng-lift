import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { benchmark } from '../scripts/benchmark.mjs'
import { lessons, prepare, when } from '../src/lessons.ts'
import { missing, resolve, routes } from '../src/routes.ts'
import { strategies } from '../src/simulation.ts'
import { drawFrame } from '../src/stage.ts'

const saved = JSON.parse(readFileSync('src/benchmark.json', 'utf8'))
const ids = strategies.map((s) => s.id)
const ranking = (pattern, metric) =>
  Object.entries(saved.results[pattern])
    .sort((a, b) => a[1][metric] - b[1][metric])
    .map(([id]) => id)

// The captions say which car wins each call, so a change to a dispatcher must fail here first.
const chosen = {
  nearest: [1],
  round: [1, 2, 3],
  fcfs: [1, 2, 1, 2],
  collective: [1, 2],
  eta: [2],
  zone: [1, 1, 1],
  destination: [1, 1, 1, 2, 1, 2],
  adaptive: [1, 2, 1],
  eco: [1],
}
for (const id of ids)
  test(id + ' lesson matches what the engine does', () => {
    const { film, steps } = prepare(id)
    const trips = film.trips.filter((t) => !t.extra)
    assert.deepEqual(
      trips.map((t) => t.car + 1),
      chosen[id],
    )
    let time = 0
    for (const step of steps) {
      const end = when(film, step.until)
      assert.ok(end >= time, 'steps run forward: ' + step.text)
      assert.doesNotMatch(step.text, /NaN|undefined|null/)
      if (step.decide !== undefined) assert.equal(end, trips[step.decide].time)
      time = end
      assert.doesNotMatch(drawFrame(film, end, { decide: step.decide }), /NaN|undefined/)
    }
  })
test('Lessons only claim an improvement the engine shows', () => {
  const wait = (id, other = id) => prepare(id).under(other).wait
  const travel = (id, other = id) => prepare(id).under(other).distance
  assert.ok(wait('nearest') > wait('nearest', 'eta'))
  assert.ok(travel('round') > travel('round', 'nearest'))
  assert.ok(wait('fcfs') > wait('fcfs', 'collective'))
  assert.ok(wait('collective') < wait('collective', 'nearest'))
  assert.ok(wait('eta') < wait('eta', 'nearest'))
  assert.ok(wait('zone') > wait('zone', 'adaptive'))
  assert.ok(travel('destination') < travel('destination', 'eta'))
  assert.ok(wait('eco') > wait('eco', 'eta') && travel('eco') < travel('eco', 'eta'))
})
test('The published results are current', () => assert.deepEqual(saved, benchmark()))
test('Findings match the published results', () => {
  for (const pattern of ['mixed', 'down', 'inter']) {
    assert.equal(ranking(pattern, 'wait')[0], 'destination')
    assert.ok(ranking(pattern, 'wait').slice(1, 3).includes('eta'))
  }
  assert.deepEqual(ranking('up', 'wait').slice(0, 3), ['zone', 'destination', 'adaptive'])
  assert.equal(ranking('up', 'wait')[7], 'eco')
  assert.equal(ranking('inter', 'wait')[7], 'zone')
  assert.equal(ranking('mixed', 'distance')[0], 'eco')
  for (const pattern of Object.keys(saved.results)) {
    assert.equal(ranking(pattern, 'wait')[8], 'fcfs')
    assert.equal(ranking(pattern, 'ride')[0], 'fcfs')
    assert.ok(saved.results[pattern].round.wait < saved.results[pattern].nearest.wait)
  }
})
test('Every algorithm has its own address and unknown ones are not found', () => {
  assert.equal(routes.length, 3 + ids.length)
  assert.equal(new Set(routes.map((r) => r.path)).size, routes.length)
  assert.deepEqual(Object.keys(lessons).sort(), [...ids].sort())
  assert.equal(resolve('/algorithms/nearest-car').id, 'nearest')
  assert.equal(resolve('/compare/').page, 'compare')
  for (const path of [
    '/nope',
    '/algorithms/nope',
    '/algorithms/nearest-car/x',
    '/__proto__',
    '/Compare',
    '/PengLift',
  ])
    assert.equal(resolve(path), missing)
})
