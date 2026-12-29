import type { Theme } from '../ports/theme.ts'
import type { Space } from './scene.ts'

/**
 * The shape of a space, in one place: who draws around it, who asks what was touched and who asks what it hides
 * all start from the same edge, so what is seen is what is touched. The theme only says where that edge is.
 */
export type Edge = Pick<Theme, 'edge' | 'turns'>

const reaches = new WeakMap<Edge, Map<number, { least: number; most: number }>>()
/** The nearest and the farthest point of the edge, with radius 1. */
export function reach(t: Edge, seed: number): { readonly least: number; readonly most: number } {
  let all = reaches.get(t)
  if (!all) reaches.set(t, (all = new Map()))
  let r = all.get(seed)
  if (!r) {
    const d = Array.from({ length: 180 }, (_, i) => t.edge(seed, (i / 90) * Math.PI))
    all.set(seed, (r = { least: Math.min(...d), most: Math.max(...d) }))
  }
  return r
}
/** How far its edge gets on each side, with radius 1. */
const sides = new WeakMap<Edge, Map<number, readonly [x0: number, x1: number, y0: number, y1: number]>>()
function box(t: Edge, seed: number): readonly [number, number, number, number] {
  let all = sides.get(t)
  if (!all) sides.set(t, (all = new Map()))
  let b = all.get(seed)
  if (!b) { const xs: number[] = [], ys: number[] = []; for (let i = 0; i < 360; i++) { const a = (i / 180) * Math.PI, d = t.edge(seed, a); xs.push(Math.cos(a) * d); ys.push(Math.sin(a) * d) } all.set(seed, (b = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)])) }
  return b
}
/** How far from the middle of a tile the corners of the screen are, for its shape: how much it grows while it opens, so as to be all there is around what is in it. */
const corners = new WeakMap<Edge, Map<number, number>>()
function growth(t: Edge, seed: number): number {
  let all = corners.get(t)
  if (!all) corners.set(t, (all = new Map()))
  let g = all.get(seed)
  if (g === undefined) {
    const [x0, x1, y0, y1] = box(t, seed), w = (x1 - x0) / 2, h = (y1 - y0) / 2, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2; g = 1
    // along the border of the screen, not only at its corners: a flower has its hollows in between
    for (let i = -4; i <= 4; i++) for (const [u, v] of [[i / 4, 1], [i / 4, -1], [1, i / 4], [-1, i / 4]] as const) for (let k = 1; k < 4; k += 0.05) if (contains(t, seed, 1, cx + (u * w) / k, cy + (v * h) / k)) { g = Math.max(g, k); break }
    all.set(seed, (g *= 1.04))
  }
  return g
}
/** How much there is to write on: the biggest box, with the proportions of the whole, that stays inside the edge. From the middle, with radius 1. */
const rooms = new WeakMap<Edge, Map<number, { readonly x: number; readonly y: number; readonly w: number; readonly h: number }>>()
export function room(t: Edge, seed: number): { readonly x: number; readonly y: number; readonly w: number; readonly h: number } {
  let all = rooms.get(t)
  if (!all) rooms.set(t, (all = new Map()))
  let r = all.get(seed)
  if (!r) {
    const [x0, x1, y0, y1] = box(t, seed), x = (x0 + x1) / 2, y = (y0 + y1) / 2, w = (x1 - x0) / 2, h = (y1 - y0) / 2
    let k = 1
    const fits = (k: number): boolean => { for (let i = -4; i <= 4; i++) for (const [u, v] of [[i / 4, 1], [i / 4, -1], [1, i / 4], [-1, i / 4]] as const) if (!contains(t, seed, 1.001, x + u * w * k, y + v * h * k)) return false; return true }
    while (k > 0.3 && !fits(k)) k -= 0.02
    all.set(seed, (r = { x, y, w: w * k, h: h * k }))
  }
  return r
}
/** How many times bigger than when it is just open a free space has to be, for a screen as wide as `hw` and as tall as `hh` on each side of its middle to be all in it. */
export function flood(t: Edge, seed: number, hw: number, hh: number): number {
  let g = 1
  for (let i = -4; i <= 4; i++) for (const [x, y] of [[(i / 4) * hw, hh], [(i / 4) * hw, -hh], [hw, (i / 4) * hh], [-hw, (i / 4) * hh]] as const) g = Math.max(g, Math.hypot(x, y) / t.edge(seed, Math.atan2(y, x)))
  return g * 1.04
}
/** Where the shape is and how much it is stretched: as a circle, or to fill its tile exactly. */
export interface Body { readonly x: number; readonly y: number; readonly rx: number; readonly ry: number }
export function body(t: Edge, s: Space, open = 0): Body {
  if (!s.tile) { const r = s.R * (1 + (s.bloom - 1) * open); return { x: s.X, y: s.Y, rx: r, ry: r } }
  const [x0, x1, y0, y1] = box(t, s.seed), g = open ? 1 + (growth(t, s.seed) - 1) * open : 1, rx = (2 * s.tile.hw * g) / (x1 - x0), ry = (2 * s.tile.hh * g) / (y1 - y0)
  return { x: s.X - ((x0 + x1) / 2) * rx, y: s.Y - ((y0 + y1) / 2) * ry, rx, ry }
}
/** Is a point, given from the middle, inside a space of radius `r`? */
export const contains = (t: Edge, seed: number, r: number, dx: number, dy: number): boolean => Math.hypot(dx, dy) < r * t.edge(seed, Math.atan2(dy, dx))
/** Goes around a space `gap` away from its edge, one point after the other. */
export function trace(t: Edge, seed: number, x: number, y: number, r: number, gap: number, to: (x: number, y: number) => void, ry = r): void {
  for (const a of t.turns(seed)) { const e = t.edge(seed, a); to(x + Math.cos(a) * (r * e + gap), y + Math.sin(a) * (ry * e + gap)) }
}
