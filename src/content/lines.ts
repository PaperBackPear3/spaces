import type { Json, Obj } from '../core/document.ts'
import { language } from '../core/words.ts'
import type { Outside } from '../ports/content.ts'

/**
 * What is written on a day or in a list. Every line is on the card where it was written, and each thing about it is a field of its own:
 * `line_<id>` its words, `done_<id>` who has ticked it, `day_<id>`, `order_<id>`, `todo_<id>` whether it is something to do or only a note,
 * and `with_<id>_<person>` for each person on it: who does it, or who is there.
 * So two people never erase each other, and the lines follow their card wherever it goes, also with a version of the app that knows nothing of them.
 */
export interface Line {
  readonly id: string
  /** The card it is written on: that is where it is changed, wherever it is seen. */
  readonly on: string
  readonly text: string
  readonly todo: boolean
  /** Who has ticked it. */
  readonly done: string | null
  /** `2027-01-05`. */
  readonly day: string | null
  readonly order: number
  /** Who does it, or who is there: as the storage calls them, or as `Env.mine` calls me. */
  readonly who: readonly string[]
}
export interface Values { readonly text?: string | null; readonly todo?: boolean; readonly done?: string | null; readonly day?: string | null; readonly order?: number }
/** A card as `Env.beside` gives it. */
export interface Card { readonly o: Obj }

/** As many as one card shows, and as long as one can be: what is in a shared document may have been written by anybody. The others are kept. */
export const MOST = 1000, LONG = 500, CROWD = 50
/** A name for a line has no `_`, so that where it ends is never in doubt. */
const ID = /^[a-z0-9-]{1,40}$/i, PERSON = /^\S{1,120}$/, WITH = 'with_'

/** A day that exists: the 31st of February does not. */
export function isDay(v: unknown): v is string {
  if (typeof v !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(v)) return false
  const d = new Date(`${v}T00:00:00Z`)
  return Number.isFinite(d.getTime()) && d.toISOString().startsWith(v)
}
const TEXT = 'line_', fields: { readonly [K in keyof Values]-?: string } = { text: TEXT, todo: 'todo_', done: 'done_', day: 'day_', order: 'order_' }
/** What to write on its card to change that of a line. What is not named stays as it is. */
export const changed = (id: string, v: Values): Record<string, Json> => Object.fromEntries(Object.entries(v).map(([k, x]) => [fields[k as keyof Values] + id, x as Json]))
/** Without words it is not there. The rest stays: if somebody is writing it at the same moment, it comes back whole. */
export const GONE: Values = { text: null }

