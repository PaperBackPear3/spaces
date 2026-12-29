import { clamp } from '../core/math.ts'
import type { Colors, Ingredients, Looks, Part, Recipe, Theme } from '../ports/theme.ts'
import { deepen, lighten, shade } from './color.ts'
import { ink, trying } from './grain.ts'
import { isShape, shapeOf } from './hand.ts'
import { CRAYONS, depth, EDGES, FILLS, LETTERS, PALETTES, SHEETS, type Inks } from './ingredients.ts'
import pastel from './pastel.ts'
import { colorsIn, colorsOf } from './photo.ts'
import { SHAPES, byHand, type Shape } from './shapes.ts'

const keys = <T extends object>(o: T): (keyof T)[] => Object.keys(o) as (keyof T)[]
const parts: Looks['parts'] = { shape: [...keys(SHAPES), 'mine'], fill: keys(FILLS), edge: keys(EDGES), palette: [...keys(PALETTES), 'photo'], letters: keys(LETTERS), layout: ['free', 'tiles', 'spaced'], closed: ['inside', 'name'] }

/**
 * Whatever was saved, also by a newer version or by somebody else: a value it does not know becomes the one of pastel,
 * and the others still count.
 */
function read(saved: unknown): Recipe {
  const r = (saved && typeof saved === 'object' ? saved : {}) as Readonly<Record<string, unknown>>
  const radii = isShape(r['radii']) ? r['radii'] : undefined, colors = colorsIn(r['colors'])
  const one = <K extends Part>(k: K): Ingredients[K] => { const v = r[k] as Ingredients[K]; return parts[k].includes(v) && (v !== 'mine' || radii) && (v !== 'photo' || colors) ? v : (pastel as Ingredients)[k] }
  return { shape: one('shape'), fill: one('fill'), edge: one('edge'), palette: one('palette'), letters: one('letters'), layout: one('layout'), closed: one('closed'), ...(r['ground'] === 'squared' && { ground: 'squared' }), ...(radii && { radii }), ...(colors && { colors }) }
}
/** What a photo does not say, in the same key. */
const complete = ({ sheet, ink, crayons }: Colors): Inks => ({ ...PALETTES.highlighter, ink, muted: lighten(ink, 0.3), crayons, sheets: [sheet, ...[0, 2, 4, 5, 7].map((i) => lighten(crayons[i]!, 0.8))], shadow: ink + '20' })

const made = new Map<string, Theme>(), shapes = new WeakMap<Theme, Shape>()
/** From a recipe to something that draws. The same recipe is always the same object. */
export function themeOf(saved: unknown): Theme {
  const r = read(saved), id = [r.shape, r.fill, r.edge, r.palette, r.letters, ...(r.layout === 'free' ? [] : [r.layout]), ...(r.closed === 'name' ? [] : [r.closed]), ...(r.ground ? [r.ground] : []), ...(r.shape === 'mine' ? r.radii! : []), ...(r.palette === 'photo' ? [r.colors!.sheet, r.colors!.ink, ...r.colors!.crayons] : [])].join(' ')
  let t = made.get(id)
  if (!t) made.set(id, (t = make(id, r.shape === 'mine' ? byHand(r.radii!) : SHAPES[r.shape], FILLS[r.fill], EDGES[r.edge], r.palette === 'photo' ? complete(r.colors!) : PALETTES[r.palette], LETTERS[r.letters], { free: null, tiles: 0, spaced: 12 }[r.layout], r.ground === 'squared', r.closed === 'inside')))
  return t
}

