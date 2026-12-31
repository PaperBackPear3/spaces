import { read, type Doc, type Json, type Obj } from '../../../src/core/document.ts'
import { LONG, MOST, after, changed, isDay, isIn, linesOf, type Line } from '../../../src/content/lines.ts'
import { kindOf } from '../../../src/core/kinds.ts'
import { room, spot } from '../../../src/map/room.ts'
import { CRAYONS } from '../../../src/themes/crayons.ts'

/** The first page of a person: what is not in any space. */
export const MAP = 'map'
/** About how much an agent can read in one go. Past this, one space inside at a time. */
const MUCH = 60_000
/** And of names of spaces, apart: they are what one asks with for the rest. */
const NAMES = 20_000
/** One inside the other, more than anybody makes. */
const DEEP = 30
/** The names of things are drawn by the app. Something else was written by hand, and an agent would read it as if we had said it. */
const OURS = /^[\w-]{1,40}$/

const str = (v: unknown, long: number): string | undefined => (typeof v === 'string' && v.trim() ? v.slice(0, long) : undefined)
const num = (v: unknown, d: number): number => (typeof v === 'number' && Number.isFinite(v) ? v : d)

/** Whether it is something that people see in a space: the rest is for the app. */
const drawn = (o: Obj): boolean => typeof o['parent'] === 'string' && !['person', 'place', 'at'].includes(o.type) && OURS.test(o.id) && OURS.test(o.type)

/** Where things are, by what they are in. What is not drawn has no place, so it is never here: who the people are, which file is which, the key the devices talk with. */
function inside(d: Doc): Map<string, Obj[]> {
  const all = new Map<string, Obj[]>()
  for (const id in d.objects) { const o = id === d.id ? undefined : read(d, id), p = o?.['parent']; if (o && typeof p === 'string' && drawn(o)) (all.get(p) ?? all.set(p, []).get(p)!).push(o) }
  return all
}

/** What an agent is told of a card: a list of what may go out, so that a new field stays in until somebody puts it here. */
export function told(o: Obj, me: string): Record<string, Json> | null {
  if (!drawn(o)) return null
  const base = { id: o.id, type: o.type }
  if (o.type === 'note') return { ...base, text: str(o['text'], 5000) ?? '' }
  if (o.type === 'link') return { ...base, url: str(o['url'], 2000) ?? '', ...(str(o['title'], 300) && { title: str(o['title'], 300)! }) }
  if (o.type !== 'todo' && o.type !== 'calendar') return { ...base, ...(str(o['name'], 200) && { name: str(o['name'], 200)!, ...(o.type === 'file' && { kind: kindOf(str(o['name'], 200)!) ?? 'other' }) }) }
  const title = str(o['title'], 60)
  return {
    ...base, ...(title && { title }),
    lines: linesOf(o).map((l) => shownLine(l, me)), ...(o.type === 'calendar' && { marks: marks(o, me) }),
  }
}
/** Of the people on it, only how many: who they are is for the app. */
const shownLine = (l: Line, me: string): Record<string, Json> => ({ id: l.id, text: l.text, ...(l.todo ? { done: l.done !== null } : { note: true }), ...(l.day && { day: l.day }), ...(isIn(l, [me]) && { mine: true }), ...(l.who.length && { people: l.who.length }) })

const MARK = /^d_(\d{4}-\d\d-\d\d)_(.+)$/s
/** The days on which somebody has said that they are in: how many, and whether this person is one of them. */
function marks(o: Obj, me: string): Json[] {
  const days = new Map<string, { people: number; mine: boolean }>()
  for (const k in o) {
    const m = o[k] === true ? MARK.exec(k) : null
    if (!m || !isDay(m[1])) continue
    const d = days.get(m[1]) ?? { people: 0, mine: false }
    d.people++; d.mine ||= m[2] === me; days.set(m[1], d)
  }
  return [...days].sort(([a], [b]) => (a < b ? -1 : 1)).slice(0, 400).map(([day, d]) => ({ day, people: d.people, ...(d.mine && { mine: true }) }))
}

/** What is on the days from one to another, wherever it was written in a space, and the days on which this person has said that they are in. */
export function onDays(d: Doc, from: string, to: string, me: string): (Record<string, Json> & { readonly day: string })[] {
  const out: (Record<string, Json> & { readonly day: string })[] = [], within = (day: string | null): day is string => day !== null && day >= from && day <= to
  for (const all of inside(d).values()) for (const o of all) if (o.type === 'todo' || o.type === 'calendar') {
    for (const l of linesOf(o)) if (within(l.day)) out.push({ ...shownLine(l, me), day: l.day, card: o.id, line: l.id })
    if (o.type === 'calendar') for (const m of marks(o, me) as { day: string; mine?: true }[]) if (m.mine && within(m.day)) out.push({ day: m.day, card: o.id, marked: true })
  }
  for (const l of out) delete (l as Record<string, Json>)['id']
  return out
}

