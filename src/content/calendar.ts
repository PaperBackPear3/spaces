import type { Obj } from '../core/document.ts'
import { language, words } from '../core/words.ts'
import type { Content } from '../ports/content.ts'
import { card, font } from './paper.ts'

/**
 * When are we all free? One tap on a day puts or removes my mark.
 * Each person's mark on each day is its own field, `d_2027-01-05_<who>`: people marking together do not erase each other.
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
const shown = (o: Obj, today: Date): number => {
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

/** Counts the marks of each day and returns how many the most marked day has. */
function count(o: Obj, prefix: string, me?: readonly string[]): number {
  let most = 0
  counts.fill(0)
  mine.fill(0)
  for (const k in o) {
    if (o[k] !== true || !k.startsWith(prefix)) continue
    const d = (k.charCodeAt(10) - 48) * 10 + k.charCodeAt(11) - 48
    if (!(d > 0 && d < 32)) continue
    most = Math.max(most, ++counts[d]!)
    if (me?.includes(k.slice(13))) mine[d] = 1
  }
  return most
}

function cell(c: CanvasRenderingContext2D, x: number, y: number, w: number): void {
  c.beginPath()
  c.roundRect(x + w * .006, y + w * .006, w * (SIDE - .012), w * (HEIGHT - .012), w * .028)
}

export default {
  type: 'calendar',
  comfort: 280,
  create: () => ({}),
  ratio: () => RATIO,

  draw(c, o, w, env) {
    const p = env.theme.palette, now = new Date(), n = shown(o, now), m = monthOf(n), most = count(o, m.prefix, env.mine(o.id))
    const current = now.getFullYear() * 12 + now.getMonth(), today = n === current ? now.getDate() : n < current ? 32 : 0
    const q = w * SIDE, h = w * HEIGHT, readable = w >= 60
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
    for (let d = 1; d <= m.days; d++) {
      const i = d - 1 + m.blanks, x = w * MARGIN + i % 7 * q, y = w * GRID + Math.floor(i / 7) * h, X = x + q / 2, k = counts[d]!
      // the days that suit the most people: the answer shows without counting
      if (k > 1 && k === most) { c.fillStyle = p.highlight; cell(c, x, y, w); c.fill() }
      if (mine[d]) {
        c.fillStyle = p.players[0]
        c.beginPath()
        c.arc(X, y + h * .4, h * .3, 0, 7)
        c.fill()
      }
      if (d === today) { c.strokeStyle = p.ink; c.lineWidth = w * .007; cell(c, x, y, w); c.stroke() }
      if (readable) { c.fillStyle = mine[d] || d >= today ? p.ink : p.muted; c.fillText(String(d), X, y + h * .41) }
      else if (!mine[d]) { c.fillStyle = p.line; c.beginPath(); c.arc(X, y + h * .4, h * .15, 0, 7); c.fill() }
      if (k) {
        // one dot each; when they are many they squeeze into a line that grows
        const step = Math.min(w * .021, q * .7 / k)
        c.fillStyle = p.players[1]
        c.beginPath()
        for (let j = 0; j < k; j++) {
          const dx = X + (j - (k - 1) / 2) * step
          c.moveTo(dx, y + h * .82)
          c.arc(dx, y + h * .82, w * .0085, 0, 7)
        }
        c.fill()
      }
    }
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
    const mine = env.mine(o.id).map((id) => `${m.prefix}${String(d).padStart(2, '0')}_${id}`), marked = mine.filter((f) => o[f] === true)
    env.change(o.id, marked.length ? Object.fromEntries(marked.map((f) => [f, false])) : { [mine[0]!]: true })
    return true
  },

  choices(o, env) {
    const now = new Date(), today = now.getFullYear() * 12 + now.getMonth()
    return shown(o, now) === today ? [] : [{ label: words.today, icon: 'today', changes: true, act: () => env.change(o.id, { month: format(today) }) }]
  },

  describe(o) {
    const m = monthOf(shown(o, new Date())), most = count(o, m.prefix), days: number[] = []
    if (!most) return words.calendarEmpty(m.name)
    for (let d = 1; d <= m.days; d++) if (counts[d] === most) days.push(d)
    return words.calendarBest(m.name, most, days)
  },
} satisfies Content
