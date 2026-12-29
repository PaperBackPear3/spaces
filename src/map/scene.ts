import type { Store } from '../core/store.ts'
import { read, type Obj } from '../core/document.ts'
import { seedOf } from '../core/math.ts'

/**
 * Two kinds of document. "map" is mine: where I keep each space, the colours only I see, the dump, the sheet.
 * The others are the spaces, one document each: that is what gets shared, with everything inside.
 */
export const MAP = 'map'
export const DUMP = 'dump'
export const UNNAMED = 'da nominare'

export interface Thing { readonly o: Obj; readonly doc: string; readonly x: number; readonly y: number; readonly w: number }
export interface Face { readonly letter: string; readonly color: string }
export interface Space {
  readonly id: string
  readonly doc: string
  readonly name: string
  readonly color: string
  readonly mine: string | null
  readonly seed: number
  readonly parent: Space | null
  readonly spaces: Space[]
  readonly things: Thing[]
  readonly people: number
  /** Who is in, only for shared spaces: first letter and colour. */
  readonly faces: readonly Face[]
  /** Inside its parent, which has radius 1. */
  x: number; y: number; r: number
  /** On the whole map. */
  X: number; Y: number; R: number
}

const num = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? v : d)
const str = (v: unknown, d = '') => (typeof v === 'string' ? v : d)

/** Builds the tree of spaces from the documents. Cheap, and done again only when something changes. */
export function build(store: Store, colors: readonly string[]): Space {
  const root: Space = { id: MAP, doc: MAP, name: '', color: '', mine: null, seed: 0, parent: null, spaces: [], things: [], people: 1, faces: [], x: 0, y: 0, r: 1, X: 0, Y: 0, R: 1 }
  const map = store.doc(MAP)
  if (!map) return root
  const add = (o: Obj, doc: string, parent: Space, x: number, y: number, r: number, people: number, faces: readonly Face[]): Space => {
    const s: Space = {
      id: o.id, doc, name: str(o['name']), color: str(o['color'], colors[0]), mine: str(read(map, `mine_${o.id}`)?.['color']) || null,
      seed: seedOf(o.id), parent, spaces: [], things: [], people, faces, x, y, r, X: 0, Y: 0, R: 0,
    }
    parent.spaces.push(s)
    place(s)
    return s
  }
  const put = (o: Obj, doc: string, s: Space) => s.things.push({ o, doc, x: num(o['x'], 0), y: num(o['y'], 0), w: num(o['w'], 0.3) })
  const sort = (s: Space) => s.things.sort((a, b) => num(a.o['z'], 0) - num(b.o['z'], 0))

  for (const id in map.objects) {
    const o = read(map, id)
    if (!o) continue
    if (o['parent'] === MAP) put(o, MAP, root)
    if (o.type !== 'place') continue
    const d = store.doc(id), base = d && read(d, id)
    if (!d || !base) continue
    // parents first: a document merged by several people has no guaranteed order
    const children = new Map<string, Obj[]>()
    for (const k in d.objects) { const c = k === id ? undefined : read(d, k); if (c) { const p = str(c['parent']); (children.get(p) ?? children.set(p, []).get(p)!).push(c) } }
    const inside = store.people(id), people = Math.max(1, inside.length), me = read(map, 'me')
    const faces = people < 2 ? [] : inside.map((p, i): Face => {
      const who = p.me ? me : read(d, `person_${p.id}`)
      return { letter: ([...(str(who?.['name']) || p.name)][0] ?? '?').toUpperCase(), color: str(who?.['color']) || colors[(i * 3 + 5) % colors.length]! }
    })
    const fill = (s: Space, path: ReadonlySet<string>) => {
      for (const c of children.get(s.id) ?? []) {
        if (c.type !== 'space') put(c, id, s)
        else if (!path.has(c.id)) fill(add(c, id, s, num(c['x'], 0), num(c['y'], 0), num(c['r'], 0.22), people, faces), new Set(path).add(c.id))
      }
      sort(s)
    }
    fill(add(base, id, root, num(o['x'], 0), num(o['y'], 0), num(o['r'], 150), people, faces), new Set([id]))
  }
  sort(root)
  return root
}

/** Works out where a space is on the whole map, together with everything inside. */
export function place(s: Space): void {
  const p = s.parent
  if (p) { s.X = p.X + s.x * p.R; s.Y = p.Y + s.y * p.R; s.R = s.r * p.R }
  s.spaces.forEach(place)
}

export const colorOf = (s: Space): string => s.mine ?? s.color
export const pathOf = (s: Space): Space[] => { const p: Space[] = []; for (let k: Space | null = s; k?.parent; k = k.parent) p.unshift(k); return p }
export function* all(s: Space): Generator<Space> { yield s; for (const k of s.spaces) yield* all(k) }
export function findSpace(root: Space, id: string): Space | undefined { for (const s of all(root)) if (s.id === id) return s; return undefined }
export function findThing(root: Space, id: string): { s: Space; t: Thing } | undefined { for (const s of all(root)) { const t = s.things.find((k) => k.o.id === id); if (t) return { s, t } } return undefined }