const NOBODY: readonly string[] = []
const known = new WeakMap<Obj, readonly Line[]>()
const byOrder = (a: Line, b: Line): number => a.order - b.order || (a.id < b.id ? -1 : 1)
/** Those written on that card, in order: what is done is after the rest. Worked out once, until something changes. */
export function linesOf(o: Obj): readonly Line[] {
  let l = known.get(o)
  if (l) return l
  const all: Line[] = [], people = new Map<string, string[]>()
  for (const k in o) {
    if (o[k] !== true || !k.startsWith(WITH)) continue
    const end = k.indexOf('_', WITH.length), id = k.slice(WITH.length, end), who = k.slice(end + 1)
    if (end < 0 || !PERSON.test(who)) continue
    const there = people.get(id)
    if (there) there.push(who); else people.set(id, [who])
  }
  for (const k in o) {
    const text = o[k]
    if (!k.startsWith(TEXT) || typeof text !== 'string') continue
    const id = k.slice(TEXT.length)
    if (!ID.test(id)) continue
    const done = o[fields.done + id], day = o[fields.day + id], order = o[fields.order + id], todo = o[fields.todo + id]
    all.push({ id, on: o.id, text: text.slice(0, LONG), todo: typeof todo === 'boolean' ? todo : o.type === 'todo', done: typeof done === 'string' && done ? done : null, day: isDay(day) ? day : null, order: typeof order === 'number' && Number.isFinite(order) ? order : 0, who: people.get(id)?.sort().slice(0, CROWD) ?? NOBODY })
  }
  all.sort(byOrder)
  l = [...all.filter((k) => !ticked(k)), ...all.filter(ticked)].slice(0, MOST)
  known.set(o, l)
  return l
}
export const ticked = (l: Line): boolean => l.todo && l.done !== null
/** The day it is here and now, as a line writes it. */
export const dayOfDate = (d: Date = new Date()): string => `${String(d.getFullYear()).padStart(4, '0')}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
/** To be done by a day that has gone, and not done. A note is never late. */
export const late = (l: Line, today: string = dayOfDate()): boolean => l.todo && l.done === null && l.day !== null && l.day < today
/** I am one of its people. `me`: from `Env.mine`, with all the names I have had. */
export const isIn = (l: Line, me: readonly string[]): boolean => l.who.some((id) => me.includes(id))
/** Puts a person on it, or takes them away. `ids`: `Env.mine` when it is me, so that also what was left with an older name goes away. */
export function join(l: Line, ids: readonly [string, ...string[]]): Record<string, Json> {
  const there = ids.filter((id) => l.who.includes(id))
  return there.length ? Object.fromEntries(there.map((id) => [`${WITH}${l.id}_${id}`, false])) : { [`${WITH}${l.id}_${ids[0]}`]: true }
}

const days = new WeakMap<readonly Card[], ReadonlyMap<string, readonly Line[]>>()
/** Those that have a day, of all the cards of a place: a line is on the calendars of its space, whatever card it was written on. */
export function byDay(cards: readonly Card[]): ReadonlyMap<string, readonly Line[]> {
  let m = days.get(cards) as Map<string, Line[]> | undefined
  if (m) return m
  m = new Map()
  for (const { o } of cards) if (o.type === 'todo' || o.type === 'calendar') for (const l of linesOf(o)) if (l.day) (m.get(l.day) ?? m.set(l.day, []).get(l.day)!).push(l)
  for (const [d, l] of m) if (l.length > 1) { l.sort((a, b) => Number(ticked(a)) - Number(ticked(b)) || byOrder(a, b)); if (l.length > MOST) m.set(d, l.slice(0, MOST)) }
  days.set(cards, m)
  return m
}

/** The same card with fewer lines, for who looks at its space from outside: that is kept for every space. */
export function fewer(o: Obj, which: (l: readonly Line[]) => readonly Line[], long: number, keep: (k: string) => boolean = () => true): Obj {
  const out: Record<string, Json> = {}, own = [...Object.values(fields), WITH]
  for (const k in o) if (!own.some((p) => k.startsWith(p)) && keep(k)) out[k] = o[k]!
  for (const l of which(linesOf(o))) {
    Object.assign(out, changed(l.id, { text: l.text.slice(0, long), order: l.order, ...(l.todo !== (o.type === 'todo') && { todo: l.todo }), ...(l.done && { done: l.done }), ...(l.day && { day: l.day }) }))
    for (const id of l.who.slice(0, 4)) out[`${WITH}${l.id}_${id}`] = true
  }
  return out as Obj
}

/** What is still to be done or to come, for who looks from another space. */
export const outside = (o: Obj): Outside[] => linesOf(o).filter((l) => !ticked(l) && l.text.trim()).map((l) => ({ id: l.id, text: l.text, ...(l.todo && { todo: true }), ...(l.day && { day: l.day }), ...(l.who.length && { who: l.who }) }))
/** A tick, put or taken away. */
export function settle(o: Obj, id: string, me: string): Record<string, Json> | undefined {
  const l = linesOf(o).find((l) => l.id === id)
  return l?.todo ? changed(id, { done: l.done === null ? me : null }) : undefined
}

/** The place in the order after the last of those. */
export const after = (l: readonly Line[]): number => l.reduce((n, k) => Math.max(n, k.order), 0) + 1
/**
 * What to write, on each card, to take a line of `l` to another place. Only that line changes, if there is a number between its new neighbours:
 * two who move different lines both have their way. When there is none (two lines written at the same moment have the same), all of them are counted again.
 */
export function moved(l: readonly Line[], from: number, to: number): Map<string, Record<string, Json>> {
  const out = new Map<string, Record<string, Json>>(), row = [...l], [k] = row.splice(from, 1)
  if (!k || from === to) return out
  row.splice(to, 0, k)
  const a = row[to - 1]?.order, b = row[to + 1]?.order, order = a === undefined ? b! - 1 : b === undefined ? a + 1 : (a + b) / 2
  if ((a === undefined || order > a) && (b === undefined || order < b)) return out.set(k.on, changed(k.id, { order }))
  row.forEach((k, i) => out.set(k.on, { ...out.get(k.on), ...changed(k.id, { order: i + 1 }) }))
  return out
}

/** My mark on that day: put, or taken away also when it was left while I was known by another name. */
export function mark(o: Obj, day: string, me: readonly [string, ...string[]]): Record<string, Json> {
  const mine = me.map((id) => `d_${day}_${id}`), there = mine.filter((f) => o[f] === true)
  return there.length ? Object.fromEntries(there.map((f) => [f, false])) : { [mine[0]!]: true }
}
/** Who is in on that day. */
export function marked(o: Obj, day: string): string[] {
  const p = `d_${day}_`, l: string[] = []
  if (isDay(day)) for (const k in o) if (o[k] === true && k.startsWith(p)) l.push(k.slice(p.length))
  return l.sort()
}

const said = new Map<string, string>(), writers = new Map<string, Intl.DateTimeFormat>()
/** A day in words, written once: short on a card, whole on its sheet. */
export function dayName(day: string, whole = false): string {
  const key = `${language.id} ${whole} ${day}`
  let s = said.get(key)
  if (s) return s
  const id = `${language.id} ${whole}`
  let w = writers.get(id)
  if (!w) writers.set(id, (w = new Intl.DateTimeFormat(language.id, whole ? { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' } : { day: 'numeric', month: 'short', timeZone: 'UTC' })))
  s = w.format(new Date(`${day}T00:00:00Z`)); s = whole ? s[0]!.toUpperCase() + s.slice(1) : s
  if (said.size > 2000) said.clear()
  said.set(key, s)
  return s
}
