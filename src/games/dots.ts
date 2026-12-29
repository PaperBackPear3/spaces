import type { Game, Player } from '../ports/game.ts'

/**
 * A move is the edge number: 0 to 11 are the horizontal ones, 12 to 23 the vertical ones, row by row.
 * Three by three: the number of boxes is odd, so somebody always wins, and a finger fits.
 */
export interface Dots { readonly edges: readonly boolean[]; readonly boxes: readonly (Player | undefined)[]; readonly turn: Player; readonly score: readonly [number, number] }

const N = 3, HORIZONTAL = N * (N + 1), EDGES = 2 * HORIZONTAL
const MARGIN = .09, STEP = (1 - 2 * MARGIN) / N
/** Where an edge starts, counted in dots. */
const column = (i: number): number => i < HORIZONTAL ? i % N : (i - HORIZONTAL) % (N + 1)
const row = (i: number): number => Math.floor(i < HORIZONTAL ? i / N : (i - HORIZONTAL) / (N + 1))
const result = ({ score: [a, b] }: Dots): { winner: Player } | null => a + b < N * N ? null : { winner: a > b ? 0 : 1 }
const inside = (x: number): number => Math.min(N, Math.max(0, (x - MARGIN) / STEP))

export default {
  id: 'dots',
  name: 'Quadretti',
  ratio: 1,

  play(moves) {
    const edges: boolean[] = Array(EDGES).fill(false), boxes: (Player | undefined)[] = Array(N * N).fill(undefined)
    const score: [number, number] = [0, 0]
    let turn: Player = 0
    for (const m of moves) {
      if (typeof m !== 'number' || !Number.isInteger(m) || m < 0 || m >= EDGES || edges[m]) continue
      edges[m] = true
      let closed = 0
      for (let i = 0; i < N * N; i++) {
        const left = HORIZONTAL + i + Math.floor(i / N)
        if (boxes[i] === undefined && edges[i] && edges[i + N] && edges[left] && edges[left + 1]) { boxes[i] = turn; closed++ }
      }
      score[turn] += closed
      if (!closed) turn = turn ? 0 : 1
    }
    return { edges, boxes, turn, score }
  },

  turn: (s) => s.turn,
  result,

  hit(s, u, v) {
    const x = inside(u), y = inside(v)
    // farther than this from the middle of the edge, the tap was on a taken edge: better nothing than a wrong move
    let best: number | null = null, nearest = .7
    for (let i = 0; i < EDGES; i++) {
      if (s.edges[i]) continue
      const flat = i < HORIZONTAL, d = Math.hypot(column(i) + (flat ? .5 : 0) - x, row(i) + (flat ? 0 : .5) - y)
      if (d < nearest) { nearest = d; best = i }
    }
    return best
  },

  draw(c, s, w, p) {
    const q = w * STEP, m = w * MARGIN, a = q * .2, winner = result(s)?.winner
    c.lineCap = 'round'
    if (winner !== undefined) {
      c.fillStyle = p.highlight
      for (let i = 0; i < N * N; i++) if (s.boxes[i] === winner) c.fillRect(m + i % N * q, m + Math.floor(i / N) * q, q, q)
    }
    c.lineWidth = q * .12
    for (const who of [0, 1] as const) {
      c.strokeStyle = p.players[who]
      c.beginPath()
      for (let i = 0; i < N * N; i++) {
        if (s.boxes[i] !== who) continue
        const X = m + (i % N + .5) * q, Y = m + (Math.floor(i / N) + .5) * q
        if (who) {
          c.moveTo(X + a, Y)
          c.arc(X, Y, a, 0, 7)
        } else {
          c.moveTo(X - a, Y - a)
          c.lineTo(X + a, Y + a)
          c.moveTo(X + a, Y - a)
          c.lineTo(X - a, Y + a)
        }
      }
      c.stroke()
    }
    for (const taken of [false, true]) {
      c.strokeStyle = taken ? p.muted : p.line
      c.lineWidth = q * (taken ? .09 : .035)
      c.beginPath()
      for (let i = 0; i < EDGES; i++) {
        if (s.edges[i] !== taken) continue
        const flat = i < HORIZONTAL, X = m + column(i) * q, Y = m + row(i) * q
        c.moveTo(X, Y)
        c.lineTo(flat ? X + q : X, flat ? Y : Y + q)
      }
      c.stroke()
    }
    c.fillStyle = p.ink
    c.beginPath()
    for (let i = 0; i < (N + 1) ** 2; i++) {
      const X = m + i % (N + 1) * q, Y = m + Math.floor(i / (N + 1)) * q
      c.moveTo(X, Y)
      c.arc(X, Y, q * .085, 0, 7)
    }
    c.fill()
  },
} satisfies Game<Dots>
