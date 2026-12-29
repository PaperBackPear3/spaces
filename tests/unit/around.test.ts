import assert from 'node:assert/strict'
import test from 'node:test'
import { HANDLE, SIZE, around, corner, grid } from '../../src/ui/around.ts'
import { Throw } from '../../src/map/throw.ts'

test('around: whatever the thing and the screen, the buttons are on screen and apart', () => {
  for (const [W, H] of [[320, 568], [390, 844], [780, 860], [1440, 900]] as const)
    for (const size of [20, 90, 180, 400, 2000]) for (const tall of [0.3, 1, 2]) for (let x = -50; x <= W + 50; x += 37) for (let y = -50; y <= H + 50; y += 41) for (const n of [1, 2, 3, 4]) {
      const p = around(n, { x, y, w: size, h: size * tall }, W, H)
      const c = corner({ x, y, w: size, h: size * tall }, p, W, H)
      assert.ok(c.x - HANDLE / 2 >= 0 && c.x + HANDLE / 2 <= W && c.y - HANDLE / 2 >= 70 && c.y + HANDLE / 2 <= H - 80, `handle ${W}x${H} ${size} ${x},${y}`)
      for (const [i, a] of p.entries()) {
        assert.ok(Math.hypot(a.x - c.x, a.y - c.y) >= (SIZE + HANDLE) / 2 - 1e-6, `under the handle ${W}x${H} ${size}*${tall} ${x},${y} ${n}`)
        assert.ok(a.x - SIZE / 2 >= 0 && a.x + SIZE / 2 <= W && a.y - SIZE / 2 >= 70 && a.y + SIZE / 2 <= H - 80, `${W}x${H} ${size} ${x},${y}`)
        for (const b of p.slice(i + 1)) assert.ok(Math.hypot(a.x - b.x, a.y - b.y) >= SIZE)
      }
    }
})

test('around: the menu too, out of any point of any screen', () => {
  for (const [W, H] of [[320, 568], [390, 844], [844, 390], [780, 860], [1440, 900]] as const) for (const n of [1, 4, 9, 11]) for (let x = 0; x <= W; x += 31) for (let y = 0; y <= H; y += 29) {
    const p = grid(n, { x, y }, W, H)
    assert.equal(p.length, n)
    for (const [i, a] of p.entries()) {
      assert.ok(a.x - SIZE / 2 >= 0 && a.x + SIZE / 2 <= W && a.y - SIZE / 2 >= 70 && a.y + SIZE / 2 <= H - 80, `${W}x${H} ${n} ${x},${y}`)
      for (const b of p.slice(i + 1)) assert.ok(Math.hypot(a.x - b.x, a.y - b.y) >= SIZE)
    }
  }
})

test('around: with room to spare they do not cover the middle of the thing', () => {
  for (const w of [60, 120, 240]) for (const p of around(3, { x: 400, y: 420, w, h: w }, 800, 900)) assert.ok(Math.hypot(p.x - 400, p.y - 420) > SIZE / 2 + w / 4)
})

const gone = (points: [number, number, number][], end?: [number, number, number]) => {
  const t = new Throw(); for (const p of points) t.move(...p)
  return t.away(...(end ?? points.at(-1)!), 400, 800)
}
test('throw: fast and towards the outside', () => { assert.ok(gone([[200, 400, 0], [240, 380, 16], [290, 360, 32], [340, 340, 48]])) })
test('throw: not when it slows down before letting go', () => { assert.equal(gone([[100, 400, 0], [300, 400, 40], [380, 400, 80]], [380, 400, 300]), null) })
test('throw: not when it is fast but stays inside', () => { assert.equal(gone([[40, 400, 0], [60, 400, 16], [80, 400, 32]]), null) })
test('throw: not when it only moves slowly near the edge', () => { assert.equal(gone([[370, 400, 0], [380, 400, 40], [390, 400, 80]]), null) })
test('throw: carried out of the window counts, even slowly', () => { assert.ok(gone([[390, 400, 0], [404, 400, 80]])) })
