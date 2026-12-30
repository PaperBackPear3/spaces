import type { Obj } from '../core/document.ts'
import { language, words } from '../core/words.ts'
import type { Content, Env } from '../ports/content.ts'
import { byDay, dayName, dayOfDate, fewer, isIn, late, linesOf, outside, settle, ticked, type Card, type Line } from './lines.ts'
import { card, font, lateSign, letters, tick } from './paper.ts'

/**
 * One tap on a day opens it: there one writes (`lines.ts`), and says "I'm in". It shows also what the lists of the same space have on its days.
 * Each person's mark on each day is its own field, `d_2027-01-05_<who>`: people marking together do not erase each other.
 * It says without words which days have something late, and which have something I am on (`lines.ts`, `join`).
 * `month` is the month shown, `2027-01`; without it, the current one.
 */
interface Month { readonly name: string; readonly prefix: string; readonly blanks: number; readonly days: number }

const MARGIN = .04, SIDE = (1 - 2 * MARGIN) / 7, HEIGHT = .125, HEADER = .15, GRID = .225, RATIO = GRID + 6 * HEIGHT + .025
/** Written once per language: making a formatter costs more than drawing the whole month. */
interface Names { readonly month: Intl.DateTimeFormat; readonly week: readonly string[]; readonly months: Map<number, Month> }
const names = new Map<string, Names>()
function namesNow(): Names {
  let n = names.get(language.id)
  if (!n) {
    const day = new Intl.DateTimeFormat(language.id, { weekday: 'short', timeZone: 'UTC' })
    n = {
      month: new Intl.DateTimeFormat(language.id, { month: 'long', year: 'numeric', timeZone: 'UTC' }),
      // 1 January 2024 was a Monday
      week: Array.from({ length: 7 }, (_, i) => day.format(Date.UTC(2024, 0, 1 + i))), months: new Map(),
    }
    names.set(language.id, n)
  }
  return n
}

/** Months are counted from January of year zero, so back and forward are -1 and +1. */
const format = (n: number): string => `${String(Math.floor(n / 12)).padStart(4, '0')}-${String(n % 12 + 1).padStart(2, '0')}`
/** The month one has come to see from outside: only here, and until somebody turns the page. */
const turned = new Map<string, { readonly n: number; readonly was: unknown }>()
const shown = (o: Obj, today: Date): number => {
  const here = turned.get(o.id)
  if (here && here.was === o['month']) return here.n
  const m = o['month']
  return typeof m === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(m) ? +m.slice(0, 4) * 12 + +m.slice(5) - 1 : today.getFullYear() * 12 + today.getMonth()
}

function monthOf(n: number): Month {
  const { month, months } = namesNow()
  let m = months.get(n)
  if (!m) {
    const year = Math.floor(n / 12), first = new Date(Date.UTC(year, n % 12)), name = month.format(first)
    m = { name: name[0]!.toUpperCase() + name.slice(1), prefix: `d_${format(n)}-`, blanks: (first.getUTCDay() + 6) % 7, days: new Date(Date.UTC(year, n % 12 + 1, 0)).getUTCDate() }
    months.set(n, m)
  }
  return m
}

// always the same two, rewritten at every count: nothing is allocated while drawing
const counts = new Uint16Array(100), mine = new Uint8Array(100)

/** The marks among all that is written on a calendar, looked for once: there may be many lines, and this is asked at every frame. */
const marks = new WeakMap<Obj, readonly string[]>()
function marksOf(o: Obj): readonly string[] {
  let l = marks.get(o)
  if (!l) marks.set(o, (l = Object.keys(o).filter((k) => o[k] === true && k.startsWith('d_'))))
  return l
}

/** Counts the marks of each day and returns how many the most marked day has. */
function count(o: Obj, prefix: string, me?: readonly string[]): number {
  let most = 0
  counts.fill(0)
  mine.fill(0)
  for (const k of marksOf(o)) {
    if (!k.startsWith(prefix)) continue
    const d = (k.charCodeAt(10) - 48) * 10 + k.charCodeAt(11) - 48
    if (!(d > 0 && d < 32)) continue
    most = Math.max(most, ++counts[d]!)
    if (me?.includes(k.slice(13))) mine[d] = 1
  }
  return most
}

/** What is on each day of a month, told once until something changes. */
type Days = readonly (readonly Line[] | undefined)[]
const months = new WeakMap<readonly Card[], Map<string, Days>>(), NONE: Days = []
function daysOf(cards: readonly Card[], { prefix, days }: Month): Days {
  const all = byDay(cards)
  if (!all.size) return NONE
  let known = months.get(cards)
  if (!known) months.set(cards, (known = new Map()))
  let l = known.get(prefix)
  if (!l) known.set(prefix, (l = Array.from({ length: days + 1 }, (_, d) => all.get(dayOf(prefix, d)))))
  return l
}
const dayOf = (prefix: string, d: number): string => `${prefix.slice(2)}${String(d).padStart(2, '0')}`

