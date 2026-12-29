import { clamp } from '../core/math.ts'

/** Where a circle is on the screen; `w` is how much of the row belongs to it. */
export interface Slot { readonly x: number; readonly y: number; readonly r: number; readonly w: number }
export interface Row extends ReadonlyArray<Slot> { readonly left: number; readonly right: number; readonly top: number; readonly base: number }
export interface Growth {
  /** From 0, small, to 1, as big as it gets. */
  readonly p: number
  /** How much what is under the pointer swells, from 0 to 1. */
  readonly swell: number
  /** Where the pointer is, and where it was when the row began to grow. */
  readonly x: number | null
  readonly from: number | null
  /** A finger needs more room than a mouse. */
  readonly finger: boolean
  /** From 0 to 1: a finger is sliding along it, and only what is under it gets big. */
  readonly slim: number
}
export const FULL = 48, REST = { finger: 34, mouse: 26 }, SWOLLEN = 58
const SPACE = 10, SWELL = SWOLLEN - FULL, EDGE = 4, soft = (q: number): number => { const v = clamp(q, 0, 1); return v * v * (3 - 2 * v) }

/**
 * Where `n` circles are, side by side in the middle of `W`, on the line `base`. It behaves like a dock: small until one comes near, then it
 * grows around the pointer, so what one was about to touch stays under it.
 */
export function row(n: number, W: number, base: number, g: Growth): Row {
  const e = soft(g.p), mix = (a: number, b: number): number => a + (b - a) * e, d0 = g.finger ? REST.finger : REST.mouse, s0 = d0 + (g.finger ? 10 : 8), full = FULL - 10 * g.slim, s1 = full + SPACE - 2 * g.slim
  const small = W / 2 - (n * s0) / 2, long = n * s1, at = g.from === null ? 0 : clamp((g.from - small) / s0, 0, n), room = (v: number): number => clamp(v, EDGE, Math.max(EDGE, W - EDGE - long))
  const left = mix(small, room(g.from === null ? W / 2 - long / 2 : small + at * s0 - at * s1)), step = mix(s0, s1), size = mix(d0, full)
  const most = (SWELL + 10 * g.slim) * clamp(g.swell, 0, 1) * e, x = g.x === null ? 0 : clamp(g.x, left, left + n * step), middle = (i: number): number => left + (i + 0.5) * step
  const more = Array.from({ length: n }, (_, i) => (most && g.x !== null ? most * Math.max(0, 1 - (Math.abs(middle(i) - x) / (step * 2.1)) ** 2) ** 2 : 0))
  // what swells pushes the others away from the pointer, and not what is under it
  const pushed = (q: number): number => more.reduce((t, m, i) => t + m * clamp((q - left - i * step) / step, 0, 1), 0), here = pushed(x)
  const slots = more.map((m, i): Slot => { const w = step + m, d = size + m, l = left + i * step + pushed(left + i * step) - here; return { x: l + w / 2, y: base - d / 2, r: d / 2, w } })
  const first = slots[0], last = slots.at(-1)
  return Object.assign(slots, { left: first ? first.x - first.w / 2 : W / 2, right: last ? last.x + last.w / 2 : W / 2, top: base - size, base })
}
/** The one nearest to that point. */
export const nearest = (r: Row, x: number): number => r.reduce((m, s, i) => (Math.abs(s.x - x) < Math.abs(r[m]!.x - x) ? i : m), 0)
/** Over a circle, what is let go goes in; between two of them it takes that place, from 0 to as many as there are. */
export function dropOn(r: Row, x: number): { readonly on: number } | { readonly at: number } {
  if (!r.length) return { at: 0 }
  const i = nearest(r, x), d = x - r[i]!.x
  return Math.abs(d) <= r[i]!.r * 0.72 ? { on: i } : { at: d > 0 ? i + 1 : i }
}
