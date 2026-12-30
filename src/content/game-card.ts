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
export function gameCard(games: Registry<Game>, redraw: () => void, people: (o: Obj) => number | undefined): Content {
  const matches = new WeakMap<Obj, { g: Game; s: unknown; n: number }>()
  const open = (o: Obj) => {
    const id = String(o['game']), g = games.ready(id)
    if (!g) { if (games.has(id)) games.get(id).then(redraw, () => {}); return undefined }
    let m = matches.get(o)
    if (!m) { const moves = movesOf(o); matches.set(o, (m = { g, s: g.play(moves), n: moves.length })) }
    return m
  }
  const seat = (o: Obj, t: number) => o[`s${matchOf(o)}_${t}`]
  /** Not known yet who else is here (just opened, or no network): then a taken seat says that there is somebody. */
  const alone = (o: Obj) => { const n = people(o); return n === undefined ? seat(o, 0) === undefined && seat(o, 1) === undefined : n < 2 }
  /** With others, everybody plays their own seat. Alone, the phone is passed around. */
  const mayPlay = (o: Obj, me: readonly string[], t: Player) => {
    if (alone(o)) return true
    const its = seat(o, t), other = seat(o, 1 - t), am = (x: Json | undefined) => typeof x === 'string' && me.includes(x)
    return am(its) || (its === undefined && !am(other))
  }
  return {
    type: 'game', comfort: 230, waits: true,
    ratio: (_c, o) => (open(o)?.g.ratio ?? 1) * INNER + PAD + CAPTION,
    draw(c, o, w, env) {
      const p = env.theme.palette, h = w * this.ratio(c, o, env), m = open(o)
      card(c, env, w, h)
      if (!m) return
      if (env.playing(o.id)) { c.strokeStyle = p.muted; c.lineWidth = w * 0.014; c.beginPath(); c.roundRect(0, 0, w, h, w * env.theme.card.round); c.stroke() }
      c.save(); c.translate(w * PAD, w * PAD); m.g.draw(c, m.s, w * INNER, p); c.restore()
      const r = m.g.result(m.s), who = r ? r.winner : m.g.turn(m.s), y = h - w * 0.045, shared = !alone(o)
      const text = r ? (r.winner === null ? words.draws : words.wins) : !shared ? words.nextMark : mayPlay(o, env.mine(o.id), who!) ? words.yourTurn : words.othersTurn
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
      const me = env.mine(o.id)
      if (!mayPlay(o, me, t)) { env.notify(words.waitForOther); return true }
      env.change(o.id, { [moveField(k, m.n)]: move, ...(!alone(o) && seat(o, t) === undefined && { [`s${k}_${t}`]: me[0] }) })
      return true
    },
    choices(o, env) {
      const m = open(o), over = !!m?.g.result(m.s)
      return [
        ...(over || env.playing(o.id) ? [] : [{ label: words.playGame, icon: 'play' as const, changes: true, act: () => env.play(o.id) }]),
        ...(movesOf(o).length ? [{ label: words.newMatch, icon: 'again' as const, changes: true, act: () => { env.change(o.id, { match: matchOf(o) + 1 }); env.play(o.id) } }] : []),
      ]
    },
    describe: (o) => games.list().find((g) => g.id === o['game'])?.name?.() ?? words.game,
    /** Somebody has moved, and waits for me. */
    async outside(o, env) {
      const id = String(o['game']), moves = movesOf(o)
      if (!moves.length || alone(o) || !games.has(id)) return []
      const g = await games.get(id), s = g.play(moves), me = env.mine(o.id)
      return g.result(s) || !mayPlay(o, me, g.turn(s)) ? [] : [{ id: 'turn', text: words.yourTurnAt(this.describe(o)), who: [me[0]] }]
    },
  }
}
