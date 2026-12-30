import type { Obj } from '../core/document.ts'
import { words } from '../core/words.ts'
import type { Content, Env } from '../ports/content.ts'
import { changed, dayName, dayOfDate, fewer, isIn, late, linesOf, outside, settle, ticked, type Line } from './lines.ts'
import { card, face, font, lateSign, letters, tick, wrap } from './paper.ts'

/**
 * What there is to do: a list. One tap on the circle ticks a line; to write, its sheet opens.
 * Those I am on have my colour behind them, and those whose day has gone a sign: the calendar says the same things in the same way.
 */
type C = CanvasRenderingContext2D
const HEAD = .19, FOOT = .05, SIZE = .062, STEP = .078, PAD = .08, UNDER = .056, X = .175, ROUND = .036, SHOWN = 14, FACES = 3, FACE = .034
interface Row { readonly l: Line; readonly text: readonly string[]; readonly y: number; readonly h: number; /** How many people are drawn on it. */ readonly faces: number }
interface Plan { readonly font: string; readonly letters: number; readonly alone: boolean; readonly rows: readonly Row[]; readonly more: number; readonly ratio: number }
/** How it was last laid out: a tap comes after it has been drawn, and falls on what one was seeing. */
const plans = new WeakMap<Obj, Plan>()
const titleOf = (o: Obj): string => (typeof o['title'] === 'string' && o['title'].trim() ? o['title'].slice(0, 60) : words.todo)
const flat = (l: Line): string => l.text.replace(/\s+/g, ' ')

function plan(c: C, o: Obj, env: Env): Plan {
  const was = plans.get(o), alone = !env.face(o.id, env.mine(o.id)[0])
  if (was && was.alone === alone && was.letters === letters && was.font === env.theme.textFont) return was
  const all = linesOf(o), rows: Row[] = []
  let y = HEAD
  for (const l of all.slice(0, all.length > SHOWN ? SHOWN - 1 : SHOWN)) {
    const done = ticked(l), faces = alone ? 0 : done ? 1 : Math.min(l.who.length, FACES)
    const text = wrap(c, env, flat(l), SIZE, .93 - X - (faces ? .035 + faces * .056 : 0), 2), h = PAD + text.length * STEP + (l.day && !done ? UNDER : 0)
    rows.push({ l, text, y, h, faces }); y += h
  }
  const more = all.length - rows.length, p = { font: env.theme.textFont, letters, alone, rows, more, ratio: Math.max(.42, y + (more ? .1 : 0) + FOOT) }
  plans.set(o, p)
  return p
}

