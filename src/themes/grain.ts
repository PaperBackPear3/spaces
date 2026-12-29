import { smooth } from '../core/math.ts'

const SIDE = 512

type C = CanvasRenderingContext2D
type Dice = () => number
const square = () => { const k = document.createElement('canvas'); k.width = k.height = SIDE; return k }
/** Whatever crosses a side comes back in from the opposite one: that is what makes it seamless. */
const again = (f: (u: number, v: number) => void) => { for (const u of [-SIDE, 0, SIDE]) for (const v of [-SIDE, 0, SIDE]) f(u, v) }

/** The grain of the paper, eaten out of what has been drawn. */
function paper(c: C, rnd: Dice, low: number, high: number, floor: number): void {
  const n = new Float32Array(SIDE * SIDE).map(rnd), p = (x: number, y: number) => n[((y + SIDE) % SIDE) * SIDE + ((x + SIDE) % SIDE)]!
  const im = c.getImageData(0, 0, SIDE, SIDE)
  for (let y = 0; y < SIDE; y++) for (let x = 0; x < SIDE; x++) {
    const g = (p(x, y) * 2 + p(x + 1, y) + p(x - 1, y) + p(x, y + 1) + p(x, y - 1) + p(x + 1, y + 1) + p(x - 1, y - 1)) / 8, i = (y * SIDE + x) * 4 + 3
    im.data[i] = im.data[i]! * (floor + (1 - floor) * smooth(low, high, g))
  }
  c.putImageData(im, 0, 0)
}

const WEAVES = {
  /** Strokes of crayon, one over the other. */
  crayon(c: C, rnd: Dice) {
    c.lineCap = 'round'
    for (let i = 0; i < 330; i++) {
      const x = rnd() * SIDE, y = rnd() * SIDE, a = -0.72 + (rnd() - 0.5) * 0.24, l = 90 + rnd() * 170, b = (rnd() - 0.5) * 22
      const cx = Math.cos(a) * l, cy = Math.sin(a) * l
      c.strokeStyle = `rgba(0,0,0,${0.2 + rnd() * 0.42})`; c.lineWidth = 5 + rnd() * 9
      again((u, v) => { c.beginPath(); c.moveTo(x + u, y + v); c.quadraticCurveTo(x + u + cx / 2 + b, y + v + cy / 2 + b, x + u + cx, y + v + cy); c.stroke() })
    }
    paper(c, rnd, 0.36, 0.6, 0.18)
  },
  /** A wide brush, nearly even. */
  tempera(c: C, rnd: Dice) {
    c.fillStyle = 'rgba(0,0,0,.16)'; c.fillRect(0, 0, SIDE, SIDE)
    for (let i = 0; i < 60; i++) {
      const x = rnd() * SIDE, y = rnd() * SIDE, l = 200 + rnd() * 200, h = 14 + rnd() * 30
      c.fillStyle = `rgba(0,0,0,${0.03 + rnd() * 0.07})`
      again((u, v) => { c.beginPath(); c.ellipse(x + u, y + v, l / 2, h / 2, 0.06, 0, 7); c.fill() })
    }
    paper(c, rnd, 0.3, 0.7, 0.6)
  },
  /** Chips of stone in cement. */
  terrazzo(c: C, rnd: Dice) {
    for (let i = 0; i < 150; i++) {
      const x = rnd() * SIDE, y = rnd() * SIDE, q = 4 + rnd() ** 2 * 17, n = 4 + Math.floor(rnd() * 3), t = rnd() * 6.28
      const chip = Array.from({ length: n }, (_, j) => { const a = t + ((j + rnd() * 0.5) / n) * Math.PI * 2, d = q * (0.7 + rnd() * 0.5); return [Math.cos(a) * d, Math.sin(a) * d * 0.8] as const })
      c.fillStyle = `rgba(0,0,0,${0.28 + rnd() * 0.5})`
      again((u, v) => { c.beginPath(); for (const [a, b] of chip) c.lineTo(x + u + a, y + v + b); c.closePath(); c.fill() })
    }
  },
  stripes(c: C) { c.strokeStyle = 'rgba(0,0,0,.75)'; c.lineWidth = 3; for (let i = -SIDE; i < SIDE * 2; i += 32) { c.beginPath(); c.moveTo(i, SIDE); c.lineTo(i + SIDE, 0); c.stroke() } },
  dots(c: C) { c.fillStyle = 'rgba(0,0,0,.7)'; for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { c.beginPath(); c.arc(x * 64 + (y % 2 ? 48 : 16), y * 64 + 32, 11, 0, 7); c.fill() } },
  squares(c: C) { c.fillStyle = 'rgba(0,0,0,.6)'; for (let i = 0; i < SIDE; i += 64) { c.fillRect(0, i, SIDE, 2); c.fillRect(i, 0, 2, SIDE) } },
  linen(c: C, rnd: Dice) {
    for (let i = 0; i < SIDE; i += 4) { c.fillStyle = `rgba(0,0,0,${0.1 + rnd() * 0.42})`; c.fillRect(0, i, SIDE, 2); c.fillStyle = `rgba(0,0,0,${0.1 + rnd() * 0.42})`; c.fillRect(i, 0, 2, SIDE) }
  },
}
export type Weave = keyof typeof WEAVES

const weaves = new Map<Weave, HTMLCanvasElement>(), inks = new Map<string, CanvasPattern>()
/** One seamless tile for each way of colouring, made once, then tinted with every colour. */
export function ink(c: C, how: Weave, color: string, scale: number): CanvasPattern {
  const key = how + color
  let p = inks.get(key)
  if (!p) {
    let w = weaves.get(how)
    if (!w) { let q = 7; w = square(); WEAVES[how](w.getContext('2d', { willReadFrequently: true })!, () => (q = (q * 16807) % 2147483647) / 2147483647); weaves.set(how, w) }
    const k = square(), g = k.getContext('2d')!
    g.drawImage(w, 0, 0)
    g.globalCompositeOperation = 'source-in'; g.fillStyle = color; g.fillRect(0, 0, SIDE, SIDE)
    p = c.createPattern(k, 'repeat')!
    if (inks.size > 90) inks.clear() // a megabyte each: after trying many looks, the ones not in use go away
    inks.set(key, p)
  }
  p.setTransform(new DOMMatrix([scale, 0, 0, scale, 0, 0]))
  return p
}
/** For the small pictures of the menu: the colours used only there are not kept. */
export function trying(f: () => void): void {
  const before = new Set(inks.keys())
  try { f() } finally { for (const k of inks.keys()) if (!before.has(k)) inks.delete(k) }
}
