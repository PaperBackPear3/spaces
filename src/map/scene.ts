import type { Store } from '../core/store.ts'
import { read, type Doc, type Json, type Obj } from '../core/document.ts'
import type { Theme } from '../ports/theme.ts'
import { seedOf } from '../core/math.ts'
import type { Inside } from './glimpse.ts'

/**
 * Two kinds of document. "map" is mine: where I keep each space, the colours only I see, the dump, the sheet.
 * The others are the spaces, one document each: that is what gets shared, with everything inside.
 */
export const MAP = 'map'
export const DUMP = 'dump'

export interface Thing { readonly o: Obj; readonly doc: string; readonly x: number; readonly y: number; readonly w: number; /** Its own look, as it was written: `null` when it follows what is around it. */ readonly dress: Json; /** The one I have given it only for me: `'around'` when for me it follows what is around it. */ readonly own: Json; /** Of the two, the one I see: `null` when it follows what is around it. */ worn: Json; /** What it is drawn with. */ wear: Theme }
/** Whatever can have a look of its own. */
export type Dressed = Pick<Thing, 'dress' | 'own' | 'worn' | 'doc'>
export interface Face { readonly letter: string; readonly color: string }
export interface Person { readonly name: string; readonly color: string }
const NOBODY: ReadonlyMap<string, Person> = new Map(), NOWHERE: Frame = { X: 0, Y: 0, R: 1 }
/** A place on the whole map: what is in it is told from its middle, against its radius. */
export interface Frame { X: number; Y: number; R: number }
export interface Space extends Frame {
  readonly id: string
  readonly doc: string
  readonly name: string
  readonly color: string
  readonly mine: string | null
  readonly seed: number
  /** The first identifier it had, when it is another one now: the seed comes from there. */
  readonly look: string
  /** The look somebody has given to this space, as it was written, and whose it is: `null` when it follows what is around it. */
  readonly dress: Json
  /** The one I have given it only for me, and which of the two I see: see `Thing`. */
  readonly own: Json
  worn: Json
  /** The looks that others have given in here are not for me. */
  readonly plain: boolean
  /** What everything in it looks like, and what it is made of itself. The place it is in gives it its shape: that is `out`. */
  wear: Theme
  out: Theme
  /** Only its name is seen from outside: chosen by me, for me. */
  readonly shut: boolean
  /** The biggest of what is inside, while the rest has not been read. */
  readonly brief: Inside | null
  readonly parent: Space | null
  readonly spaces: Space[]
  readonly things: Thing[]
  readonly people: number
  /** Who is in, only for shared spaces: first letter and colour. */
  readonly faces: readonly Face[]
  /** The same people by id, with their whole name. */
  readonly who: ReadonlyMap<string, Person>
  /** False while what is inside has not been read yet: name, colour and place are already right. */
  readonly ready: boolean
  /** Inside its parent, which has radius 1. */
  x: number; y: number; r: number
  /** Among the tiles: which comes first, and how many shares it takes. They have their own numbers, so moving a tile moves nothing in another look. */
  readonly order: number
  size: number
  /** When it is a tile: half its width and half its height on the map, and how big it is, against the screen, when one is in the space around it. */
  tile: { hw: number; hh: number; rest: number } | null
  /** How many times bigger it gets while it opens, when it is not a tile but has tiles inside: they need the whole screen. */
  bloom: number
  /** Where its things lie: on the space itself, or on the part of it that the tiles leave free. */
  table: Frame
}

/** Until `wear` says what each space has on. */
const NAKED = null as unknown as Theme
const num = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? v : d)
/** A size: never zero or less, or the map could not be framed any more. */
const size = (v: unknown, d: number) => (num(v, d) > 0 ? num(v, d) : d)
const str = (v: unknown, d = '') => (typeof v === 'string' ? v : d)
/** The other people's documents may hold anything: a colour the theme cannot read must not reach it. */
const hex = (v: unknown) => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v : undefined)

/** From left to right and then down, as one reads: said by where a space is and by nothing else, so the others do not move it. */
const orderOf = (o: Obj, x: number, y: number, unit: number): number => num(o['order'], (y + 0.35 * x) / unit)
/** The three sizes of a tile. Until somebody chooses, the nearest to how big the space is. */
const sizeOf = (o: Obj, r: number, unit: number): number => { const v = o['size']; return v === 1 || v === 2 || v === 4 ? v : r < unit * 0.7 ? 1 : r < unit * 1.4 ? 2 : 4 }

/** What a closed space shows. Kept aside, so the map can be drawn without reading what is inside. */
export interface Head { readonly name: string; readonly color: string; /** The look it has, when it has one of its own. */ readonly theme?: Json; /** The biggest of what is inside, when it is seen from outside too. */ readonly inside?: { readonly things: readonly Obj[]; readonly spaces: readonly Obj[] } }