export default {
  type: 'todo', comfort: 280, written: true,
  create: () => ({}),
  ratio: (c, o, env) => plan(c, o, env).ratio,

  draw(c, o, w, env) {
    const { rows, more, ratio } = plan(c, o, env)
    card(c, env, w, w * ratio)
    if (w < 70) return bars(c, rows, w, env)
    const p = env.theme.palette, A = c.globalAlpha, me = env.mine(o.id), mine = env.face(o.id, me[0]), today = dayOfDate()
    c.textAlign = 'left'; c.textBaseline = 'middle'
    c.fillStyle = p.ink; c.font = `600 ${w * .078}px ${env.theme.titleFont},system-ui,sans-serif`
    c.fillText(titleOf(o), w * .085, w * .108, w * .83)
    if (!rows.length) { c.strokeStyle = p.line; c.lineWidth = w * .008; c.beginPath(); c.moveTo(w * X, w * .3); c.lineTo(w * .85, w * .3); c.stroke(); tick(c, env, w * .115, w * .29, w * ROUND, null) }
    for (const { l, text, y, h, faces } of rows) {
      const done = ticked(l), by = done ? env.face(o.id, l.done!) : undefined, mid = w * (y + PAD / 2 + STEP / 2)
      if (mine && !done && isIn(l, me)) { c.globalAlpha = A * .38; c.fillStyle = mine.color; c.beginPath(); c.roundRect(w * .05, w * (y + .012), w * .9, w * (h - .024), w * .045); c.fill(); c.globalAlpha = A }
      if (done) c.globalAlpha = A * .55
      if (l.todo) tick(c, env, w * .115, mid, w * ROUND, done ? by?.color ?? p.players[0] : null)
      c.fillStyle = p.ink; c.font = font(env, w * SIZE); c.textAlign = 'left'
      for (let i = 0; i < text.length; i++) c.fillText(text[i]!, w * X, mid + i * w * STEP)
      c.globalAlpha = A
      if (l.day && !done) {
        const below = w * (y + h - PAD / 2 - UNDER / 2 + .008), gone = late(l, today)
        if (gone) lateSign(c, env, w * (X + .021), below, w * .021)
        c.fillStyle = gone ? p.ink : p.muted; c.font = font(env, w * .044); c.textAlign = 'left'; c.fillText(dayName(l.day), w * (gone ? X + .058 : X), below)
      }
      // who has done it, or who does it
      if (done) { if (by) face(c, env, by, w * .905, mid, w * FACE) }
      else for (let i = 0; i < faces; i++) {
        const x = w * (.905 - i * .056)
        if (!i && l.who.length > FACES) { c.fillStyle = p.muted; c.font = font(env, w * .042); c.textAlign = 'center'; c.fillText(`+${l.who.length - FACES + 1}`, x, mid); continue }
        const f = env.face(o.id, l.who[faces - 1 - i]!)
        if (f) face(c, env, f, x, mid, w * FACE)
      }
    }
    if (more) { c.fillStyle = p.muted; c.font = font(env, w * SIZE); c.textAlign = 'left'; c.fillText(`+${more}`, w * X, w * (ratio - FOOT - .05)) }
  },
  /** Fewer and bigger: what is still to be done. */
  glimpse(c, o, w, env) {
    const { ratio } = plan(c, o, env), p = env.theme.palette, l = linesOf(o), k = 1.7, step = STEP * k * 1.15
    card(c, env, w, w * ratio)
    c.textBaseline = 'middle'
    for (let i = 0; i < l.length && (i + 1) * step < ratio - .08; i++) {
      const y = w * (.05 + (i + .5) * step), done = ticked(l[i]!)
      if (l[i]!.todo) tick(c, env, w * .13, y, w * .052, done ? p.players[0] : null)
      const text = wrap(c, env, flat(l[i]!), SIZE * k, .68, 1)[0]!
      c.fillStyle = done ? p.muted : p.ink; c.font = font(env, w * SIZE * k); c.textAlign = 'left'; c.fillText(text, w * .23, y)
    }
  },
  brief: (o) => fewer(o, (l) => l.slice(0, 8), 60),

  tap(o, u, v, env) {
    if (u > X) return false
    const r = plans.get(o)?.rows.find((r) => v >= r.y && v < r.y + r.h)
    if (!r?.l.todo) return false
    env.change(o.id, changed(r.l.id, { done: r.l.done === null ? env.mine(o.id)[0] : null }))
    return true
  },
  choices: (o, env) => [
    { label: words.write, icon: 'edit', onMap: true, act: () => env.open(o.id, '', true) },
    ...(linesOf(o).length ? [{ label: words.copy, icon: 'copy' as const, act: () => env.copy(linesOf(o).map((l) => `${ticked(l) ? '✓' : '-'} ${flat(l)}`).join('\n')) }] : []),
  ],
  describe(o) {
    const l = linesOf(o), left = l.filter((k) => !ticked(k))
    return words.todoSaid(titleOf(o), left.length, left.slice(0, 5).map((k) => k.text).join(', '))
  },
  outside, settle: (o, id, env) => settle(o, id, env.mine(o.id)[0]),
} satisfies Content

/** From far away there are no words: a sign for each line. */
function bars(c: C, rows: readonly Row[], w: number, env: Env): void {
  c.strokeStyle = env.theme.palette.line; c.lineWidth = w * .035; c.lineCap = 'round'; c.beginPath()
  for (const { y, h } of rows) { c.moveTo(w * .11, w * (y + h / 2)); c.lineTo(w * .11, w * (y + h / 2)); c.moveTo(w * .22, w * (y + h / 2)); c.lineTo(w * .82, w * (y + h / 2)) }
  c.stroke()
}
