import type { Recipe } from '../ports/theme.ts'

/** Striped labels outlined in ink on squared paper, in the colours of a highlighter, typed on a machine. */
export default { shape: 'square', layout: 'spaced', closed: 'inside', fill: 'stripes', edge: 'ink', palette: 'highlighter', letters: 'typewriter', ground: 'squared' } satisfies Recipe
