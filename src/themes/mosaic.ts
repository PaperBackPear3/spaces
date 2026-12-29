import type { Recipe } from '../ports/theme.ts'

/** Tiles of grit in the colours of majolica, one against the other: they fill the screen. */
export default { shape: 'square', layout: 'tiles', fill: 'terrazzo', edge: 'none', palette: 'majolica', letters: 'round' } satisfies Recipe
