import { clamp } from '../core/math.ts'
import type { Theme } from '../ports/theme.ts'
import { deepen, ink, lighten } from './grain.ts'
import { CRAYONS, EDGES, FILLS, LETTERS, PALETTES, SHEETS } from './ingredients.ts'
import { SHAPES } from './shapes.ts'

const ofMany = <T extends object, K extends keyof T>(all: T, name: unknown, otherwise: K): keyof T => (typeof name === 'string' && Object.hasOwn(all, name) ? (name as keyof T) : otherwise)

const made = new Map<string, Theme>()
/**
 * From a recipe to something that draws. It takes whatever was saved, also by a newer version or by somebody else:
 * a value it does not know becomes the one of pastel, and the others still count. The same recipe is always the same object.
 */
export function themeOf(recipe: unknown): Theme {
  const r = (recipe && typeof recipe === 'object' ? recipe : {}) as Readonly<Record<string, unknown>>
  const shape = ofMany(SHAPES, r['shape'], 'cloud'), fill = ofMany(FILLS, r['fill'], 'crayon'), edge = ofMany(EDGES, r['edge'], 'crayon'), palette = ofMany(PALETTES, r['palette'], 'pastel'), letters = ofMany(LETTERS, r['letters'], 'hand')
  const id = [shape, fill, edge, palette, letters].join(' ')
  let t = made.get(id)
  if (!t) made.set(id, (t = make(id, SHAPES[shape], FILLS[fill], EDGES[edge], PALETTES[palette], LETTERS[letters])))
  return t
}

type Of<T> = T[keyof T]
function make(id: string, shape: Of<typeof SHAPES>, fill: Of<typeof FILLS>, edge: Of<typeof EDGES>, colors: Of<typeof PALETTES>, letters: Of<typeof LETTERS>): Theme {
  const tints = new Map([...CRAYONS.map((c, i) => [c, colors.crayons[i]!] as const), ...SHEETS.map((c, i) => [c, colors.sheets[i]!] as const), ['#ffffff', colors.paper] as const])
  const tint = (c: string): string => tints.get(c.toLowerCase()) ?? c
  return {
    id, tint,
    palette: { ...colors, crayons: CRAYONS, sheets: SHEETS },
    titleFont: letters.title, textFont: letters.text,
    // the buttons are the same in every look; the last three are for writing on the map, where the letters are those of the look
    css: {
      '--ink': '#443f5c', '--soft': '#756f8c', '--hot': '#ffc4b8', '--dump': '#fff7dc', '--shadow': '#443f5c24',
      '--map-ink': colors.ink, '--map-text': `${letters.text},system-ui,sans-serif`, '--map-title': `${letters.title},system-ui,sans-serif`,
    },
    card: { round: edge.round, inner: edge.inner, shadow: colors.shadow },
    edge: shape.edge, turns: shape.turns,
    halo: (color) => lighten(tint(color), fill.halo),
    stroke(c, color) { c.strokeStyle = ink(c, 'crayon', deepen(tint(color), 1.7), 0.6) },
    space(c, seed, color, { x, y, r, open }) {
      const p = shape.path(seed), col = tint(color), A = c.globalAlpha, l = Math.log2(Math.max(r, 1) / 190), u = l - Math.floor(l)
      c.save(); c.translate(x, y); c.scale(r, r); c.lineJoin = c.lineCap = 'round'
      if (edge.shadow) {
        const d = clamp(r * 0.03, 1.5, 7) / r
        c.globalAlpha = A * 0.17; c.fillStyle = colors.ink; c.translate(0, d); c.fill(p); c.translate(0, -d); c.globalAlpha = A
      }
      c.fillStyle = lighten(col, fill.base + (fill.open - fill.base) * open); c.fill(p)
      // two grains on top of each other: while zooming the texture fades from one to the other and never jumps
      for (const [s, a] of [[2 ** u, 1 - u], [2 ** (u - 1), u]] as const) {
        if (a < 0.02) continue
        c.globalAlpha = A * a * fill.strength * (1 - fill.hide * open); c.fillStyle = ink(c, fill.weave, deepen(col, fill.deep), (s * 0.62) / r); c.fill(p)
        if (!edge.line) continue
        c.globalAlpha = A * a; c.strokeStyle = ink(c, 'crayon', deepen(col, 1.6), (s * 0.62) / r); c.lineWidth = 0.034 * (1 - 0.5 * open)
        c.stroke(p); c.rotate(0.012); c.stroke(p); c.rotate(-0.012)
      }
      c.restore()
    },
  }
}
