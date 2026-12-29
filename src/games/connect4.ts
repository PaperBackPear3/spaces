import type { Game, Player } from '../ports/game.ts'

/** A move is the column number, from 0 to 6. Cells are counted from the bottom: column + 7 × height. */
export interface Connect4 { readonly cells: readonly (Player | undefined)[]; readonly turn: Player; readonly line: readonly number[] | undefined; readonly full: boolean }

const COLUMNS = 7, ROWS = 6, CELLS = COLUMNS * ROWS
const MARGIN = .03, SIDE = (1 - 2 * MARGIN) / COLUMNS, RATIO = ROWS * SIDE + 2 * MARGIN
const DIRECTIONS = [[1, 0], [0, 1], [1, 1], [1, -1]] as const

/** The pieces in a row through the last one placed, if there are at least four. */
function lineThrough(cells: Connect4['cells'], last: number): number[] | undefined {
  const who = cells[last], x = last % COLUMNS, y = Math.floor(last / COLUMNS)
  for (const [dx, dy] of DIRECTIONS) {
    const l = [last]
    for (const step of [1, -1]) {
      for (let k = step; ; k += step) {
        const X = x + dx * k, i = X + (y + dy * k) * COLUMNS
        if (X < 0 || X >= COLUMNS || cells[i] !== who) break
        l.push(i)
      }
    }
    if (l.length > 3) return l
  }
  return undefined
}

export default {
  id: 'connect4',
  name: 'Forza 4',
  ratio: RATIO,

  play(moves) {
    const cells: (Player | undefined)[] = Array(CELLS).fill(undefined)
    let turn: Player = 0, placed = 0, line: Connect4['line']
    for (const m of moves) {
      if (typeof m !== 'number' || !Number.isInteger(m) || m < 0 || m >= COLUMNS) continue
      let i = m
      while (i < CELLS && cells[i] !== undefined) i += COLUMNS
      if (i >= CELLS) continue
      cells[i] = turn
      placed++
      line = lineThrough(cells, i)
      turn = turn ? 0 : 1
      if (line) break
    }
    return { cells, turn, line, full: placed === CELLS }
  },

  turn: (s) => s.turn,
  result: (s) => s.line ? { winner: s.cells[s.line[0]!]! } : s.full ? { winner: null } : null,

  hit(s, u) {
    const m = Math.min(COLUMNS - 1, Math.max(0, Math.floor((u - MARGIN) / SIDE)))
    return s.line || s.cells[CELLS - COLUMNS + m] !== undefined ? null : m
  },

  draw(c, s, w, p) {
    const q = w * SIDE, r = q * .41, h = w * RATIO
    const x = (i: number) => w * MARGIN + (i % COLUMNS + .5) * q, y = (i: number) => h - w * MARGIN - (Math.floor(i / COLUMNS) + .5) * q
    const circle = (i: number, radius: number) => { c.moveTo(x(i) + radius, y(i)); c.arc(x(i), y(i), radius, 0, 7) }
    c.fillStyle = p.line
    c.beginPath()
    c.roundRect(0, 0, w, h, w * .06)
    c.fill()
    if (s.line) {
      c.fillStyle = p.highlight
      c.beginPath()
      for (const i of s.line) circle(i, q * .5)
      c.fill()
    }
    c.fillStyle = p.paper
    c.beginPath()
    for (let i = 0; i < CELLS; i++) if (s.cells[i] === undefined) circle(i, r)
    c.fill()
    for (const who of [0, 1] as const) {
      c.fillStyle = p.players[who]
      c.beginPath()
      // winning pieces shrink a little, so the halo shows from far away too
      for (let i = 0; i < CELLS; i++) if (s.cells[i] === who) circle(i, s.line?.includes(i) ? q * .33 : r)
      c.fill()
    }
    // the mark inside the piece, cross or ring as in tic-tac-toe: they can be told apart without colours
    const a = q * .15
    c.lineCap = 'round'
    c.strokeStyle = p.paper
    c.lineWidth = q * .09
    c.beginPath()
    for (let i = 0; i < CELLS; i++) {
      const who = s.cells[i], X = x(i), Y = y(i)
      if (who === 1) circle(i, a * 1.2)
      else if (who === 0) {
        c.moveTo(X - a, Y - a)
        c.lineTo(X + a, Y + a)
        c.moveTo(X + a, Y - a)
        c.lineTo(X - a, Y + a)
      }
    }
    c.stroke()
  },
} satisfies Game<Connect4>