type Of<T> = T[keyof T]
function make(id: string, shape: Shape, fill: Of<typeof FILLS>, edge: Of<typeof EDGES>, colors: Inks, letters: Of<typeof LETTERS>, tiles: number | null, squared: boolean, inside: boolean): Theme {
  const tints = new Map([...CRAYONS.map((c, i) => [c, colors.crayons[i]!] as const), ...SHEETS.map((c, i) => [c, colors.sheets[i]!] as const), ['#ffffff', colors.paper] as const])
  const tint = (c: string): string => tints.get(c.toLowerCase()) ?? c
  // only for the colours of the palette: any other is drawn as it always was
  const depths = new Map(colors.crayons.map((c) => [c, depth(c, fill, colors.ink)] as const))
  const theme: Theme = {
    id, tint,
    palette: { ...colors, crayons: CRAYONS, sheets: SHEETS },
    titleFont: letters.title, textFont: letters.text, tiles, inside,
    // the buttons are the same in every look; the last three are for writing on the map, where the letters are those of the look
    css: {
      '--ink': '#443f5c', '--soft': '#756f8c', '--hot': '#ffc4b8', '--dump': '#fff7dc', '--shadow': '#443f5c24',
      '--map-ink': colors.ink, '--map-text': `${letters.text},system-ui,sans-serif`, '--map-title': `${letters.title},system-ui,sans-serif`,
    },
    card: { round: tiles === 0 && shape === SHAPES.square ? 0 : edge.round, inner: tiles === 0 && shape === SHAPES.square ? 0 : edge.inner, shadow: colors.shadow, line: edge.line === 'ink' ? colors.ink : null },
    edge: shape.edge, turns: shape.turns,
    halo: (color) => lighten(tint(color), fill.halo),
    stroke(c, color) { c.strokeStyle = ink(c, 'crayon', deepen(tint(color), 1.7), 0.6) },
    ground(c, W, H, { x, y, r }) {
      if (!squared) return
      const l = Math.log2(Math.max(r, 1) / 190), u = l - Math.floor(l), A = c.globalAlpha
      c.save(); c.translate(x, y)
      for (const [s, a] of [[2 ** u, 1 - u], [2 ** (u - 1), u]] as const) if (a > 0.02) { c.globalAlpha = A * a * 0.2; c.fillStyle = ink(c, 'squares', '#7f92d6', s * 0.62); c.fillRect(-x, -y, W, H) }
      c.restore()
    },
    space(c, seed, color, { x, y, r, open, rx = r, ry = r }, as = theme) {
      const { path } = shapes.get(as) ?? shape, p = rx === r && ry === r ? path(seed) : new Path2D(), col = tint(color), A = c.globalAlpha, l = Math.log2(Math.max(r, 1) / 190), u = l - Math.floor(l)
      if (rx !== r || ry !== r) p.addPath(path(seed), new DOMMatrix([rx / r, 0, 0, ry / r, 0, 0])) // the shape is stretched, its strokes are not
      c.save(); c.translate(x, y); c.scale(r, r); c.lineJoin = c.lineCap = 'round'
      if (edge.shadow) {
        const d = clamp(r * 0.03, 1.5, 7) / r
        c.globalAlpha = A * 0.17; c.fillStyle = colors.ink; c.translate(0, d); c.fill(p); c.translate(0, -d); c.globalAlpha = A
      }
      c.fillStyle = lighten(col, fill.base + (fill.open - fill.base) * open); c.fill(p)
      // two grains on top of each other: while zooming the texture fades from one to the other and never jumps
      for (const [s, a] of [[2 ** u, 1 - u], [2 ** (u - 1), u]] as const) {
        if (a < 0.02) continue
        c.globalAlpha = A * a * fill.strength * (1 - fill.hide * open); c.fillStyle = ink(c, fill.weave, deepen(col, depths.get(col) ?? fill.deep), (s * 0.62) / r); c.fill(p)
        if (edge.line !== 'crayon') continue
        c.globalAlpha = A * a; c.strokeStyle = ink(c, 'crayon', deepen(col, 1.6), (s * 0.62) / r); c.lineWidth = 0.034 * (1 - 0.5 * open)
        c.stroke(p); c.rotate(0.012); c.stroke(p); c.rotate(-0.012)
      }
      if (edge.line === 'ink') { c.globalAlpha = A; c.strokeStyle = colors.ink; c.lineWidth = clamp(r * 0.02, 0.6, 2.6) / r; c.stroke(p) }
      if (edge.line === 'stitches') {
        const q = clamp(r * 0.05, 2, 12) / r, k = 1 - q * 1.3
        c.globalAlpha = A; c.scale(1 - (1 - k) * r / rx, 1 - (1 - k) * r / ry); c.strokeStyle = shade(col, 0.34); c.lineWidth = clamp(r * 0.018, 1, 3) / r; c.setLineDash([q, q * 1.1]); c.stroke(p); c.setLineDash([])
      }
      c.restore()
    },
  }
  shapes.set(theme, shape)
  return theme
}

