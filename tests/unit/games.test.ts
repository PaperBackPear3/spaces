import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Json } from '../../src/core/document.ts'
import connect4 from '../../src/games/connect4.ts'
import dots from '../../src/games/dots.ts'
import tictactoe from '../../src/games/tictactoe.ts'
import type { Game, Player } from '../../src/ports/game.ts'
import type { Palette } from '../../src/ports/theme.ts'

const P: Palette = { ink: 'ink', muted: 'muted', paper: 'paper', line: 'line', players: ['first', 'second'], highlight: 'highlight', chosen: '', crayons: [], sheets: [] }
const COLORS = new Set([P.ink, P.muted, P.paper, P.line, ...P.players, P.highlight])

/** A fake canvas that complains about broken numbers, drawing outside the board and handwritten colours. */
function canvas(w: number, h: number): { c: CanvasRenderingContext2D; used: Set<string> } {
  const used = new Set<string>()
  const point = (x: number, y: number) => assert.ok(x >= 0 && x <= w + 1e-6 && y >= 0 && y <= h + 1e-6, `outside the board: ${x}, ${y}`)
  const color = (v: string) => { assert.ok(COLORS.has(v), `handwritten colour: ${v}`); used.add(v) }
  const c = {
    lineCap: '', lineWidth: 1,
    set fillStyle(v: string) { color(v) },
    set strokeStyle(v: string) { color(v) },
    beginPath() {}, fill() {}, stroke() {},
    moveTo: point, lineTo: point,
    arc(x: number, y: number, r: number) { assert.ok(r > 0); point(x - r, y - r); point(x + r, y + r) },
    roundRect(x: number, y: number, a: number, b: number) { point(x, y); point(x + a, y + b) },
    fillRect(x: number, y: number, a: number, b: number) { point(x, y); point(x + a, y + b) },
  }
  return { c: c as unknown as CanvasRenderingContext2D, used }
}

// always the same random numbers, so a failure can be reproduced
let seed = 1
const random = (n: number): number => (seed = seed * 48271 % 2147483647) % n

const GARBAGE: Json[] = [null, true, false, '', '0', '3', -1, .5, 1.5, 99, 1e9, NaN, Infinity, [], [0], {}, { m: 0 }]

interface Case { game: Game<any>; max: number; alternates: boolean }
const GAMES: Case[] = [
  { game: tictactoe, max: 9, alternates: true },
  { game: connect4, max: 42, alternates: true },
  { game: dots, max: 24, alternates: false },
]

/** A whole match played by tapping at random. */
function randomMatch(g: Game<any>, max: number): number[] {
  const moves: number[] = []
  let s = g.play(moves)
  for (let taps = 0; !g.result(s); taps++) {
    assert.ok(taps < 5000, 'the match never ends')
    const m = g.hit(s, random(1001) / 1000, random(1001) / 1000 * g.ratio)
    if (m === null) continue
    moves.push(m as number)
    const next = g.play(moves)
    assert.notDeepEqual(next, s, `move ${String(m)} was not accepted`)
    s = next
    assert.ok(moves.length <= max, 'too many moves')
  }
  return moves
}

