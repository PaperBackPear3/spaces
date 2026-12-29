import type { Content } from '../ports/content.ts'
import type { Game, Player } from '../ports/game.ts'
import type { Json, Obj } from '../core/document.ts'
import type { Registry } from '../core/registry.ts'
import { words } from '../core/words.ts'
import { card, lines } from './paper.ts'

const PAD = 0.06, CAPTION = 0.15, INNER = 1 - 2 * PAD
const matchOf = (o: Obj) => (typeof o['match'] === 'number' ? o['match'] : 0)
/** Each move is a field of its own: two people playing at once do not erase each other, the last write wins and the match stays valid. */
const moveField = (match: number, i: number) => `m${match}_${i}`
function movesOf(o: Obj): Json[] {
  const match = matchOf(o), moves: Json[] = []
  for (let i = 0; ; i++) { const v = o[moveField(match, i)]; if (v === undefined) return moves; moves.push(v) }
}

/** The card of any game. The game itself is loaded the first time one is seen. */
export function gameCard(games: Registry<Game>, redraw: () => void, people: (o: Obj) => number): Content {
  const matches = new WeakMap<Obj, { g: Game; s: unknown; n: number }>()
  const open = (o: Obj) => {
    const id = String(o['game']), g = games.ready(id)
    if (!g) { if (games.has(id)) games.get(id).then(redraw, () => {}); return undefined }
    let m = matches.get(o)
    if (!m) { const moves = movesOf(o); matches.set(o, (m = { g, s: g.play(moves), n: moves.length })) }
    return m
  }
  /** With others, everybody plays their own seat. Alone, the phone is passed around. */
  const mayPlay = (o: Obj, me: string, t: Player) => {
    if (people(o) < 2) return true
    const k = matchOf(o), mine = o[`s${k}_${t}`], other = o[`s${k}_${1 - t}`]
    return mine === me || (mine === undefined && other !== me)
  }
  return {
    type: 'game', comfort: 230,
    ratio: (_c, o) => (open(o)?.g.ratio ?? 1) * INNER + PAD + CAPTION,
    draw(c, o, w, env) {
      const p = env.theme.palette, h = w * this.ratio(c, o, env), m = open(o)
      card(c, w, h, p.paper)
      if (!m) return
      c.save(); c.translate(w * PAD, w * PAD); m.g.draw(c, m.s, w * INNER, p); c.restore()
      const r = m.g.result(m.s), who = r ? r.winner : m.g.turn(m.s), y = h - w * 0.045, shared = people(o) > 1
      const text = r ? (r.winner === null ? words.draws : words.wins) : !shared ? words.nextMark : mayPlay(o, env.me, who!) ? words.yourTurn : words.othersTurn
      if (who !== null && w > 40) {
        // the same marks as on the boards: a cross and a ring
        const x = w * 0.1, v = y - w * 0.026, q = w * 0.024
        c.strokeStyle = p.players[who]; c.lineWidth = w * 0.016; c.lineCap = 'round'; c.beginPath()
        if (who) c.arc(x, v, q, 0, 7); else { c.moveTo(x - q, v - q); c.lineTo(x + q, v + q); c.moveTo(x + q, v - q); c.lineTo(x - q, v + q) }
        c.stroke()
      }
      lines(c, env, [text], w, who === null ? 0.07 : 0.155, y / w, 0.075, 0.1, p.muted)
    },
    tap(o, u, v, env) {
      const m = open(o)
      if (!m) return true
      const k = matchOf(o)
      if (m.g.result(m.s)) return false // finished: a stray tap must not wipe the result away
      const x = (u - PAD) / INNER, y = (v - PAD) / INNER
      if (y > m.g.ratio) return false // the caption is the handle for picking the card up
      const move = x < 0 || x > 1 || y < 0 ? null : m.g.hit(m.s, x, y), t = m.g.turn(m.s)
      if (move === null) return true
      if (!mayPlay(o, env.me, t)) { env.notify(words.waitForOther); return true }
      env.change(o.id, { [moveField(k, m.n)]: move, ...(people(o) > 1 && o[`s${k}_${t}`] === undefined && { [`s${k}_${t}`]: env.me }) })
      return true
    },
    choices: (o, env) => (movesOf(o).length ? [{ label: words.newMatch, icon: 'again', changes: true, act: () => env.change(o.id, { match: matchOf(o) + 1 }) }] : []),
    describe: (o) => games.list().find((g) => g.id === o['game'])?.name?.() ?? words.game,
  }
}
