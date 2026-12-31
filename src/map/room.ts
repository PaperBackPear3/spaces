/** A thing that is already there: its middle, half its width and half its height. */
export interface Box { readonly x: number; readonly y: number; readonly w: number; readonly h: number }
export interface Round { readonly x: number; readonly y: number; readonly r: number }
export interface Ask {
  readonly x: number; readonly y: number; readonly w: number
  /** What to try, from the best: how much of its width, and how tall for that width. */
  readonly shapes: readonly (readonly [size: number, tall: number])[]
  readonly things: readonly Box[]
  readonly spaces: readonly Round[]
  /** How much is left around it, and how far one try is from the next. */
  readonly air: number; readonly step: number
  /** Whether it can be there at all: half its width and half its height come with it. */
  fits(x: number, y: number, a: number, b: number): boolean
}

/** The nearest place with nothing under it, going around from where one wants it. Used by the app, and by our server, that has no screen. */
export function room({ x: x0, y: y0, w: wide, shapes, things, spaces, air, step, fits }: Ask): { x: number; y: number; w: number } | undefined {
  for (const [size, tall] of shapes) {
    const w = wide * size, a = w / 2, b = (w * tall) / 2
    for (let i = 0; i < 1200; i++) {
      const g = i * 0.6, d = step * Math.sqrt(i), x = x0 + Math.cos(g) * d, y = y0 + Math.sin(g) * d
      if (fits(x, y, a, b) && things.every((t) => Math.abs(t.x - x) >= t.w + air + a || Math.abs(t.y - y) >= t.h + air + b) && spaces.every((c) => Math.hypot(Math.max(0, Math.abs(c.x - x) - a), Math.max(0, Math.abs(c.y - y) - b)) >= c.r + air)) return { x, y, w }
    }
  }
  return undefined
}

/** The nearest place for a new space, going around in the same way. A card has its middle and its width. */
export function spot(x0: number, y0: number, r: number, spaces: readonly Round[], things: readonly { readonly x: number; readonly y: number; readonly w: number }[]): Round {
  let x = x0, y = y0
  const busy = () => spaces.some((k) => Math.hypot(k.x - x, k.y - y) < (k.r + r) * 1.06) || things.some((t) => Math.hypot(t.x - x, t.y - y) < r + t.w * 0.6)
  for (let i = 1; i < 1500 && busy(); i++) { const a = i * 0.6, q = r * 0.19 * Math.sqrt(i); x = x0 + Math.cos(a) * q; y = y0 + Math.sin(a) * q }
  return { x, y, r }
}