/** From this width on, there are words in the days. */
const WORDS = 520, ROWS = 3, SMALL = .0172
const cut = new WeakMap<Line, { readonly of: string; readonly text: string }>()
/** As much of a line as goes in a day, measured once. */
function short(c: CanvasRenderingContext2D, env: Env, l: Line): string {
  const of = `${env.theme.textFont} ${letters}`, was = cut.get(l)
  if (was?.of === of) return was.text
  c.font = font(env, SMALL * 1000)
  const room = (SIDE - .02 - (l.todo ? .032 : .016)) * 1000
  let text = l.text.slice(0, 40).replace(/\s+/g, ' ')
  if (c.measureText(text).width > room || l.text.length > 40) { while (text.length > 1 && c.measureText(`${text}…`).width > room) text = text.slice(0, -1).trimEnd(); text += '…' }
  cut.set(l, { of, text })
  return text
}

function cell(c: CanvasRenderingContext2D, x: number, y: number, w: number): void {
  c.beginPath()
  c.roundRect(x + w * .006, y + w * .006, w * (SIDE - .012), w * (HEIGHT - .012), w * .028)
}

/** The first words of each day. */
function firstWords(c: CanvasRenderingContext2D, m: Month, on: Days, w: number, env: Env, me: readonly string[], my: string | undefined, now: string): void {
  const p = env.theme.palette, q = w * SIDE, h = w * HEIGHT, size = w * SMALL
  for (let d = 1; d <= m.days; d++) for (let n = 0, l = on[d]; l && n < Math.min(l.length, ROWS); n++) short(c, env, l[n]!)
  c.font = font(env, size); c.textAlign = 'left'
  for (let d = 1; d <= m.days; d++) {
    const l = on[d]
    if (!l) continue
    const i = d - 1 + m.blanks, x = w * MARGIN + i % 7 * q + q * .09, y = w * GRID + Math.floor(i / 7) * h + h * .47
    for (let n = 0; n < Math.min(l.length, ROWS); n++) {
      const k = l[n]!, Y = y + n * h * .2, done = ticked(k)
      if (n === ROWS - 1 && l.length > ROWS) { c.fillStyle = p.muted; c.fillText(`+${l.length - n}`, x, Y); break }
      // my colour behind it: I am on it
      if (my && !done && isIn(k, me)) { const A = c.globalAlpha; c.globalAlpha = A * .45; c.fillStyle = my; c.beginPath(); c.roundRect(x - w * .003, Y - h * .095, q * .86, h * .185, w * .005); c.fill(); c.globalAlpha = A }
      if (k.todo) { if (late(k, now)) lateSign(c, env, x + w * .0065, Y - w * .001, w * .0085); else tick(c, env, x + w * .0065, Y - w * .001, w * .0065, done ? p.line : null) }
      c.fillStyle = done ? p.muted : p.ink; c.fillText(short(c, env, k), x + (k.todo ? w * .018 : 0), Y)
    }
  }
  c.textAlign = 'center'
}