/** The objects of a document, by parent. Worked out again only when that document changes: the others keep theirs. */
interface Parsed { readonly rev: number; readonly base: Obj | undefined; readonly children: ReadonlyMap<string, readonly Obj[]> }
const parsed = new WeakMap<Doc, Parsed>()
const NOTHING: Omit<Parsed, 'rev'> = { base: undefined, children: new Map() }
function parse(d: Doc, rev: number): Parsed {
  let p = parsed.get(d)
  if (p?.rev === rev) return p
  // parents first: a document merged by several people has no guaranteed order
  const children = new Map<string, Obj[]>()
  for (const k in d.objects) { const c = k === d.id ? undefined : read(d, k); if (c) { const q = str(c['parent']); (children.get(q) ?? children.set(q, []).get(q)!).push(c) } }
  for (const l of children.values()) l.sort((a, b) => num(a['z'], 0) - num(b['z'], 0))
  parsed.set(d, (p = { rev, base: read(d, d.id), children }))
  return p
}

const empty = (): Space => ({ id: MAP, doc: MAP, name: '', color: '', mine: null, seed: 0, look: '', shut: false, dress: null, own: null, worn: null, plain: false, wear: NAKED, out: NAKED, bloom: 1, brief: null, parent: null, spaces: [], things: [], people: 1, faces: [], who: NOBODY, ready: true, x: 0, y: 0, r: 1, X: 0, Y: 0, R: 1, order: 0, size: 1, tile: null, table: { X: 0, Y: 0, R: 1 } })
const dressOf = (o: Obj): Json => (o['theme'] && typeof o['theme'] === 'object' ? o['theme'] : null)
const ownOf = (me: Obj | undefined): Json => (me?.['theme'] === 'around' ? 'around' : me ? dressOf(me) : null)
/** What is only mine is on my map, whatever document the thing is in. */
const thing = (map: Doc, o: Obj, doc: string): Thing => ({ o, doc, x: num(o['x'], 0), y: num(o['y'], 0), w: size(o['w'], 0.3), dress: dressOf(o), own: ownOf(read(map, `mine_${o.id}`)), worn: null, wear: NAKED })
/** `at` is where its place is written. */
const maker = (map: Doc, colors: readonly string[]) => (o: Obj, at: Obj, doc: string, parent: Space, x: number, y: number, r: number, people: number, who: ReadonlyMap<string, Person>, ready = true): Space => {
  const me = read(map, `mine_${o.id}`), s: Space = {
    id: o.id, doc, name: str(o['name']), color: hex(o['color']) ?? colors[0]!, mine: hex(me?.['color']) ?? null, shut: me?.['closed'] === 'name', look: str(o['look']) || o.id, dress: dressOf(o), own: ownOf(me), worn: null, plain: !!me?.['plain'], wear: parent.wear, out: parent.wear, bloom: 1, brief: null,
    // one that has changed document has a new id, and keeps its shape
    seed: seedOf(str(o['look']) || o.id), parent, spaces: [], things: [], people, who, faces: [...who.values()].map(({ name, color }) => ({ letter: ([...name][0] ?? '?').toUpperCase(), color })), ready, x, y, r, X: 0, Y: 0, R: 0,
    order: orderOf(at, x, y, parent.parent ? 0.22 : 150), size: sizeOf(at, r, parent.parent ? 0.22 : 150), tile: null, table: NOWHERE,
  }
  s.table = s
  place(s)
  return s
}
type Make = ReturnType<typeof maker>
/** One that has not been read: what is known of it from the last time. */
function unread(map: Doc, make: Make, id: string, doc: string, h: Head | undefined, at: Obj, parent: Space, x: number, y: number, r: number, people: number): Space {
  const s = make({ id, type: 'space', look: at['look'] ?? '', name: h?.name ?? '', color: h?.color ?? null, theme: h?.theme ?? null }, at, doc, parent, x, y, r, people, NOBODY, false)
  if (h?.inside) (s as { brief: Inside }).brief = { things: h.inside.things.map((t) => thing(map, t, doc)), spaces: h.inside.spaces.map((k) => make(k, k, doc, s, num(k['x'], 0), num(k['y'], 0), size(k['r'], 0.22), 1, NOBODY, false)) }
  return s
}
/** A space inside another that has not been read, out of its place: enough to show it in a circle. */
export function aside(store: Store, colors: readonly string[], id: string, doc: string, h: Head): Space | undefined {
  const map = store.doc(MAP)
  return map && unread(map, maker(map, colors), id, doc, h, { id, type: 'space' }, empty(), 0, 0, 1, 1)
}

