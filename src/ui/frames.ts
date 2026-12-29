import type { Rect } from '../map/pack.ts'

/** Above each pane there is a strip for its title: it never lies over what is in it. */
export const TITLE = 50
/** More than these would be too small to work in. */
export const MOST = 4
const cut = (r: Rect, across: boolean, k: number): readonly [Rect, Rect] => across
  ? [{ ...r, w: r.w * k }, { ...r, x: r.x + r.w * k, w: r.w * (1 - k) }]
  : [{ ...r, h: r.h * k }, { ...r, y: r.y + r.h * k, h: r.h * (1 - k) }]

/**
 * How two, three or four of them share `a`, each with its title. The one in use (`f`) takes the most; nobody changes place when another one grows.
 * `corner` is where the buttons at the top right begin: when a title would end up under them, everything starts below.
 */
export function frames(n: number, f: number, a: Rect, corner: { readonly x: number; readonly y: number }): Rect[] {
  const l = share(n, f, a), low = l.some((r) => r.y < corner.y && corner.x - r.x < Math.min(170, r.w))
  return low ? share(n, f, { ...a, y: corner.y, h: a.h - corner.y + a.y }) : l
}
function share(n: number, f: number, a: Rect): Rect[] {
  if (n < 2) return [a]
  // a phone on its side: one next to the other
  if (a.h < 400) { const w = a.w / (n + 1); return Array.from({ length: n }, (_, i) => ({ ...a, x: a.x + w * (i + (i > f ? 1 : 0)), w: w * (i === f ? 2 : 1) })) }
  // of three, one is alone on its side: the other two need a bigger one, or the one in use would be smaller than it
  const wide = a.w >= 700 && n !== 3, big = wide ? 0.6 : 0.64, part = wide ? 0.56 : big, q = (has: boolean, k = big): number => (has ? k : 1 - k), flat = a.w > a.h
  const [x, y] = cut(a, n === 4 || flat, q(n === 4 ? f === 0 || f === 2 : f === 0))
  if (n === 2) return [x, y]
  if (n === 3) return [x, ...cut(y, !flat, f === 0 ? 0.5 : q(f === 1, part))]
  const l = cut(x, false, f === 0 || f === 2 ? q(f === 0, part) : 0.5), r = cut(y, false, f === 1 || f === 3 ? q(f === 1, part) : 0.5)
  return [l[0], r[0], l[1], r[1]]
}
/** The part of it where the map is. */
export const inner = (r: Rect): Rect => ({ x: r.x + 4, y: r.y + TITLE, w: r.w - 8, h: r.h - TITLE - 4 })
