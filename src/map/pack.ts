/** Something that takes part of a rectangle: `size` is how many shares it gets. */
export interface Part { readonly id: string; readonly size: number }
export interface Rect { readonly x: number; readonly y: number; readonly w: number; readonly h: number }
/** Who is with whom: first the band, then the pile inside it. And how big it was. */
export type Group = readonly [band: string, pile: string, size: number]
export type Groups = ReadonlyMap<string, Group>

/** How many at most in a band and in a pile: with more, they would become strips. */
const BAND = 6, PILE = 3
/** What it costs to part two that were together, or to join two that were not: about as much as one tile with a very bad shape. */
const MOVE = 2.5
/** A side shorter than this is hard to hit with a finger. */
const LEAST = 60
/** One side four times the other is already a strip: beyond that it costs more and more. */
const LONG = Math.log(4)

/**
 * Fills a rectangle with tiles, in order, whatever their sizes: no holes and no overlaps, ever, because nothing is placed.
 * The rectangle is cut in bands along its longer side, each band in piles, each pile in tiles, always in proportion to the sizes.
 * Of all the ways to cut, the one whose tiles have the shape nearest to that of the rectangle, so that going into one is a short way.
 *
 * `was` is how they were a moment ago. Changing one, few of the others should change place: whoever has to move is a cost, weighed with the rest.
 */
export function pack(parts: readonly Part[], W: number, H: number, was?: Groups): { readonly rects: Rect[]; readonly groups: Groups } {
  const n = parts.length, tall = H >= W, long = tall ? H : W, wide = tall ? W : H, ideal = Math.log(wide / long) / 2, sum = [0]
  for (const p of parts) sum.push(sum.at(-1)! + p.size)
  const all = sum[n]!, share = (a: number, b: number): number => sum[b]! - sum[a]!

  const old: (Group | undefined)[] = parts.map((p) => was?.get(p.id))
  // one that arrives between two of the same pile, or band, is with them
  parts.forEach((_, i) => { const a = old[i - 1], b = old[i] ? undefined : old.slice(i).find((o) => o); if (a && b && a[0] === b[0]) old[i] = a[1] === b[1] ? a : [a[0], '', 0] })
  // the one in the hand, whose size is changing, moves even less than the others
  const grown = parts.map((p) => { const o = was?.get(p.id); return !!o && o[2] !== p.size })
  const apart = (i: number, now: 0 | 1 | 2): number => { const a = old[i - 1], b = old[i]; return !a || !b || (a[0] !== b[0] ? 0 : a[1] !== b[1] ? 1 : 2) === now ? 0 : grown[i] || grown[i - 1] ? 3 * MOVE : MOVE }

  interface Cuts { readonly cost: number; readonly at: readonly number[] }
  /** The best piles for a band made of those from `a` to `b`. */
  const band = (a: number, b: number): Cuts => {
    const thick = (long * share(a, b)) / all, best: Cuts[] = [{ cost: 0, at: [] }]
    for (let j = a + 1; j <= b; j++) for (let i = Math.max(a, j - PILE); i < j; i++) {
      const g = share(i, j), w = (wide * g) / share(a, b), before = best[i - a]!
      let cost = before.cost + (i > a ? apart(i, 1) : 0)
      for (let k = i; k < j; k++) {
        const h = (thick * parts[k]!.size) / g, short = Math.min(w, h)
        cost += (Math.log(w / h) - ideal) ** 2 + (short < LEAST ? 150 * (1 - short / LEAST) : 0) + 8 * Math.max(0, Math.abs(Math.log(w / h)) - LONG) + (k > i ? apart(k, 2) : 0)
      }
      if (!best[j - a] || cost < best[j - a]!.cost - 1e-9) best[j - a] = { cost, at: [...before.at, j] }
    }
    return best[b - a]!
  }
  const best: { readonly cost: number; readonly bands: readonly (readonly [from: number, to: number, piles: readonly number[]])[] }[] = [{ cost: 0, bands: [] }]
  for (let j = 1; j <= n; j++) for (let i = Math.max(0, j - BAND); i < j; i++) {
    const q = band(i, j), cost = best[i]!.cost + q.cost + (i ? apart(i, 0) : 0)
    if (!best[j] || cost < best[j]!.cost - 1e-9) best[j] = { cost, bands: [...best[i]!.bands, [i, j, q.at]] }
  }

  const rects: Rect[] = [], groups = new Map<string, Group>()
  let along = 0
  for (const [from, to, piles] of best[n]!.bands) {
    const thick = (long * share(from, to)) / all
    let a = from, across = 0
    for (const b of piles) {
      const w = (wide * share(a, b)) / share(from, to)
      for (let k = a, at = along; k < b; k++) {
        const h = (thick * parts[k]!.size) / share(a, b)
        rects.push(tall ? { x: across, y: at, w, h } : { x: at, y: across, w: h, h: w })
        groups.set(parts[k]!.id, [parts[from]!.id, parts[a]!.id, parts[k]!.size]); at += h
      }
      across += w; a = b
    }
    along += thick
  }
  return { rects, groups }
}
