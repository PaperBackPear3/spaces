/** The colours a game or a content type may use, never written by hand, so the look changes in one place. */
export interface Palette {
  readonly ink: string
  readonly muted: string
  readonly paper: string
  readonly line: string
  /** One per player. Their marks must differ in shape too, for people who do not tell colours apart. */
  readonly players: readonly [string, string]
  readonly highlight: string
  /** Around what has been chosen. */
  readonly chosen: string
  /** The crayons and the sheets one can choose, always as they are in pastel: that is what gets saved, see `tint`. */
  readonly crayons: readonly string[]
  readonly sheets: readonly string[]
}

export interface Area { readonly x: number; readonly y: number; readonly r: number; readonly open: number }

/**
 * What a look is made of: data, never code, so that it can be saved, and one day made by a person and lent to another.
 * Each value is the name of an ingredient that the engine knows how to draw.
 */
export interface Recipe {
  readonly shape: string
  readonly fill: string
  readonly edge: string
  readonly palette: string
  readonly letters: string
}

/** What the map looks like. The map knows where things are, the theme knows how they are drawn. */
export interface Theme {
  /** The same for the same recipe, whoever wrote it. */
  readonly id: string
  readonly palette: Palette
  readonly titleFont: string
  readonly textFont: string
  /** How this look shows a colour that has been saved: its own version of the crayons and of the sheets, any other colour as it is. */
  tint(color: string): string
  /** The sheets of paper that lie on the map: how round their corners are, compared with their width, and the colour of their shadow. */
  readonly card: { readonly round: number; /** What is inside, like a picture. */ readonly inner: number; readonly shadow: string }
  /** CSS variables for buttons and panels. */
  readonly css: Readonly<Record<string, string>>
  /** Distance of the edge from the centre in that direction, with radius 1. Also used to know what was touched. */
  edge(seed: number, angle: number): number
  /** The directions to go through to trace that edge: its corners, or many when it is a curve. */
  turns(seed: number): readonly number[]
  space(c: CanvasRenderingContext2D, seed: number, color: string, a: Area): void
  stroke(c: CanvasRenderingContext2D, color: string): void
  /** The glow behind the name of a space. */
  halo(color: string): string
}
