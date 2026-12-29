import type { Theme } from '../ports/theme.ts'
import { smooth, clamp } from '../core/math.ts'

const SIDE = 512
const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
const hex = (a: number[]) => '#' + a.map((v) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('')
/** Heavier (k > 1) without muddying the hue. */
const deepen = (h: string, k: number) => hex(rgb(h).map((v) => 255 - (255 - v) * k))
const lighten = (h: string, a: number) => hex(rgb(h).map((v) => v + (255 - v) * a))

const square = () => { const k = document.createElement('canvas'); k.width = k.height = SIDE; return k }

/** One seamless tile of strokes and paper grain, then tinted with every colour. */
function weave(): HTMLCanvasElement {
  const k = square(), c = k.getContext('2d', { willReadFrequently: true })!
  let q = 7
  const rnd = () => (q = (q * 16807) % 2147483647) / 2147483647
  c.lineCap = 'round'
  for (let i = 0; i < 330; i++) {
    const x = rnd() * SIDE, y = rnd() * SIDE, a = -0.72 + (rnd() - 0.5) * 0.24, l = 90 + rnd() * 170, b = (rnd() - 0.5) * 22
    const cx = Math.cos(a) * l, cy = Math.sin(a) * l
    c.strokeStyle = `rgba(0,0,0,${0.2 + rnd() * 0.42})`; c.lineWidth = 5 + rnd() * 9
    for (const u of [-SIDE, 0, SIDE]) for (const v of [-SIDE, 0, SIDE]) { c.beginPath(); c.moveTo(x + u, y + v); c.quadraticCurveTo(x + u + cx / 2 + b, y + v + cy / 2 + b, x + u + cx, y + v + cy); c.stroke() }
  }
  const n = new Float32Array(SIDE * SIDE).map(rnd), p = (x: number, y: number) => n[((y + SIDE) % SIDE) * SIDE + ((x + SIDE) % SIDE)]!
  const im = c.getImageData(0, 0, SIDE, SIDE)
  for (let y = 0; y < SIDE; y++) for (let x = 0; x < SIDE; x++) {
    const g = (p(x, y) * 2 + p(x + 1, y) + p(x - 1, y) + p(x, y + 1) + p(x, y - 1) + p(x + 1, y + 1) + p(x - 1, y - 1)) / 8, i = (y * SIDE + x) * 4 + 3
    im.data[i] = im.data[i]! * (0.18 + 0.82 * smooth(0.36, 0.6, g))
  }
  c.putImageData(im, 0, 0)
  return k
}

let sheet: HTMLCanvasElement | undefined
const inks = new Map<string, CanvasPattern>()
function crayon(c: CanvasRenderingContext2D, color: string, scale: number): CanvasPattern {
  let p = inks.get(color)
  if (!p) {
    const k = square(), g = k.getContext('2d')!
    g.drawImage((sheet ??= weave()), 0, 0)
    g.globalCompositeOperation = 'source-in'; g.fillStyle = color; g.fillRect(0, 0, SIDE, SIDE)
    p = c.createPattern(k, 'repeat')!
    inks.set(color, p)
  }
  p.setTransform(new DOMMatrix([scale, 0, 0, scale, 0, 0]))
  return p
}

const edge = (s: number, a: number) => 1 + 0.075 * Math.sin(2 * a + s) + 0.05 * Math.sin(3 * a + 2.1 * s) + 0.03 * Math.sin(5 * a + 3.7 * s)
const TURNS = Array.from({ length: 72 }, (_, i) => (i / 72) * Math.PI * 2)
const shapes = new Map<number, Path2D>()
function shapeOf(s: number): Path2D {
  let p = shapes.get(s)
  if (!p) {
    p = new Path2D()
    const N = 40, q = Array.from({ length: N }, (_, i) => { const a = (i / N) * Math.PI * 2, r = edge(s, a); return [Math.cos(a) * r, Math.sin(a) * r] as const })
    const m = (i: number) => { const a = q[i % N]!, b = q[(i + 1) % N]!; return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] as const }
    p.moveTo(...m(N - 1))
    for (let i = 0; i < N; i++) p.quadraticCurveTo(...q[i]!, ...m(i))
    p.closePath(); shapes.set(s, p)
  }
  return p
}

export default {
  id: 'pastel',
  titleFont: '"Playpen Sans"',
  textFont: 'Figtree',
  palette: {
    ink: '#443f5c', muted: '#756f8c', paper: '#ffffff', line: '#e2dcf2', highlight: '#ffe59a', chosen: '#ffc4b8',
    players: ['#f08a80', '#86a8e8'],
    crayons: ['#ffb9b0', '#ffcfae', '#ffe59a', '#d3e8ae', '#b4e6d0', '#b3def5', '#bccbf7', '#d6c6f6', '#fbc2dc', '#eddcc6'],
    sheets: ['#fffefc', '#fff3f1', '#fff8e0', '#eefaf2', '#eff7fe', '#f6f1fe'],
  },
  css: { '--ink': '#443f5c', '--soft': '#756f8c', '--hot': '#ffc4b8', '--dump': '#fff7dc', '--shadow': '#443f5c24' },
  edge, turns: () => TURNS,
  halo: (col) => lighten(col, 0.62),
  stroke(c, col) { c.strokeStyle = crayon(c, deepen(col, 1.7), 0.6) },
  space(c, seed, col, { x, y, r, open }) {
    const p = shapeOf(seed), A = c.globalAlpha, l = Math.log2(Math.max(r, 1) / 190), u = l - Math.floor(l)
    c.save(); c.translate(x, y); c.scale(r, r); c.lineJoin = c.lineCap = 'round'
    c.fillStyle = lighten(col, 0.55); c.fill(p)
    // two grains on top of each other: while zooming the texture fades from one to the other and never jumps
    for (const [s, a] of [[2 ** u, 1 - u], [2 ** (u - 1), u]] as const) {
      if (a < 0.02) continue
      c.globalAlpha = A * a * (1 - 0.68 * open); c.fillStyle = crayon(c, deepen(col, 1.32), (s * 0.62) / r); c.fill(p)
      c.globalAlpha = A * a; c.strokeStyle = crayon(c, deepen(col, 1.6), (s * 0.62) / r); c.lineWidth = 0.034 * (1 - 0.5 * open)
      c.stroke(p); c.rotate(0.012); c.stroke(p); c.rotate(-0.012)
    }
    c.restore()
  },
} satisfies Theme
