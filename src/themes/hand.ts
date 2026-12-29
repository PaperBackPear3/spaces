import { clamp } from '../core/math.ts'

const N = 72, TAU = Math.PI * 2, LEAST = 0.6, MOST = 1.35
/**
 * A closed line drawn with a finger, as the distance of its edge in each of 72 directions, whatever its size.
 * It has the area of a circle, so a space is as big as with any other shape, and it is a little softer than the hand was.
 */
export function shapeOf(points: readonly (readonly [number, number])[]): number[] | null {
  const xs = points.map((p) => p[0]), ys = points.map((p) => p[1]), n = points.length
  const low = (v: number[]) => v.reduce((a, b) => Math.min(a, b)), high = (v: number[]) => v.reduce((a, b) => Math.max(a, b))
  if (n < 8 || high(xs) - low(xs) < 40 || high(ys) - low(ys) < 40) return null
  const cx = (low(xs) + high(xs)) / 2, cy = (low(ys) + high(ys)) / 2, r = new Array<number>(N).fill(0)
  for (let i = 0; i < n; i++) { // the last point is joined to the first
    const [x0, y0] = points[i]!, [x1, y1] = points[(i + 1) % n]!, steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 2))
    for (let j = 0; j < steps; j++) {
      const x = x0 + ((x1 - x0) * j) / steps - cx, y = y0 + ((y1 - y0) * j) / steps - cy, b = (Math.round((Math.atan2(y, x) / TAU) * N) + N) % N
      r[b] = Math.max(r[b]!, Math.hypot(x, y))
    }
  }
  const drawn = [...r]
  for (let i = 0; i < N; i++) if (!drawn[i]) { // a direction without points is between its neighbours
    let a = 1, b = 1
    while (!drawn[(i - a + N) % N]) a++
    while (!drawn[(i + b) % N]) b++
    r[i] = (drawn[(i - a + N) % N]! * b + drawn[(i + b) % N]! * a) / (a + b)
  }
  const area = Math.sqrt(r.reduce((s, v) => s + v * v, 0) / N)
  return r.map((v, i) => +clamp((r[(i + N - 1) % N]! + 2 * v + r[(i + 1) % N]!) / 4 / area, LEAST, MOST).toFixed(3))
}
/** One that has been saved, perhaps by others: anything wrong and it does not count. */
export const isShape = (v: unknown): v is readonly number[] => Array.isArray(v) && v.length === N && v.every((k) => typeof k === 'number' && k >= LEAST && k <= MOST)
