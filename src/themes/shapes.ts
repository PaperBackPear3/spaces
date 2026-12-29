/** The shape of a space with radius 1. It comes from the seed of the space, so everybody sees the same one and nobody has to store it. */
export interface Shape {
  /** Distance of the edge from the middle in that direction. */
  edge(seed: number, angle: number): number
  /** The directions to go through to trace it. */
  turns(seed: number): readonly number[]
  path(seed: number): Path2D
}
type Point = readonly [number, number]
const TAU = Math.PI * 2
/** Worked out once for each seed: they are asked for at every frame. */
const once = <T>(f: (seed: number) => T) => { const all = new Map<number, T>(); return (seed: number): T => { let v = all.get(seed); if (v === undefined) all.set(seed, (v = f(seed))); return v } }

const wave = (s: number, a: number) => 1 + 0.075 * Math.sin(2 * a + s) + 0.05 * Math.sin(3 * a + 2.1 * s) + 0.03 * Math.sin(5 * a + 3.7 * s)
const TURNS = Array.from({ length: 72 }, (_, i) => (i / 72) * TAU)
/** Wavy, like something coloured in by hand. */
const cloud: Shape = {
  edge: wave,
  turns: () => TURNS,
  path: once((s) => {
    const p = new Path2D(), N = 40, q = Array.from({ length: N }, (_, i): Point => { const a = (i / N) * TAU, r = wave(s, a); return [Math.cos(a) * r, Math.sin(a) * r] })
    const m = (i: number): Point => { const a = q[i % N]!, b = q[(i + 1) % N]!; return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] }
    p.moveTo(...m(N - 1))
    for (let i = 0; i < N; i++) p.quadraticCurveTo(...q[i]!, ...m(i))
    p.closePath()
    return p
  }),
}

/** Its corners, as direction and distance: from nine to eleven, none like the next. */
const corners = once((s) => {
  const n = 9 + (Math.floor(Math.abs(s)) % 3)
  return Array.from({ length: n }, (_, i) => ({ a: ((i + 0.26 * Math.sin(s * 7 + i * 2.4)) / n) * TAU, d: 1 + 0.055 * Math.sin(s * 3 + i * 4.1) }))
})
const turnsOfCut = once((s) => corners(s).map((k) => k.a))
/** Straight sides, like paper cut with scissors. */
const cutout: Shape = {
  edge(s, angle) {
    const k = corners(s), n = k.length, a = ((((angle - k[0]!.a) % TAU) + TAU) % TAU) + k[0]!.a
    let i = n - 1
    while (i > 0 && k[i]!.a > a) i--
    // where the direction meets the side between that corner and the next
    const p = k[i]!, q = k[(i + 1) % n]!, b = q.a + (i === n - 1 ? TAU : 0)
    return (p.d * q.d * Math.sin(b - p.a)) / (p.d * Math.sin(a - p.a) + q.d * Math.sin(b - a))
  },
  turns: turnsOfCut,
  path: once((s) => { const p = new Path2D(); for (const { a, d } of corners(s)) p.lineTo(Math.cos(a) * d, Math.sin(a) * d); p.closePath(); return p }),
}

/** Any curve, from how far its edge is in each direction. */
const curve = (edge: Shape['edge']): Shape => ({
  edge, turns: () => TURNS,
  path: once((s) => { const p = new Path2D(); for (let i = 0; i < 144; i++) { const a = (i / 144) * TAU, r = edge(s, a); p.lineTo(Math.cos(a) * r, Math.sin(a) * r) } p.closePath(); return p }),
})
const pebble = curve((s, a) => (Math.abs(Math.cos(a)) ** 3.4 + Math.abs(Math.sin(a)) ** 3.4) ** (-1 / 3.4) * (0.95 + 0.018 * Math.sin(2 * a + s)))
const flower = curve((s, a) => 0.95 + 0.09 * Math.cos(8 * a + s))

/** Half its side: less than the radius, because its corners reach farther than those of any other shape. */
const HALF = 0.83, CORNERS = [0.25, 0.75, 1.25, 1.75].map((k) => k * Math.PI)
const square: Shape = {
  edge: (_s, a) => HALF / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))),
  turns: () => CORNERS,
  path: once(() => { const p = new Path2D(); p.rect(-HALF, -HALF, 2 * HALF, 2 * HALF); return p }),
}

/** Drawn by hand: the same for every space. */
export const byHand = (radii: readonly number[]): Shape => curve((_s, a) => {
  const n = radii.length, k = ((((a / TAU) * n) % n) + n) % n, i = Math.floor(k) % n
  return radii[i]! + (radii[(i + 1) % n]! - radii[i]!) * (k - Math.floor(k))
})

export const SHAPES = { cloud, pebble, flower, cutout, square }
