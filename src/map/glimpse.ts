import type { Obj } from '../core/document.ts'
import type { Theme } from '../ports/theme.ts'
import type { Rect } from './pack.ts'
import type { Head, Space, Thing } from './scene.ts'

/** What a closed space lets one see of what it has: a few things and spaces, the biggest. */
export interface Inside { readonly things: readonly Thing[]; readonly spaces: readonly Space[] }
export type Item = { readonly id: string; readonly x: number; readonly y: number; readonly size: number; /** Height divided by width. */ readonly ratio: number } & ({ readonly t: Thing; readonly s?: undefined } | { readonly s: Space; readonly t?: undefined })

/** Making something bigger puts it in the window: there is nothing else to choose. When there are both spaces and things, at least one of each. */
export function biggest({ things, spaces }: Inside, n: number, ratio: (o: Obj, wear: Theme) => number, hidden: ReadonlySet<string> = new Set()): Item[] {
  const all = [
    ...spaces.map((s): Item => ({ id: s.id, x: s.x, y: s.y, size: 4 * s.r * s.r, ratio: 1, s })),
    ...things.map((t): Item => { const h = ratio(t.o, t.wear); return { id: t.o.id, x: t.x, y: t.y, size: t.w * t.w * h, ratio: h, t } }),
  ].filter((i) => !hidden.has(i.id)).sort((a, b) => b.size - a.size), out = all.slice(0, n)
  for (const kind of ['s', 't'] as const) if (n > 1 && out.length === n && !out.some((i) => i[kind])) { const i = all.find((i) => i[kind]); if (i) out[n - 1] = i }
  return out
}

type Unit = readonly [x: number, y: number, w: number, h: number]
/** Cuts the box in two, and each half again: the way that leaves them biggest, and along the side on which they are farthest from each other. */
function cut(l: readonly Item[], w: number, h: number): { readonly cost: number; readonly at: ReadonlyMap<Item, Unit> } {
  if (l.length < 2) return { cost: l.reduce((_, i) => -Math.log(Math.min(w, h / i.ratio)), 0), at: new Map(l.map((i) => [i, [0, 0, 1, 1]])) }
  const spread = (k: 'x' | 'y'): number => Math.max(...l.map((i) => i[k])) - Math.min(...l.map((i) => i[k])), most = Math.max(spread('x'), spread('y')) || 1
  let best: ReturnType<typeof cut> | undefined
  for (const k of ['x', 'y'] as const) {
    const row = [...l].sort((a, b) => a[k] - b[k])
    for (let i = 1; i < row.length; i++) {
      const q = i / row.length, a = k === 'x' ? cut(row.slice(0, i), w * q, h) : cut(row.slice(0, i), w, h * q), b = k === 'x' ? cut(row.slice(i), w * (1 - q), h) : cut(row.slice(i), w, h * (1 - q)), cost = a.cost + b.cost + 0.5 * (1 - spread(k) / most)
      if (best && cost >= best.cost) continue
      const at = new Map<Item, Unit>()
      for (const [o, [x, y, w, h]] of a.at) at.set(o, k === 'x' ? [x * q, y, w * q, h] : [x, y * q, w, h * q])
      for (const [o, [x, y, w, h]] of b.at) at.set(o, k === 'x' ? [q + x * (1 - q), y, w * (1 - q), h] : [x, q + y * (1 - q), w, h * (1 - q)])
      best = { cost, at }
    }
  }
  return best!
}
const cuts = new WeakMap<readonly Item[], Map<number, readonly Unit[]>>()
/** Where each goes in a box: as they are inside, only closer to each other. */
export function arrange(l: readonly Item[], box: Rect): Rect[] {
  let known = cuts.get(l)
  if (!known) cuts.set(l, (known = new Map()))
  const key = Math.round(Math.log(box.w / box.h) * 8)
  let at = known.get(key)
  if (!at) { const c = cut(l, Math.exp(key / 8), 1).at; known.set(key, (at = l.map((i) => c.get(i)!))) }
  return at.map(([x, y, w, h]) => ({ x: box.x + x * box.w, y: box.y + y * box.h, w: w * box.w, h: h * box.h }))
}

/** How many are kept: as many as the widest screen shows. */
export const MOST = 4
const TEXT = 240, LIMIT = 2400
/** Only what is needed to draw it small. A thing may be very long, and this is kept for every space. */
export function shorten(o: Obj): Obj {
  const out: Record<string, unknown> = {}
  for (const k in o) out[k] = typeof o[k] === 'string' && k !== 'ref' && k !== 'cover' ? o[k].slice(0, TEXT) : o[k]
  const size = (v: unknown): number => JSON.stringify(v)?.length ?? 0
  for (const [k] of size(out) > LIMIT ? Object.entries(out).filter(([k]) => !['id', 'type', 'x', 'y', 'w'].includes(k)).sort((a, b) => size(b[1]) - size(a[1])) : []) { delete out[k]; if (size(out) <= LIMIT) break }
  return out as Obj
}
/** The summary of a space, to draw it from outside without reading it the next time. */
export function summary(s: Space, ratio: (o: Obj, wear: Theme) => number, brief: (o: Obj) => Obj): NonNullable<Head['inside']> {
  const l = biggest(s, MOST, ratio)
  return { things: l.flatMap((i) => (i.t ? [shorten(brief(i.t.o))] : [])), spaces: l.flatMap(({ s: k }) => (k ? [{ id: k.id, type: 'space', name: k.name.slice(0, TEXT), color: k.color, x: k.x, y: k.y, r: k.r, look: k.look, ...(k.dress && { theme: k.dress }) }] : [])) }
}
