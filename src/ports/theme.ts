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

/** Where a space is on screen: a circle, or stretched to `rx` and `ry`, and then `r` is only how big its strokes are. */
export interface Area { readonly x: number; readonly y: number; readonly r: number; readonly open: number; readonly rx?: number; readonly ry?: number }

/** What a look is made of. Every language has a name for each. */
export interface Ingredients {
  readonly shape: 'cloud' | 'pebble' | 'flower' | 'cutout' | 'square' | 'mine'
  readonly fill: 'crayon' | 'tempera' | 'terrazzo' | 'stripes' | 'dots' | 'linen'
  readonly edge: 'crayon' | 'none' | 'ink' | 'stitched' | 'shadow'
  readonly palette: 'pastel' | 'majolica' | 'tempera' | 'highlighter' | 'sand' | 'photo'
  readonly letters: 'hand' | 'round' | 'book' | 'typewriter'
  /** Where the spaces are: where people put them, or as tiles that fill the screen, with room between them or not. */
  readonly layout: 'free' | 'tiles' | 'spaced'
  /** What a closed space shows: also the biggest of what it has, or its name and nothing else. */
  readonly closed: 'inside' | 'name'
}
export type Part = keyof Ingredients
/** Taken from a photo. */
export interface Colors { readonly sheet: string; readonly ink: string; readonly crayons: readonly string[] }
/** Data, never code, so that a look can be saved, made by a person and one day lent to another. */
export interface Recipe extends Ingredients {
  /** For the shape `mine`, drawn with a finger: how far its edge is in each direction. It stays also while another shape is in use. */
  readonly radii?: readonly number[]
  /** For the palette `photo`, in the same way. */
  readonly colors?: Colors
  /** What is drawn on the sheet, when it is not plain. */
  readonly ground?: 'squared'
}

/** What the map looks like. The map knows where things are, the theme knows how they are drawn. */
export interface Theme {
  /** The same for the same recipe, whoever wrote it. */
  readonly id: string
  readonly palette: Palette
  readonly titleFont: string
  readonly textFont: string
  /** When the spaces are tiles: how many pixels are left between one and the next. */
  readonly tiles: number | null
  /** A closed space lets one see something of what is in it. */
  readonly inside: boolean
  /** How this look shows a colour that has been saved: its own version of the crayons and of the sheets, any other colour as it is. */
  tint(color: string): string
  /** The sheets of paper that lie on the map: how round their corners are, compared with their width, the colour of their shadow, and of the line around them when there is one. */
  readonly card: { readonly round: number; /** What is inside, like a picture. */ readonly inner: number; readonly shadow: string; readonly line: string | null }
  /** CSS variables for buttons and panels. */
  readonly css: Readonly<Record<string, string>>
  /** Distance of the edge from the centre in that direction, with radius 1. Also used to know what was touched. */
  edge(seed: number, angle: number): number
  /** The directions to go through to trace that edge: its corners, or many when it is a curve. */
  turns(seed: number): readonly number[]
  /** What the sheet everything lies on has drawn on it: `x`, `y` and `r` move and grow with the map. */
  ground(c: CanvasRenderingContext2D, W: number, H: number, at: { readonly x: number; readonly y: number; readonly r: number }): void
  /** `as`: the look of the place it is in, which gives it its shape. Without it, its own. */
  space(c: CanvasRenderingContext2D, seed: number, color: string, a: Area, as?: Theme): void
  stroke(c: CanvasRenderingContext2D, color: string): void
  /** The glow behind the name of a space. */
  halo(color: string): string
}

/** Who makes a look out of a recipe, and helps to compose one. */
export interface Looks {
  /** Whatever was saved, by anybody: what is not known, or is broken, becomes as in pastel. */
  read(saved: unknown): Recipe
  of(saved: unknown): Theme
  /** What there is to choose from, in order. */
  readonly parts: { readonly [K in Part]: readonly Ingredients[K][] }
  /** Any other, among those that go well together and can be read. */
  random(from: Recipe): Recipe
  /** From a line drawn with a finger; `null` when it is too small. */
  shapeOf(points: readonly (readonly [number, number])[]): readonly number[] | null
  colorsOf(picture: CanvasImageSource): Colors
  /** Small pictures: a piece of map, or a space alone. */
  portrait(c: CanvasRenderingContext2D, look: Recipe, size: number): void
  sample(c: CanvasRenderingContext2D, look: Recipe, size: number, crayon: number): void
}