/** Builds the tree of spaces from the documents. Cheap, and done again only when something changes. */
export function build(store: Store, colors: readonly string[], heads: ReadonlyMap<string, Head> = new Map()): Space {
  const root = empty(), map = store.doc(MAP)
  if (!map) return root
  const make = maker(map, colors), add = (...a: Parameters<Make>): Space => { const s = make(...a); a[3].spaces.push(s); return s }, put = (o: Obj, doc: string, s: Space) => s.things.push(thing(map, o, doc))

  for (const id in map.objects) {
    const o = read(map, id)
    if (!o) continue
    if (o['parent'] === MAP) put(o, MAP, root)
    if (o.type !== 'place') continue
    const at = [num(o['x'], 0), num(o['y'], 0), size(o['r'], 150)] as const
    if (store.has(id) && !store.loaded(id)) { root.spaces.push(unread(map, make, id, id, heads.get(id), o, root, ...at, Math.max(1, store.people(id).length))); continue }
    const d = store.doc(id), { base, children } = d ? parse(d, store.rev(id)) : NOTHING
    if (!d || !base) continue
    const inside = store.people(id), people = Math.max(1, inside.length), me = read(map, 'me')
    const who = people < 2 ? NOBODY : new Map(inside.map((p, i): [string, Person] => {
      const o = p.me ? me : read(d, `person_${p.id}`)
      return [p.id, { name: str(o?.['name']) || p.name, color: hex(o?.['color']) ?? colors[(i * 3 + 5) % colors.length]! }]
    }))
    const fill = (s: Space, path: ReadonlySet<string>) => {
      for (const c of children.get(s.id) ?? []) {
        if (c.type !== 'space') put(c, id, s)
        else if (!path.has(c.id)) fill(add(c, c, id, s, num(c['x'], 0), num(c['y'], 0), size(c['r'], 0.22), people, who), new Set(path).add(c.id))
      }
    }
    fill(add(base, o, id, root, ...at, people, who), new Set([id]))
  }
  root.things.sort((a, b) => num(a.o['z'], 0) - num(b.o['z'], 0))
  return root
}

/** What `s` looks like, and each space and thing in it: `of` says it for the ones that have a look of their own, the others follow what is around them. `plain`: where I have hidden those given by others. */
export function wear(s: Space, mine: Theme, of: (k: Dressed, plain: boolean) => Theme | null, out = mine, plain = false): void {
  s.wear = mine; s.out = out; plain ||= s.plain
  const its = (k: Dressed, plain: boolean): Theme => ((k.dress || k.own) && of(k, plain)) || mine
  for (const t of s.things) t.wear = its(t, plain)
  for (const t of s.brief?.things ?? []) t.wear = its(t, plain)
  for (const k of s.spaces) wear(k, its(k, plain || k.plain), of, mine, plain)
  for (const k of s.brief?.spaces ?? []) wear(k, its(k, plain || k.plain), of, mine, plain)
}

/** Works out where a space is on the whole map, together with everything inside. */
export function place(s: Space): void {
  const p = s.parent
  if (p) { s.X = p.X + s.x * p.R; s.Y = p.Y + s.y * p.R; s.R = s.r * p.R }
  s.spaces.forEach(place)
}

/** The radius that the numbers inside a space are told against. The map itself has none: there they are pixels. */
export const unit = (s: Space): number => (s.parent ? s.R : 1)
/** Takes it somewhere else, with everything inside as it is. */
export function put(s: Space, X: number, Y: number, R: number): void {
  const from = { X: s.X, Y: s.Y, R: s.R }, f = R / from.R, move = (q: Frame): void => { q.X = X + (q.X - from.X) * f; q.Y = Y + (q.Y - from.Y) * f; q.R *= f }
  for (const k of all(s)) { move(k); if (k.table !== k) move(k.table); if (k.tile) k.tile = { ...k.tile, hw: k.tile.hw * f, hh: k.tile.hh * f } }
}

export const colorOf = (s: Space): string => s.mine ?? s.color
export const pathOf = (s: Space): Space[] => { const p: Space[] = []; for (let k: Space | null = s; k?.parent; k = k.parent) p.unshift(k); return p }
export function* all(s: Space): Generator<Space> { yield s; for (const k of s.spaces) yield* all(k) }
/** Where everything is, by id. Built the first time somebody asks: while drawing, looking through the whole map for each photo would cost more than the photo. */
const indexes = new WeakMap<Space, { spaces: Map<string, Space>; things: Map<string, { s: Space; t: Thing }>; briefs: Map<string, { s: Space; t: Thing }> }>()
function indexOf(root: Space) {
  let i = indexes.get(root)
  if (!i) {
    i = { spaces: new Map(), things: new Map(), briefs: new Map() }
    for (const s of all(root)) { if (!i.spaces.has(s.id)) i.spaces.set(s.id, s); for (const t of s.things) if (!i.things.has(t.o.id)) i.things.set(t.o.id, { s, t }); for (const t of s.brief?.things ?? []) i.briefs.set(t.o.id, { s, t }) }
    indexes.set(root, i)
  }
  return i
}
export const findSpace = (root: Space, id: string): Space | undefined => indexOf(root).spaces.get(id)
export const findThing = (root: Space, id: string): { s: Space; t: Thing } | undefined => indexOf(root).things.get(id)
/** One of those that are only seen from outside: there is nothing one can do with it. */
export const findBrief = (root: Space, id: string): { s: Space; t: Thing } | undefined => indexOf(root).briefs.get(id)
