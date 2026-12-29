import assert from 'node:assert/strict'
import { test } from 'node:test'
import { arrange } from '../../src/map/arrange.ts'

const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, `${a} is not ${b}`)

test('arrange: things from the same place stay as they were to each other', () => {
  const [a, b] = arrange([{ x: 1, y: 1, w: 1, h: 1 }, { x: 4, y: 1, w: 1, h: 1 }], true, 2) as [{ x: number; y: number; w: number }, { x: number; y: number; w: number }]
  near(b.x - a.x, 6); near(a.y, b.y); near(a.w, 2); near(a.x + b.x, 0)
})

test('arrange: things from different places do not cover each other', () => {
  const l = arrange(Array.from({ length: 7 }, (_, i) => ({ x: 0, y: 0, w: 1 + i, h: 2 + i })), false, 1)
  for (const [i, a] of l.entries()) for (const b of l.slice(i + 1)) assert.ok(Math.abs(a.x - b.x) >= 1 || Math.abs(a.y - b.y) >= 1)
})

test('arrange: they fit where they go', () => {
  for (const kept of [true, false]) for (const p of arrange([{ x: 0, y: 0, w: 3, h: 1 }, { x: 9, y: 4, w: 1, h: 3 }, { x: -5, y: 2, w: 2, h: 2 }], kept, 5, 0.7)) assert.ok(Math.hypot(p.x, p.y) + p.w / 2 < 0.8)
  assert.deepEqual(arrange([], true, 1), [])
})