for (const { game: g, max, alternates } of GAMES) {
  test(`${g.id}: at the start the first player moves and it is not over`, () => {
    const s = g.play([])
    assert.equal(g.result(s), null)
    assert.equal(g.turn(s), 0)
    assert.ok(g.ratio > 0)
  })

  test(`${g.id}: on an empty board a tap anywhere plays`, () => {
    const s = g.play([])
    for (let u = 0; u <= 20; u++) for (let v = 0; v <= 20; v++) assert.notEqual(g.hit(s, u / 20, v / 20 * g.ratio), null)
  })

  test(`${g.id}: random matches always end, and invalid moves are skipped`, () => {
    for (let n = 0; n < 1000; n++) {
      const moves = randomMatch(g, max), end = g.play(moves)
      if (alternates) for (let k = 0; k < moves.length; k++) assert.equal(g.turn(g.play(moves.slice(0, k))), k % 2)
      assert.deepEqual(g.play(moves), end)
      const dirty: Json[] = moves.flatMap((m) => [GARBAGE[random(GARBAGE.length)]!, m, GARBAGE[random(GARBAGE.length)]!])
      assert.deepEqual(g.play(dirty), end)
      assert.deepEqual(g.play([...moves, ...Array.from({ length: max }, (_, i) => i)]), end, 'no more moves after the end')
      assert.equal(g.hit(end, random(100) / 100, random(100) / 100 * g.ratio), null)
    }
    assert.deepEqual(g.play(GARBAGE), g.play([]))
  })

  test(`${g.id}: draws small and large, from start to end`, () => {
    for (let n = 0; n < 50; n++) {
      const moves = randomMatch(g, max)
      for (const w of [40, 130, 900]) for (const k of [0, moves.length >> 1, moves.length]) {
        const s = g.play(moves.slice(0, k)), { c, used } = canvas(w, w * g.ratio)
        g.draw(c, s, w, P)
        const r = g.result(s)
        assert.equal(used.has(P.highlight), r !== null && r.winner !== null, 'only a win is highlighted')
      }
    }
  })

  test(`${g.id}: is fast`, () => {
    const moves = randomMatch(g, max), noop = () => {}
    const c = { beginPath: noop, fill: noop, stroke: noop, moveTo: noop, lineTo: noop, arc: noop, roundRect: noop, fillRect: noop } as unknown as CanvasRenderingContext2D
    const start = performance.now()
    for (let n = 0; n < 2000; n++) g.draw(c, g.play(moves), 300, P)
    const average = (performance.now() - start) / 2000
    assert.ok(average < .5, `${average} ms`)
  })
}

test('tictactoe: all eight lines win, for both players', () => {
  for (const l of [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]]) {
    const off = [0, 1, 2, 3, 4, 5, 6, 7, 8].filter((i) => !l.includes(i))
    const first = tictactoe.play([l[0]!, off[0]!, l[1]!, off[1]!, l[2]!])
    assert.deepEqual(tictactoe.result(first), { winner: 0 })
    assert.deepEqual(first.line, l)
    // the first player places three marks that are not in a row
    const others = off.flatMap((a, i) => off.slice(i + 1).flatMap((b, j) => off.slice(i + j + 2).map((d) => [a, b, d])))
      .find((x) => tictactoe.result(tictactoe.play([x[0]!, l[0]!, x[1]!, l[1]!, x[2]!])) === null)!
    const second = tictactoe.play([others[0]!, l[0]!, others[1]!, l[1]!, others[2]!, l[2]!])
    assert.deepEqual(tictactoe.result(second), { winner: 1 })
    assert.deepEqual(second.line, l)
  }
})

test('tictactoe: a draw, and a win on the last cell', () => {
  assert.deepEqual(tictactoe.result(tictactoe.play([0, 1, 2, 4, 3, 5, 7, 6, 8])), { winner: null })
  assert.deepEqual(tictactoe.result(tictactoe.play([0, 1, 2, 3, 4, 5, 7, 6, 8])), { winner: 0 })
})

test('connect4: the four directions', () => {
  const cases: [string, number[], number[], Player][] = [
    ['horizontal', [0, 0, 1, 1, 2, 2, 3], [0, 1, 2, 3], 0],
    ['horizontal closed in the middle', [0, 0, 1, 1, 3, 3, 2], [0, 1, 2, 3], 0],
    ['vertical', [6, 0, 5, 0, 6, 0, 5, 0], [0, 7, 14, 21], 1],
    ['rising', [0, 1, 1, 2, 2, 3, 2, 3, 3, 6, 3], [0, 8, 16, 24], 0],
    ['falling', [6, 5, 5, 4, 4, 3, 4, 3, 3, 0, 3], [6, 12, 18, 24], 0],
  ]
  for (const [name, moves, line, winner] of cases) {
    assert.equal(connect4.result(connect4.play(moves.slice(0, -1))), null, name)
    const s = connect4.play(moves)
    assert.deepEqual(connect4.result(s), { winner }, name)
    assert.deepEqual([...s.line!].sort((a, b) => a - b), line, name)
  }
})

