import assert from 'node:assert/strict'
import test from 'node:test'
import type { Doc } from '../../src/core/document.ts'
import { between, keyOf, pinsOf, readPoses } from '../../src/map/pins.ts'
import { dropOn, nearest, REST, row, SWOLLEN, type Growth } from '../../src/ui/row.ts'

const doc = (objects: Record<string, Record<string, unknown>>): Doc => ({ format: 1, id: 'map', objects: Object.fromEntries(Object.entries(objects).map(([id, o]) => [id, Object.fromEntries(Object.entries(o).map(([k, v]) => [k, [v, '000000001-0000-test']]))])) }) as unknown as Doc
const still: Growth = { p: 0, swell: 0, x: null, from: null, finger: true, slim: 0 }

test('pins: read from the map, in order, whatever is written there', () => {
  const map = doc({ pin_b: { type: 'pin', doc: 'b', order: 2 }, pin_a: { type: 'pin', doc: 'b', order: 1 }, pin_c: { type: 'pin', doc: 'c', order: null }, pin_d: { type: 'pin', order: 1 }, pin_e: { type: 'note', doc: 'e', order: 1 }, pin_f: { type: 'pin', doc: 'f', order: 'x' }, a: { type: 'place', x: 0 } })
  assert.deepEqual(pinsOf(map).map((p) => [keyOf(p.id), p.doc]), [['pin_a', 'b'], ['pin_b', 'b']]); assert.deepEqual(pinsOf(undefined), [])
})

test('pins: a place between two of them, before the first and after the last', () => {
  const l = [1, 2, 3].map((order) => ({ id: `${order}`, doc: 'd', order }))
  for (let at = 0; at <= 3; at++) for (const n of [1, 2, 4]) { const o = between(l, at, n); assert.equal(o.length, n); assert.deepEqual([...o].sort((a, b) => a - b), o); assert.ok(o.every((v) => v > (l[at - 1]?.order ?? -Infinity) && v < (l[at]?.order ?? Infinity)), `${at}, ${n}: ${o}`) }
  assert.equal(between([], 0, 3).length, 3)
})

test('pins: where I was is forgotten rather than wrong', () => {
  assert.equal(readPoses('rubbish').size, 0); assert.equal(readPoses(null).size, 0); assert.equal(readPoses('[1,null]').size, 0)
  assert.deepEqual([...readPoses('{"a":{"in":"b","x":1,"y":2,"k":1},"c":{"in":"b","x":null,"y":2,"k":1},"d":{"in":"b","x":1,"y":2,"k":0},"e":null}').keys()], ['a'])
})

test('pins: the row fits, none over another, and a finger can hit each one', () => {
  for (const W of [320, 360, 390, 673, 1440]) for (let n = 1; n <= 5; n++) for (const finger of [true, false]) for (const p of [0, 0.3, 1]) for (const slim of finger ? [0, 1] : [0]) for (const x of [null, W / 2 - 80, W / 2, W / 2 + 40]) {
    const r = row(n, W, 700, { p, swell: x === null ? 0 : 1, x, from: x, finger, slim })
    if (x === null) assert.ok(r.left >= 0 && r.right <= W, `${W}, ${n}: ${r.left} ${r.right}`)
    r.forEach((s, i) => { assert.ok(s.r * 2 <= SWOLLEN + 0.01); const k = r[i + 1]; if (k) assert.ok(k.x - k.r - (s.x + s.r) > 2, 'apart'); assert.ok(Math.abs(s.y + s.r - 700) < 0.01, 'on the same line') })
    if (finger) assert.ok(r.every((s) => s.w >= 43.9), 'as wide as a finger'); if (!p) assert.ok(r.every((s) => s.r * 2 === REST[finger ? 'finger' : 'mouse']))
  }
})

test('pins: while it grows, what is under the pointer stays there', () => {
  for (const W of [390, 1440]) for (let n = 2; n <= 5; n++) {
    const rest = row(n, W, 700, { ...still, finger: false })
    for (const [i, s] of rest.entries()) for (const x of [s.x - 6, s.x, s.x + 6]) for (const p of [0.2, 0.6, 1]) for (const swell of [0, 0.5, 1]) {
      const r = row(n, W, 700, { ...still, finger: false, p, swell, x, from: x }); if (W < 600 && (r.left < 5 || r.right > W - 5)) continue
      assert.equal(nearest(r, x), i, `${n} of them, over ${i}`); assert.ok(Math.abs(r[i]!.x - x) < r[i]!.r)
    }
  }
})

test('pins: over a circle or between two', () => {
  const r = row(3, 390, 700, { ...still, p: 1 })
  r.forEach((s, i) => { assert.deepEqual(dropOn(r, s.x + 5), { on: i }); assert.deepEqual(dropOn(r, s.x - s.w / 2 + 1), { at: i }); assert.deepEqual(dropOn(r, s.x + s.w / 2 - 1), { at: i + 1 }) })
  assert.deepEqual(dropOn(row(0, 390, 700, still), 100), { at: 0 })
})
