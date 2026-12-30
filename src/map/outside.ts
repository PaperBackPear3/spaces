import type { Obj } from '../core/document.ts'
import type { Content, Outside } from '../ports/content.ts'
import { all, colorOf, type Space } from './scene.ts'

/**
 * What is in the spaces that is worth knowing from outside: what to do, what has a day, whose turn it is. Each kind of thing says its own (`Content.outside`), and here nobody knows which kinds there are.
 * It is kept aside by document, because the closed ones are not in memory: they are read once, and then only when they change.
 */
export interface Noted {
  /** The thing it is on, and the innermost space around it, as it was the last time. */
  readonly card: string
  readonly in: string
  readonly name: string
  readonly color: string
  readonly it: Outside
}
export interface Row extends Noted {
  readonly doc: string
  /** For me: I am on it, or nobody is. */
  readonly mine: boolean
  /** It waits for me and for nobody else: I am on it, or nobody is and I am alone in there. In a group what is of nobody would keep the number up whatever I do. */
  readonly counts: boolean
  /** Only to look at: there is nothing to tick. */
  readonly locked: boolean
}

/** As many as one document can say, and as long as each can be: it may have been written by anybody. */
export const MOST = 400, LONG = 200
const DAY = /^\d{4}-\d\d-\d\d$/

/** Only what is as it should be, whatever is in the thing or was kept aside. */
function checked(it: Outside): Outside | null {
  if (!it || typeof it.id !== 'string' || typeof it.text !== 'string') return null
  const text = it.text.slice(0, LONG * 2).replace(/\s+/g, ' ').trim().slice(0, LONG), who = Array.isArray(it.who) ? it.who.filter((w) => typeof w === 'string').slice(0, 20) : []
  return text ? { id: it.id, text, ...(it.todo === true && { todo: true }), ...(typeof it.day === 'string' && DAY.test(it.day) && { day: it.day }), ...(who.length && { who }) } : null
}

/** Those of one place, with what is inside it. `of`: how that kind of thing is, fetched if it has to be. What is over is left out: a calendar gathers it for years. One that cannot be understood stops only itself. */
export async function collect(spaces: Iterable<Space>, of: (type: string) => Promise<Content | undefined>, say: (c: Content, o: Obj) => ReturnType<NonNullable<Content['outside']>>, today: string): Promise<Noted[]> {
  const l: Noted[] = []
  for (const s of [...spaces]) for (const { o } of s.things) try {
    const c = await of(o.type)
    if (!c?.outside) continue
    for (const k of await say(c, o)) { const it = checked(k), n = it && { card: o.id, in: s.id, name: s.name, color: colorOf(s), it }; if (n && whenIs(n, today)) l.push(n) }
  } catch (e) { console.error(`${o.type} ${o.id}`, e) }
  // if they are too many, those that come first
  return l.length > MOST ? l.sort(byDay).slice(0, MOST) : l
}
export const insideOf = (s: Space): Iterable<Space> => all(s)
const END = '9999', byDay = (a: Noted, b: Noted): number => { const x = a.it.day ?? END, y = b.it.day ?? END; return x < y ? -1 : x > y ? 1 : 0 }

/** What each document had to say, and what it was worked out from. */
export class Kept {
  readonly #of = new Map<string, { readonly l: readonly Noted[]; readonly from: string }>()
  /** From the last time: good until the document is read again. */
  load(text: string): void {
    const all = JSON.parse(text) as Record<string, Noted[]>
    for (const [doc, l] of Object.entries(all)) if (Array.isArray(l)) this.#of.set(doc, { from: '', l: l.slice(0, MOST).flatMap((n) => { const it = checked(n?.it); return it ? [{ card: String(n.card), in: String(n.in), name: String(n.name), color: /^#[0-9a-f]{6}$/i.test(n.color) ? n.color : '#ffffff', it }] : [] }) })
  }
  save(): string { return JSON.stringify(Object.fromEntries([...this.#of].map(([doc, { l }]) => [doc, l]))) }
  has(doc: string): boolean { return this.#of.has(doc) }
  from(doc: string): string | undefined { return this.#of.get(doc)?.from }
  of(doc: string): readonly Noted[] { return this.#of.get(doc)?.l ?? [] }
  /** Tells whether anything is different. */
  set(doc: string, l: readonly Noted[], from: string): boolean { const was = this.#of.get(doc); this.#of.set(doc, { l, from }); return !was || JSON.stringify(was.l) !== JSON.stringify(l) }
  /** Only those are still on my map. */
  only(docs: ReadonlySet<string>): boolean { let any = false; for (const d of this.#of.keys()) if (!docs.has(d)) { this.#of.delete(d); any = true } return any }
}

/** Whose it is. `me`: all the names I have had. In a place that is `locked` I am only looking: nothing there waits for me. */
export function forMe(it: Outside, me: readonly (string | undefined)[], alone: boolean, locked: boolean): { readonly mine: boolean; readonly counts: boolean } {
  const on = !!it.who?.some((w) => me.includes(w))
  return { mine: on || (!it.who && !locked), counts: !locked && (on || (!it.who && alone)) }
}

export type When = 'late' | 'today' | 'soon' | 'someday'
/** Which part of the list it goes in. What only had its day is over when the day is. */
export const whenIs = ({ it }: Noted, today: string): When | null => (!it.day ? 'someday' : it.day === today ? 'today' : it.day > today ? 'soon' : it.todo ? 'late' : null)
/** In the order in which they matter: first what is late, then the days as they come, then the rest. */
export function sections(rows: readonly Row[], today: string): readonly (readonly [When, readonly Row[]])[] {
  const l: Record<When, Row[]> = { late: [], today: [], soon: [], someday: [] }
  for (const r of rows) { const w = whenIs(r, today); if (w) l[w].push(r) }
  l.late.sort(byDay); l.soon.sort(byDay)
  return (Object.entries(l) as [When, Row[]][]).filter(([, k]) => k.length)
}
/** What is for me, still to do, and cannot wait for tomorrow. */
export const pressing = (rows: readonly Row[], today: string): number => rows.filter((r) => { const w = r.counts && r.it.todo && whenIs(r, today); return w === 'late' || w === 'today' }).length
