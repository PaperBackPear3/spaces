import type { Palette } from '../ports/theme.ts'
import { contrast, deepen, lighten, mix } from './color.ts'
import type { Weave } from './grain.ts'

/**
 * Colours are saved as they are in pastel, whatever the look: the ten crayons and the sheets are like numbers.
 * Each look has its own version of each, in the same order.
 */
export const CRAYONS = ['#ffb9b0', '#ffcfae', '#ffe59a', '#d3e8ae', '#b4e6d0', '#b3def5', '#bccbf7', '#d6c6f6', '#fbc2dc', '#eddcc6']
export const SHEETS = ['#fffefc', '#fff3f1', '#fff8e0', '#eefaf2', '#eff7fe', '#f6f1fe']

export type Inks = Omit<Palette, 'crayons' | 'sheets'> & { readonly crayons: readonly string[]; readonly sheets: readonly string[]; /** Of the cards. */ readonly shadow: string }
// the same marks on the boards in every look: a game in progress must not change its players
const players = ['#f08a80', '#86a8e8'] as const
export const PALETTES = {
  pastel: { ink: '#443f5c', muted: '#756f8c', paper: '#ffffff', line: '#e2dcf2', highlight: '#ffe59a', chosen: '#ffc4b8', players, crayons: CRAYONS, sheets: SHEETS, shadow: '#443f5c1c' },
  tempera: {
    ink: '#2b2540', muted: '#6b6480', paper: '#fffdf8', line: '#e8dfd0', highlight: '#ffe59a', chosen: '#ffb5a8', players,
    crayons: ['#ff8a73', '#ffab4f', '#ffd23f', '#a9d65c', '#5fcfa3', '#66c5ee', '#8aa4f5', '#bd93ec', '#ff9ac1', '#e8cfa0'],
    sheets: ['#fbf3e4', '#fbe7df', '#fbeec8', '#e8f2de', '#e2eef4', '#eee6f4'], shadow: '#2b254026',
  },
  majolica: {
    ink: '#222a47', muted: '#5f6785', paper: '#fffefa', line: '#e2ddd0', highlight: '#ffe59a', chosen: '#ffb5a8', players,
    crayons: ['#ef9a80', '#f3b45f', '#f6d56a', '#b9cc7e', '#86c7ac', '#84c0da', '#8aa6e2', '#b19bd9', '#ea9db7', '#e2d0ad'],
    sheets: ['#f7f1e6', '#f8e8e0', '#f7edcf', '#e9f0e0', '#e3edf2', '#ebe5f2'], shadow: '#27304e24',
  },
  highlighter: {
    ink: '#2c3252', muted: '#646b8c', paper: '#ffffff', line: '#dde1f2', highlight: '#fff09a', chosen: '#ffb5a8', players,
    crayons: ['#ffcdc8', '#ffdcb0', '#fff09a', '#dbf2a6', '#bdefd4', '#c2e9fb', '#ccd8fb', '#e1d5fb', '#fdd0e5', '#efe6d4'],
    sheets: ['#fbfcff', '#fff4f3', '#fffbe6', '#f3fbea', '#f0f8fe', '#f6f2fe'], shadow: '#2c32521c',
  },
  sand: {
    ink: '#4a3f38', muted: '#786b62', paper: '#fffdf9', line: '#e9e0d6', highlight: '#f2dfa4', chosen: '#ffb5a8', players,
    crayons: ['#e8b7a4', '#e6c4a0', '#e9d6a5', '#ccd1a8', '#b3ccb9', '#b2cbd3', '#b9c1d8', '#c9bbd2', '#e0bcc4', '#dccdb8'],
    sheets: ['#faf6ef', '#f9efea', '#f8f0dc', '#f0f3e8', '#ecf2f4', '#f2edf4'], shadow: '#4a3f3820',
  },
} satisfies Record<string, Inks>

/** Those that come with the app, or those the device already has: nothing is downloaded for a look. */
export const LETTERS = {
  hand: { title: '"Playpen Sans"', text: 'Figtree' },
  round: { title: 'Figtree', text: 'Figtree' },
  book: { title: 'ui-serif,"New York",Charter,Georgia,serif', text: 'ui-serif,"New York",Charter,Georgia,serif' },
  typewriter: { title: 'ui-monospace,Menlo,"Roboto Mono",Consolas,monospace', text: 'ui-monospace,Menlo,"Roboto Mono",Consolas,monospace' },
}

/**
 * How a space is filled: how light its ground is when closed and when open, how much heavier the strokes are,
 * how strong, and how much of them goes away when it opens, to leave what is inside easy to read.
 */
interface Fill { readonly weave: Weave; readonly base: number; readonly open: number; readonly deep: number; readonly strength: number; readonly hide: number; /** Behind the name. */ readonly halo: number }
export const FILLS = {
  crayon: { weave: 'crayon', base: 0.55, open: 0.55, deep: 1.32, strength: 1, hide: 0.68, halo: 0.62 },
  tempera: { weave: 'tempera', base: 0.16, open: 0.5, deep: 1.25, strength: 0.9, hide: 0.5, halo: 0.16 },
  terrazzo: { weave: 'terrazzo', base: 0.12, open: 0.5, deep: 1.42, strength: 0.5, hide: 0.72, halo: 0.2 },
  stripes: { weave: 'stripes', base: 0.42, open: 0.62, deep: 1.5, strength: 0.75, hide: 0.85, halo: 0.5 },
  dots: { weave: 'dots', base: 0.2, open: 0.5, deep: 1.45, strength: 0.55, hide: 0.8, halo: 0.3 },
  linen: { weave: 'linen', base: 0.18, open: 0.5, deep: 1.5, strength: 0.55, hide: 0.55, halo: 0.26 },
} satisfies Record<string, Fill>
/** The darkest a space gets, where its strokes are over its ground. */
export const heaviest = (color: string, f: Fill, deep: number): string => mix(lighten(color, f.base), deepen(color, deep), f.strength)
/** How heavy the strokes of that colour can be with words still read on them: any palette goes with any paper. */
export function depth(color: string, f: Fill, ink: string): number {
  let k = f.deep
  while (k > 1 && contrast(heaviest(color, f, k), ink) < 4.55) k -= 0.02
  return Math.max(1, k)
}

/** How it ends, and how the sheets of paper on it are: how round, and how round what is inside them. */
interface Edge { readonly line: 'crayon' | 'ink' | 'stitches' | null; readonly shadow: boolean; readonly round: number; readonly inner: number }
export const EDGES = {
  crayon: { line: 'crayon', shadow: false, round: 0.06, inner: 0.025 },
  none: { line: null, shadow: false, round: 0.06, inner: 0.025 },
  ink: { line: 'ink', shadow: false, round: 0.04, inner: 0.018 },
  stitched: { line: 'stitches', shadow: false, round: 0.06, inner: 0.025 },
  shadow: { line: null, shadow: true, round: 0.012, inner: 0.006 },
} satisfies Record<string, Edge>