/** One space, or one of those inside it, with everything in it. `null`: there is no such one. */
export function describe(d: Doc, at: string, me: string): Record<string, Json> | null {
  const all = inside(d), seen = new Set<string>()
  let left = MUCH, names = NAMES
  const one = (id: string, deep = 0): Record<string, Json> | null => {
    const s = id === MAP ? null : read(d, id)
    if (id !== MAP && s?.type !== 'space') return null
    seen.add(id)
    const cards: Json[] = [], spaces: Json[] = []
    let cut = false
    for (const o of all.get(id) ?? []) {
      if (o.type === 'space') {
        if (seen.has(o.id)) continue
        const name = str(o['name'], 200) ?? null, size = o.id.length + (name?.length ?? 0) + 40
        if (size > names) { cut = true; continue }
        names -= size; spaces.push(left > 0 && deep < DEEP ? one(o.id, deep + 1)! : { id: o.id, name, cut: true }); continue
      }
      const c = told(o, me)!, size = JSON.stringify(c).length
      if (size > left) { cut = true; continue }
      left -= size; cards.push(c)
    }
    return { id, name: str(s?.['name'], 200) ?? null, cards, ...(spaces.length && { spaces }), ...(cut && { cut: true }) }
  }
  return one(at)
}

/** About how tall a card is for its width. Here nothing is drawn, so it is a guess, on the side of too much. */
const tall = (o: Obj): number => (o.type === 'todo' ? 0.3 + 0.2 * Math.min(14, linesOf(o).length || 1) : o.type === 'note' ? 0.35 + 0.14 * Math.min(14, Math.ceil((str(o['text'], 2000)?.length ?? 0) / 14)) : 1.25)

/** Where a new card goes: near the middle, with nothing under it. `null`: there is no such space. */
export function place(d: Doc, at: string, card: Obj): Record<string, Json> | null {
  const top = at === MAP
  if (!top && read(d, at)?.type !== 'space') return null
  const all = inside(d).get(at) ?? [], one = top ? 150 : 1, spaces = rounds(d, at, all)
  const w = (card.type === 'note' ? 0.34 : 0.5) * one, h = tall(card)
  const free = room({
    x: 0, y: 0, w, shapes: [[1, h], [0.8, h], [0.65, h], [0.4, h]], air: 0.03 * one, step: 0.03 * one, spaces,
    things: all.filter((o) => o.type !== 'space').map((o) => { const w = num(o['w'], 0.3 * one); return { x: num(o['x'], 0), y: num(o['y'], 0), w: w / 2, h: (w * tall(o)) / 2 } }),
    fits: (x, y, a, b) => top || Math.hypot(Math.abs(x) + a, Math.abs(y) + b) <= 1,
  }) ?? { x: 0, y: 0, w: w * 0.65 }
  return { ...free, parent: at, z: Date.now() }
}
function rounds(d: Doc, at: string, all: readonly Obj[]): { x: number; y: number; r: number }[] {
  const spaces = all.filter((o) => o.type === 'space').map((o) => ({ x: num(o['x'], 0), y: num(o['y'], 0), r: num(o['r'], 0.22) }))
  if (at === MAP) for (const id in d.objects) { const o = read(d, id); if (o?.type === 'place') spaces.push({ x: num(o['x'], 0), y: num(o['y'], 0), r: num(o['r'], 150) }) }
  return spaces
}

/** Where a new space goes, as when it is made in the app. `null`: there is no such place. */
export function spaceAt(d: Doc, at: string): Record<string, Json> | null {
  if (at !== MAP && read(d, at)?.type !== 'space') return null
  const all = inside(d).get(at) ?? [], top = at === MAP
  return { ...spot(0, 0, top ? 150 : 0.22, rounds(d, at, all), all.filter((o) => o.type !== 'space').map((o) => ({ x: num(o['x'], 0), y: num(o['y'], 0), w: num(o['w'], top ? 45 : 0.3) }))) }
}
/** A new space, in a colour that nobody next to it has. Those on the first page are not known from there: any will do. */
export function newSpace(name: string, d?: Doc, at?: string): Record<string, Json> {
  const used = d && at ? [read(d, at), ...(inside(d).get(at) ?? [])].map((o) => o?.['color']) : [], free = CRAYONS.filter((c) => !used.includes(c)), l = free.length ? free : CRAYONS
  return { type: 'space', name: flat(name, 60), color: l[Math.floor(Math.random() * l.length)]! }
}

export interface NewLine { readonly text: string; readonly day?: string | undefined; readonly todo?: boolean | undefined }
export const flat = (s: string, long = LONG): string => s.replace(/\s+/g, ' ').trim().slice(0, long)
/** What to write on a card for these lines, after the ones it has. `null`: they do not all fit. */
export function lines(l: readonly NewLine[], ids: readonly string[], card?: Obj): Record<string, Json> | null {
  const there = card ? linesOf(card) : [], from = after(there)
  if (there.length + l.length > MOST) return null
  return Object.assign({}, ...l.map((k, i) => changed(ids[i]!, { text: flat(k.text), order: from + i, ...(k.day && { day: k.day }), ...(k.todo !== undefined && { todo: k.todo }) }))) as Record<string, Json>
}
export { isDay }
