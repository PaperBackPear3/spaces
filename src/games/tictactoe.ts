import type { Game, Player } from '../ports/game.ts'

/** A move is the cell number, from 0 to 8, row by row. */
export interface TicTacToe { readonly cells: readonly (Player | undefined)[]; readonly turn: Player; readonly line: readonly number[] | undefined; readonly full: boolean }

const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]] as const
const third = (x: number): number => Math.min(2, Math.max(0, Math.floor(x * 3)))

export default {
  id: 'tictactoe',
  name: 'Tris',
  ratio: 1,

  play(moves) {
    const cells: (Player | undefined)[] = Array(9).fill(undefined)
    let turn: Player = 0, placed = 0, line: TicTacToe['line']
    for (const m of moves) {
      if (typeof m !== 'number' || !Number.isInteger(m) || m < 0 || m > 8 || cells[m] !== undefined) continue
      cells[m] = turn
      placed++
      line = LINES.find((l) => l.every((i) => cells[i] === turn))
      turn = turn ? 0 : 1
      if (line) break
    }
    return { cells, turn, line, full: placed === 9 }
  },

  turn: (s) => s.turn,
  result: (s) => s.line ? { winner: s.cells[s.line[0]!]! } : s.full ? { winner: null } : null,

  hit(s, u, v) {
    const m = third(v) * 3 + third(u)
    return s.line || s.cells[m] !== undefined ? null : m
  },

  draw(c, s, w, p) {
    const q = w / 3, a = q * .25, x = (i: number) => (i % 3 + .5) * q, y = (i: number) => (Math.floor(i / 3) + .5) * q
    c.lineCap = 'round'
    if (s.line) {
      const from = s.line[0]!, to = s.line[2]!
      c.strokeStyle = p.highlight
      c.lineWidth = q * .72
      c.beginPath()
      c.moveTo(x(from), y(from))
      c.lineTo(x(to), y(to))
      c.stroke()
    }
    c.strokeStyle = p.line
    c.lineWidth = w * .02
    c.beginPath()
    for (let i = 1; i < 3; i++) {
      c.moveTo(i * q, w * .04)
      c.lineTo(i * q, w * .96)
      c.moveTo(w * .04, i * q)
      c.lineTo(w * .96, i * q)
    }
    c.stroke()
    c.lineWidth = q * .13
    for (const who of [0, 1] as const) {
      c.strokeStyle = p.players[who]
      c.beginPath()
      for (let i = 0; i < 9; i++) {
        if (s.cells[i] !== who) continue
        const X = x(i), Y = y(i)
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
  },
} satisfies Game<TicTacToe>
