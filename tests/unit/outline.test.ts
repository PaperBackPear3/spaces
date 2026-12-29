import assert from 'node:assert/strict'
import test from 'node:test'
import type { Theme } from '../../src/ports/theme.ts'
import { Camera } from '../../src/map/camera.ts'
import { contains, reach, trace } from '../../src/map/outline.ts'
import cutouts from '../../src/themes/cutouts.ts'
import { themeOf } from '../../src/themes/engine.ts'
import { shapeOf } from '../../src/themes/hand.ts'
import pastel from '../../src/themes/pastel.ts'

/** A drop, drawn with a finger: nothing round about it. */
const drop = shapeOf(Array.from({ length: 60 }, (_, i) => { const a = (i / 60) * Math.PI * 2; return [200 + Math.cos(a) * 90 * (1 - 0.35 * Math.sin(a)), 200 + Math.sin(a) * 130] }))!
const shapes = { pebble: 1.2, flower: 1.2, cutout: 1.2, square: 1.2, mine: 1.36 }

const seeds = Array.from({ length: 40 }, (_, i) => i * 0.157)

test('outline: what is traced is what is touched', () => {
  const looks = [[themeOf(pastel), 0.8, 1.2], [themeOf(cutouts), 0.8, 1.2], ...Object.entries(shapes).map(([shape, most]) => [themeOf({ ...pastel, shape, radii: drop }), shape === 'mine' ? 0.59 : 0.8, most])] as [Theme, number, number][]
  for (const [look, low, high] of looks) for (const seed of seeds) {
    const { least, most } = reach(look, seed), points: [number, number][] = []
    assert.ok(least > low && most < high, `${look.id.slice(0, 40)} ${seed}: ${least} ${most}`)
    trace(look, seed, 0, 0, 100, 0, (x, y) => points.push([x, y]))
    // half way along each side too: between two points the line must not leave the edge
    for (const [i, [x, y]] of points.entries()) { const [u, v] = points[(i + 1) % points.length]!; for (const [a, b] of [[x, y], [(x + u) / 2, (y + v) / 2]] as const) { assert.ok(contains(look, seed, 100, a * 0.99, b * 0.99)); assert.ok(!contains(look, seed, 100, a * 1.01, b * 1.01)) } }
  }
})

test('camera: it follows the space it is in', () => {
  const c = new Camera(), a = { X: 100, Y: 50, R: 10 }, b = { X: -300, Y: 80, R: 25 }
  Object.assign(c, { W: 400, H: 800, x: 103, y: 48, k: 40 })
  const at = (s: typeof a) => [c.sx(s.X), c.sy(s.Y), s.R * c.k].map((v) => +v.toFixed(6)), before = at(a)
  c.follow(a, b); assert.deepEqual(at(b), before)
  // on its way there: it arrives where the space is now
  c.go({ x: b.X, y: b.Y, k: 20 }); c.follow(b, a); assert.deepEqual({ ...c.aim }, { x: a.X, y: a.Y, k: 50 })
  c.step(performance.now() + 5000); assert.deepEqual(at(a), [200, 400, 500])
})
