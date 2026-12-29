import type { Json, Obj } from '../core/document.ts'
import type { Theme } from './theme.ts'

/** What a content type may ask from the app. */
export interface Env {
  readonly theme: Theme
  /** My own identifier, for content where everybody leaves their mark. */
  readonly me: string
  /** Changes some fields of the object: saving is automatic. */
  change(id: string, fields: Record<string, Json>): void
  /** The picture behind a file reference, or `undefined` until it is ready: the app redraws by itself. `w` is the width it is drawn with: only that much is prepared. */
  image(id: string, ref: string, w: number): (CanvasImageSource & { width: number; height: number }) | undefined
  notify(text: string): void
}

/**
 * A kind of thing that can be put in a space: note, photo, link, drawing, game, calendar.
 * One day the chat too.
 * A file lives in the `ref` field: that is how the store knows what to send to the others.
 */
export interface Content {
  readonly type: string
  /** Width in pixels it is born with, and below which a tap first gets closer: for content with small parts to touch. */
  readonly comfort?: number
  /** Starting fields when added from the + button. Without it, the + button does not offer it. */
  create?(env: Env): Record<string, Json>
  /** Height divided by width. */
  ratio(c: CanvasRenderingContext2D, o: Obj, env: Env): number
  /** Draws in a box `w` wide with the origin at the top left. */
  draw(c: CanvasRenderingContext2D, o: Obj, w: number, env: Env): void
  /** Tap, with u from 0 to 1 and v from 0 to `ratio`. True when the tap was used here; otherwise the object is picked up. */
  tap?(o: Obj, u: number, v: number, env: Env): boolean
  /** What a screen reader says. */
  describe(o: Obj): string
}
