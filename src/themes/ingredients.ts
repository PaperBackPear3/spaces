import type { Palette } from '../ports/theme.ts'
import type { Weave } from './grain.ts'

/**
 * Colours are saved as they are in pastel, whatever the look: the ten crayons and the sheets are like numbers.
 * Each look has its own version of each, in the same order.
 */
export const CRAYONS = ['#ffb9b0', '#ffcfae', '#ffe59a', '#d3e8ae', '#b4e6d0', '#b3def5', '#bccbf7', '#d6c6f6', '#fbc2dc', '#eddcc6']
export const SHEETS = ['#fffefc', '#fff3f1', '#fff8e0', '#eefaf2', '#eff7fe', '#f6f1fe']

type Colors = Omit<Palette, 'crayons' | 'sheets'> & { readonly crayons: readonly string[]; readonly sheets: readonly string[]; /** Of the cards. */ readonly shadow: string }
// the same marks on the boards in every look: a game in progress must not change its players
const players = ['#f08a80', '#86a8e8'] as const
export const PALETTES = {
  pastel: { ink: '#443f5c', muted: '#756f8c', paper: '#ffffff', line: '#e2dcf2', highlight: '#ffe59a', chosen: '#ffc4b8', players, crayons: CRAYONS, sheets: SHEETS, shadow: '#443f5c1c' },
  tempera: {
    ink: '#2b2540', muted: '#6b6480', paper: '#fffdf8', line: '#e8dfd0', highlight: '#ffe59a', chosen: '#ffb5a8', players,
    crayons: ['#ff8a73', '#ffab4f', '#ffd23f', '#a9d65c', '#5fcfa3', '#66c5ee', '#8aa4f5', '#bd93ec', '#ff9ac1', '#e8cfa0'],
    sheets: ['#fbf3e4', '#fbe7df', '#fbeec8', '#e8f2de', '#e2eef4', '#eee6f4'], shadow: '#2b254026',
  },
} satisfies Record<string, Colors>

/** Those that come with the app, or those the device already has: nothing is downloaded for a look. */
export const LETTERS = {
  hand: { title: '"Playpen Sans"', text: 'Figtree' },
  book: { title: 'ui-serif,"New York",Charter,Georgia,serif', text: 'ui-serif,"New York",Charter,Georgia,serif' },
}

/**
 * How a space is filled: how light its ground is when closed and when open, how much heavier the strokes are,
 * how strong, and how much of them goes away when it opens, to leave what is inside easy to read.
 */
interface Fill { readonly weave: Weave; readonly base: number; readonly open: number; readonly deep: number; readonly strength: number; readonly hide: number; /** Behind the name. */ readonly halo: number }
export const FILLS = {
  crayon: { weave: 'crayon', base: 0.55, open: 0.55, deep: 1.32, strength: 1, hide: 0.68, halo: 0.62 },
  tempera: { weave: 'tempera', base: 0.16, open: 0.5, deep: 1.25, strength: 0.9, hide: 0.5, halo: 0.16 },
} satisfies Record<string, Fill>

/** How it ends, and how the sheets of paper on it are: how round, and how round what is inside them. */
interface Edge { readonly line: boolean; readonly shadow: boolean; readonly round: number; readonly inner: number }
export const EDGES = {
  crayon: { line: true, shadow: false, round: 0.06, inner: 0.025 },
  shadow: { line: false, shadow: true, round: 0.012, inner: 0.006 },
} satisfies Record<string, Edge>