test('connect4: a line does not wrap around the edge', () => {
  // 5 and 6 at the bottom, 0 and 1 one floor up: consecutive numbers, but not in a row
  const s = connect4.play([5, 0, 6, 1, 0, 3, 1])
  assert.deepEqual([5, 6, 7, 8].map((i) => s.cells[i]), [0, 0, 0, 0])
  assert.equal(connect4.result(s), null)
})

test('connect4: full column, tap on a column, draw', () => {
  const s = connect4.play([2, 2, 2, 2, 2, 2])
  assert.deepEqual(connect4.play([2, 2, 2, 2, 2, 2, 2]), s)
  const g: Game<any> = connect4
  for (const v of [0, .4, g.ratio]) {
    assert.equal(g.hit(s, 2.5 / 7, v), null)
    for (const k of [0, 1, 3, 4, 5, 6]) assert.equal(g.hit(s, (k + .5) / 7, v), k)
  }
  const draw = [0, 1, 0, 1, 0, 1, 1, 0, 1, 0, 1, 0, 2, 3, 2, 3, 2, 3, 3, 2, 3, 2, 3, 2, 4, 5, 4, 5, 4, 5, 5, 4, 5, 4, 5, 4, 6, 6, 6, 6, 6, 6]
  assert.equal(connect4.result(connect4.play(draw.slice(0, -1))), null)
  assert.deepEqual(connect4.result(connect4.play(draw)), { winner: null })
})

test('dots: who closes a box plays again', () => {
  // the four edges of the first box: top 0, bottom 3, left 12, right 13
  assert.equal(dots.turn(dots.play([0, 3, 12])), 1)
  const s = dots.play([0, 3, 12, 13])
  assert.equal(dots.turn(s), 1)
  assert.equal(s.boxes[0], 1)
  assert.deepEqual(s.score, [0, 1])
  assert.equal(dots.turn(dots.play([0, 3, 12, 13, 1])), 0)
})

test('dots: one edge can close two boxes', () => {
  // all the edges of the first two boxes, the shared one last
  const s = dots.play([0, 3, 12, 1, 4, 14, 13])
  assert.deepEqual(s.score, [2, 0])
  assert.equal(dots.turn(s), 0)
})

test('dots: the final score adds up', () => {
  let first = 0
  for (let n = 0; n < 500; n++) {
    const s = dots.play(randomMatch(dots, 24)), [a, b] = s.score
    assert.equal(a + b, 9)
    assert.deepEqual([a, b], [0, 1].map((who) => s.boxes.filter((q) => q === who).length))
    assert.deepEqual(dots.result(s), { winner: a > b ? 0 : 1 })
    if (a > b) first++
  }
  assert.ok(first > 0 && first < 500)
})

test('dots: the nearest edge is taken, but never by tapping on a taken one', () => {
  const empty = dots.play([])
  const at = (x: number) => .09 + x * .82 / 3
  for (let r = 0; r <= 3; r++) for (let k = 0; k < 3; k++) {
    assert.equal(dots.hit(empty, at(k + .5), at(r)), r * 3 + k)
    assert.equal(dots.hit(empty, at(r), at(k + .5)), 12 + k * 4 + r)
  }
  assert.equal(dots.hit(dots.play([4]), at(1.5), at(1)), null)
  // one edge left: a tap inside the box is enough
  assert.equal(dots.hit(dots.play([0, 3, 12]), at(.4), at(.5)), 13)
})
