import assert from 'node:assert/strict'
import test from 'node:test'
import { Camera } from '../../src/map/camera.ts'
import type { Rect } from '../../src/map/pack.ts'
import { frames, inner, MOST, TITLE } from '../../src/ui/frames.ts'

const SCREENS = [[320, 568], [360, 640], [390, 844], [844, 390], [673, 841], [780, 860], [860, 780], [1024, 1366], [1366, 1024], [1440, 900]] as const
const apart = (a: Rect, b: Rect): boolean => a.x + a.w <= b.x + 0.01 || b.x + b.w <= a.x + 0.01 || a.y + a.h <= b.y + 0.01 || b.y + b.h <= a.y + 0.01
const each = (f: (a: Rect, n: number, l: Rect[], used: number, corner: { x: number; y: number }) => void): void => {
  for (const [W, H] of SCREENS) for (let n = 1; n <= MOST; n++) for (let used = 0; used < n; used++) { const a = { x: 4, y: 8, w: W - 8, h: H - 8 - (W < 700 ? 142 : 92) }, corner = { x: W - 132, y: 66 }; f(a, n, frames(n, used, a, corner), used, corner) }
}

test('panes: they share all of the room, and none is over another', () => {
  each((a, n, l, used, corner) => {
    const why = `${a.w}x${a.h}, ${n}, ${used}`; assert.equal(l.length, n)
    const low = Math.min(...l.map((r) => r.y)); assert.ok(low === a.y || low === corner.y, why)
    assert.ok(Math.abs(l.reduce((t, r) => t + r.w * r.h, 0) - a.w * (a.h + a.y - low)) < 1, `${why}: all of it`)
    l.forEach((r, i) => { assert.ok(r.x >= a.x - 0.01 && r.x + r.w <= a.x + a.w + 0.01 && r.y + r.h <= a.y + a.h + 0.01, why); l.slice(i + 1).forEach((q) => assert.ok(apart(r, q), `${why}: apart`)) })
  })
})

test('panes: the one in use is the biggest, and nobody changes place', () => {
  each((a, n, l, used, corner) => {
    const size = l.map((r) => r.w * r.h); size.forEach((s, i) => assert.ok(i === used || s < size[used]! + 0.01, `${a.w}x${a.h}, ${n}, ${used}`))
    // of any two, one is always on the same side of the other
    const all = l.map((_, k) => frames(n, k, a, corner)), sides = (m: Rect[], i: number, j: number): boolean[] => [m[i]!.x + m[i]!.w <= m[j]!.x + 0.01, m[j]!.x + m[j]!.w <= m[i]!.x + 0.01, m[i]!.y + m[i]!.h <= m[j]!.y + 0.01, m[j]!.y + m[j]!.h <= m[i]!.y + 0.01]
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) assert.ok([0, 1, 2, 3].some((q) => all.every((m) => sides(m, i, j)[q])), `${a.w}x${a.h}, ${n}: ${i} and ${j}`)
  })
})

test('panes: a title is never under the buttons at the top', () => {
  each((a, n, l, used, corner) => { for (const r of l) assert.ok(r.y >= corner.y || corner.x - r.x >= Math.min(170, r.w) - 0.01, `${a.w}x${a.h}, ${n}, ${used}`); for (const r of l) assert.ok(Math.abs(inner(r).y - r.y - TITLE) < 1e-9) })
})

const pane = (): Camera => { const c = new Camera(); Object.assign(c, { L: 200, T: 300, W: 180, H: 260 }); c.whole = { x: 50, y: -20, k: 0.5 }; c.jump(c.whole); return c }
test('panes: a point of the screen and the one of the map, wherever the pane is', () => {
  const c = pane(); assert.equal(c.sx(c.x), 290); assert.equal(c.sy(c.y), 430); assert.ok(Math.abs(c.wx(c.sx(12)) - 12) < 1e-9 && Math.abs(c.wy(c.sy(-7)) + 7) < 1e-9)
  assert.ok(c.has(200, 300) && !c.has(199, 300) && !c.has(380, 300)); assert.ok(c.misses(0, 0, 199, 299) && !c.misses(0, 0, 201, 301))
  c.zoom(2, 210, 310); const x = c.wx(210); c.zoom(1.5, 210, 310); assert.ok(Math.abs(c.wx(210) - x) < 1e-6, 'what is under the finger stays there')
})

test('panes: going away stops where all of the place is seen', () => {
  const c = pane(), { whole } = c; assert.ok(c.resting)
  for (let i = 0; i < 40; i++) c.zoom(0.8, 290, 430); assert.ok(c.k >= whole!.k * 0.9 - 1e-9, 'a little further, as something soft')
  assert.equal(c.held(c).k, whole!.k); assert.deepEqual(c.held({ x: 9000, y: -9000, k: 0.5 }), whole)
  // nearer, one can get to every corner of it, and not much past
  const k = 2, far = c.held({ x: 9000, y: 9000, k }), edge = { x: whole!.x + 90 / 0.5, y: whole!.y + 130 / 0.5 }
  assert.ok(far.x + 90 / k >= edge.x && far.y + 130 / k >= edge.y); assert.ok(far.x < edge.x && far.y < edge.y)
  c.whole = null; assert.ok(!c.resting); assert.deepEqual(c.held({ x: 9000, y: 9000, k: 0.1 }), { x: 9000, y: 9000, k: 0.1 })
})

test('panes: who sees all of it goes on seeing all of it', () => {
  const c = pane(); c.whole = { x: 80, y: 0, k: 0.3 }; assert.ok(c.resting); c.back(); assert.deepEqual({ ...c.aim }, { ...c.whole }); assert.ok(c.resting)
  // who has got nearer is left there
  const n = pane(); n.zoom(3, 290, 430); assert.ok(!n.resting); const was = { x: n.x, y: n.y, k: n.k }; n.whole = { x: 50, y: -20, k: 0.4 }; n.back(); assert.deepEqual({ x: n.aim.x, y: n.aim.y, k: n.aim.k }, was)
})