const any = <T>(l: readonly T[]): T => l[Math.floor(Math.random() * l.length)]!
/** Which edges suit which paper: not any mixture, only those that look made on purpose. */
const SUITS: { readonly [K in Ingredients['fill']]: readonly Ingredients['edge'][] } = { crayon: ['crayon'], tempera: ['shadow', 'none', 'stitched'], terrazzo: ['none', 'shadow'], stripes: ['ink', 'none'], dots: ['stitched', 'none', 'shadow'], linen: ['stitched'] }
function random(from: Recipe): Recipe {
  const { radii, colors } = from, fill = any(parts.fill) // what was drawn or came from a photo is only put aside
  const shape = any(keys(SHAPES))
  // only squares fit one against the other: with other shapes the tiles would leave holes
  const next: Recipe = { shape, layout: shape === 'square' ? any(['tiles', 'spaced'] as const) : 'free', fill, edge: any(SUITS[fill]), palette: any(keys(PALETTES)), letters: any(parts.letters), closed: from.closed, ...(radii && { radii }), ...(colors && { colors }) }
  return themeOf(next) === themeOf(from) ? random(from) : next // the same again would look as if nothing had happened
}

/** Where the spaces go in a small picture, and their crayon. */
const SPOTS = [[0.3, 0.31, 0.27, 0], [0.75, 0.39, 0.235, 5], [0.44, 0.78, 0.235, 2], [0.875, 0.85, 0.17, 3]] as const
/** The same, for tiles: the middle, half the width and half the height. */
const TILES = [[0.25, 0.33, 0.25, 0.33, 0], [0.75, 0.22, 0.25, 0.22, 5], [0.75, 0.72, 0.25, 0.28, 2], [0.25, 0.83, 0.25, 0.17, 3]] as const
/** At half its size, or its grain would be as coarse as that of a big one. */
function small(c: CanvasRenderingContext2D, t: Theme, seed: number, crayon: number, x: number, y: number, rx: number, ry = rx): void {
  c.save(); c.translate(x, y); c.scale(0.5, 0.5); t.space(c, seed, CRAYONS[crayon]!, { x: 0, y: 0, r: Math.min(rx, ry) * 2, rx: rx * 2, ry: ry * 2, open: 0 }); c.restore()
}
export const looks: Looks = {
  read, of: themeOf, parts, random, shapeOf, colorsOf,
  portrait(c, look, size) {
    const t = themeOf(look)
    trying(() => {
      c.fillStyle = t.tint(SHEETS[0]!); c.fillRect(0, 0, size, size); t.ground(c, size, size, { x: 0, y: 0, r: 60 })
      if (t.tiles === null) for (const [x, y, r, i] of SPOTS) small(c, t, i * 1.7 + 1, i, x * size, y * size, r * size)
      // a square reaches only so far from its middle
      else { const g = t.tiles / 4, q = t.edge(1, 0); for (const [x, y, w, h, i] of TILES) small(c, t, i * 1.7 + 1, i, x * size, y * size, (w * size - g) / q, (h * size - g) / q) }
    })
  },
  sample(c, look, size, crayon) { trying(() => small(c, themeOf(look), 2.2, crayon, size / 2, size / 2, size * 0.4)) },
}