export default {
  type: 'calendar',
  comfort: 280,
  create: () => ({}),
  ratio: () => RATIO,

  draw(c, o, w, env) {
    const p = env.theme.palette, now = new Date(), n = shown(o, now), m = monthOf(n), me = env.mine(o.id), most = count(o, m.prefix, me), my = env.face(o.id, me[0])?.color, date = dayOfDate(now)
    const current = now.getFullYear() * 12 + now.getMonth(), today = n === current ? now.getDate() : n < current ? 32 : 0
    const q = w * SIDE, h = w * HEIGHT, readable = w >= 60, full = w >= WORDS, on = daysOf(env.beside(o.id), m), open = env.opened(o.id)
    card(c, env, w, w * RATIO)
    c.lineCap = c.lineJoin = 'round'
    c.strokeStyle = p.muted
    c.lineWidth = w * .013
    c.beginPath()
    for (const s of [-1, 1]) {
      const x = w * (.5 + s * .4), y = w * .085
      c.moveTo(x - s * w * .012, y - w * .024)
      c.lineTo(x + s * w * .012, y)
      c.lineTo(x - s * w * .012, y + w * .024)
    }
    c.stroke()
    if (readable) {
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.fillStyle = p.ink
      c.font = `600 ${w * .062}px ${env.theme.titleFont},system-ui,sans-serif`
      c.fillText(m.name, w / 2, w * .085)
      c.fillStyle = p.muted
      c.font = font(env, w * .034)
      const { week } = namesNow()
      for (let i = 0; i < 7; i++) c.fillText(week[i]!, w * MARGIN + (i + .5) * q, w * .185)
      c.font = font(env, w * .045)
    }
    // with the words there is less room for the rest: the number goes in the corner
    const up = full ? .22 : .41, left = full ? .24 : .5, ring = full ? .15 : .3
    if (full) c.font = font(env, w * .024)
    for (let d = 1; d <= m.days; d++) {
      const i = d - 1 + m.blanks, x = w * MARGIN + i % 7 * q, y = w * GRID + Math.floor(i / 7) * h, X = x + q * left, k = counts[d]!, l = on[d]
      // the days that suit the most people: the answer shows without counting
      if (k > 1 && k === most) { c.fillStyle = p.highlight; cell(c, x, y, w); c.fill() }
      if (l && !full) {
        // a corner turned down: there is something written. Pale when it is all done; where there are others, only its edge when I am not in anything
        let done = true, gone = false, mine = !my
        for (let j = 0; j < l.length; j++) { const k = l[j]!; done &&= ticked(k); gone ||= late(k, date); mine ||= isIn(k, me) }
        if (gone) lateSign(c, env, x + q * .8, y + h * .2, w * .0165)
        else {
          c.beginPath(); c.moveTo(x + q * .66, y + h * .1); c.lineTo(x + q * .9, y + h * .1); c.lineTo(x + q * .9, y + h * .34); c.closePath()
          if (mine || done) { c.fillStyle = done ? p.line : p.players[1]; c.fill() } else { c.strokeStyle = p.players[1]; c.lineWidth = w * .005; c.stroke() }
        }
      }
      if (mine[d]) {
        c.fillStyle = p.players[0]
        c.beginPath()
        c.arc(X, y + h * (up - .01), h * ring, 0, 7)
        c.fill()
      }
      if (d === today) { c.strokeStyle = p.ink; c.lineWidth = w * (full ? .0035 : .007); cell(c, x, y, w); c.stroke() }
      if (readable) { c.fillStyle = mine[d] || d >= today ? p.ink : p.muted; c.fillText(String(d), X, y + h * up) }
      else if (!mine[d]) { c.fillStyle = p.line; c.beginPath(); c.arc(X, y + h * .4, h * .15, 0, 7); c.fill() }
      if (k) {
        // one dot each; when they are many they squeeze into a line that grows
        const step = Math.min(w * .021, q * (full ? .5 : .7) / k), at = full ? x + q * .64 : X, low = y + h * (full ? up : .82)
        c.fillStyle = p.players[1]
        c.beginPath()
        for (let j = 0; j < k; j++) {
          const dx = at + (j - (k - 1) / 2) * step
          c.moveTo(dx, low)
          c.arc(dx, low, w * .0085, 0, 7)
        }
        c.fill()
      }
    }
    if (full && on.length) firstWords(c, m, on, w, env, me, my, date)
    if (open && open.startsWith(m.prefix.slice(2))) {
      const i = +open.slice(8) - 1 + m.blanks
      c.strokeStyle = p.chosen; c.lineWidth = w * .011; cell(c, w * MARGIN + i % 7 * q, w * GRID + Math.floor(i / 7) * h, w); c.stroke()
    }
  },
  /** The marks and the lines of the month it shows: one line for each day is enough for its corner. */
  brief(o) {
    const { prefix } = monthOf(shown(o, new Date())), seen = new Set<string>()
    return fewer(o, (l) => l.filter((k) => k.day?.startsWith(prefix.slice(2)) && !seen.has(k.day) && seen.add(k.day)).slice(0, 12), 16, (k) => !k.startsWith('d_') || k.startsWith(prefix))
  },
  tap(o, u, v, env) {
    const n = shown(o, new Date())
    if (v < HEADER) {
      // the title in the middle stays free, to pick the calendar up
      if (u > .25 && u < .75) return false
      env.change(o.id, { month: format(n + (u < .5 ? -1 : 1)) })
      return true
    }
    const m = monthOf(n), column = Math.floor((u - MARGIN) / SIDE), d = Math.floor((v - GRID) / HEIGHT) * 7 + column - m.blanks + 1
    if (v < GRID || column < 0 || column > 6 || d < 1 || d > m.days) return false
    env.open(o.id, dayOf(m.prefix, d))
    return true
  },

  choices(o, env) {
    const now = new Date(), today = now.getFullYear() * 12 + now.getMonth()
    return shown(o, now) === today ? [] : [{ label: words.today, icon: 'today', changes: true, act: () => { turned.delete(o.id); env.change(o.id, { month: format(today) }) } }]
  },

  describe(o) {
    const m = monthOf(shown(o, new Date())), most = count(o, m.prefix), days: number[] = [], here = linesOf(o).filter((l) => l.day?.startsWith(m.prefix.slice(2))).sort((a, b) => (a.day! < b.day! ? -1 : a.day! > b.day! ? 1 : 0))
    for (let d = 1; most && d <= m.days; d++) if (counts[d] === most) days.push(d)
    return (most ? words.calendarBest(m.name, most, days) : words.calendarEmpty(m.name)) + (here.length ? `. ${here.slice(0, 5).map((l) => `${dayName(l.day!)}: ${l.text}`).join(', ')}` : '')
  },
  outside, settle: (o, id, env) => settle(o, id, env.mine(o.id)[0]),
  /** On the card a day is only a corner: what is written there is read on its sheet. */
  reveal(o, id, env) {
    const d = linesOf(o).find((l) => l.id === id)?.day
    if (d) { turned.set(o.id, { n: Number(d.slice(0, 4)) * 12 + Number(d.slice(5, 7)) - 1, was: o['month'] }); env.open(o.id, d) }
  },
} satisfies Content
