import type { Theme } from '../ports/theme.ts'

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
/** Is a point, given from the middle, inside a space of radius `r`? */
export const contains = (t: Edge, seed: number, r: number, dx: number, dy: number): boolean => Math.hypot(dx, dy) < r * t.edge(seed, Math.atan2(dy, dx))
/** Goes around a space `gap` away from its edge, one point after the other. */
export function trace(t: Edge, seed: number, x: number, y: number, r: number, gap: number, to: (x: number, y: number) => void): void {
  for (const a of t.turns(seed)) { const d = r * t.edge(seed, a) + gap; to(x + Math.cos(a) * d, y + Math.sin(a) * d) }
}
