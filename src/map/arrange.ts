/** Something that goes somewhere together with others: its middle and its size, in whatever unit its space uses. */
export interface Piece { readonly x: number; readonly y: number; readonly w: number; readonly h: number }
export interface Spot { readonly x: number; readonly y: number; readonly w: number }

/**
 * Where several things go when they arrive together: how far each is from the middle, and how wide.
 * When they come from the same place (`kept`) they stay as they were to each other; otherwise they line up in rows.
 * `width` is how wide they should be on average; `max` how far from the middle they may reach.
 */
export function arrange(pieces: readonly Piece[], kept: boolean, width: number, max = Infinity): Spot[] {
  const n = pieces.length
  if (!n) return []
  const mean = pieces.reduce((t, p) => t + p.w, 0) / n, cols = Math.ceil(Math.sqrt(n))
  const tall = Math.max(...pieces.map((p) => p.h / p.w)) * width
  const at = pieces.map((p, i) => {
    if (kept) { const f = width / mean; return { x: p.x * f, y: p.y * f, w: p.w * f, h: p.h * f } }
    const row = Math.floor(i / cols), long = Math.min(cols, n - row * cols)
    return { x: ((i % cols) - (long - 1) / 2) * width * 1.15, y: row * (tall + width * 0.15), w: width, h: (width * p.h) / p.w }
  })
  const middle = (low: number, high: number) => (low + high) / 2
  const x0 = middle(Math.min(...at.map((p) => p.x - p.w / 2)), Math.max(...at.map((p) => p.x + p.w / 2)))
  const y0 = middle(Math.min(...at.map((p) => p.y - p.h / 2)), Math.max(...at.map((p) => p.y + p.h / 2)))
  const reach = Math.max(...at.map((p) => Math.hypot(Math.abs(p.x - x0) + p.w / 2, Math.abs(p.y - y0) + p.h / 2))), f = Math.min(1, max / reach)
  return at.map((p) => ({ x: (p.x - x0) * f, y: (p.y - y0) * f, w: p.w * f }))
}
