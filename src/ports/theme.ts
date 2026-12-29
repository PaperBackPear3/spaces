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
  /** The pastels a space can be coloured with. */
  readonly crayons: readonly string[]
  readonly sheets: readonly string[]
}

export interface Area { readonly x: number; readonly y: number; readonly r: number; readonly open: number }

/**
 * What the map looks like. The map knows where things are, the theme knows how they are drawn:
 * another look is another object with these methods.
 */
export interface Theme {
  readonly id: string
  readonly palette: Palette
  readonly titleFont: string
  readonly textFont: string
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
