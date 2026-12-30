import type { Json, Obj } from '../core/document.ts'
import type { Theme } from './theme.ts'

export type Icon = 'open' | 'edit' | 'color' | 'copy' | 'save' | 'closer' | 'straight' | 'play' | 'again' | 'today' | 'move' | 'remove' | 'space' | 'draw' | 'photo' | 'paste'
/** Something that can be done with a thing: a round button around it. */
export interface Choice {
  readonly label: string
  readonly icon: Icon
  /** A link to another site, instead of something to do here. */
  readonly href?: string
  /** It makes sense only on the map, not in the dump. */
  readonly onMap?: boolean
  /** It changes the thing: not for who can only look. */
  readonly changes?: boolean
  act?(): void
}

/** What a content type may ask from the app. */
export interface Env {
  readonly theme: Theme
  readonly me: string
  /**
   * My identifiers in the space where that thing is, for content where everybody leaves their mark. Write the first; the others are how I was known before.
   * Where there are others it is the one the storage gives to each person: two people can never have the same.
   */
  mine(id: string): readonly [string, ...string[]]
  /** Changes some fields of the object: saving is automatic. */
  change(id: string, fields: Record<string, Json>): void
  /** The picture behind a file reference, or `undefined` until it is ready: the app redraws by itself. `w` is the width it is drawn with: only that much is prepared. */
  image(id: string, ref: string, w: number): (CanvasImageSource & { width: number; height: number }) | undefined
  /** That picture is there, but this person has to ask for it: in its place there is a button, and the app takes the tap. */
  asks?(id: string, ref: string): boolean
  notify(text: string): void
  /** Ready-made things to do, for `choices`. */
  edit(id: string): void
  recolor(id: string): void
  copy(text: string): void
  save(id: string): void
  /** Shows a file on the whole screen. */
  view(id: string): void
  /** The page of a file too big to be here, on the storage where it is. `null` when that storage is not this one. */
  page(way: string): string | null
  closer(id: string): void
  /** For what `waits`: from now on taps are for its parts, until one touches something else. */
  play(id: string): void
  playing(id: string): boolean
  /** Everything there is where that thing is, itself too. The same list until something changes, so that what is worked out from it can be kept. */
  beside(id: string): readonly { readonly o: Obj }[]
  /** Opens the sheet on which its lines are written: all of them, or those of a day (`2027-01-05`). `now`: to write at once. */
  open(id: string, day?: string, now?: boolean): void
  /** What is open there: a day, an empty word for all of them, `null` when it is not. */
  opened(id: string): string | null
  /** The first letter and the colour of somebody who is in there. Nobody, when one is alone: then there is nothing to tell. */
  face(id: string, who: string): Face | undefined
}
export interface Face { readonly letter: string; readonly color: string; readonly name: string }

/**
 * A kind of thing that can be put in a space: note, photo, link, drawing, game, calendar, list.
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
  /** The same, a few dozen pixels wide, for who looks at a space from outside: only when there is something to read that would be lost. In the same box as `draw`. */
  glimpse?(c: CanvasRenderingContext2D, o: Obj, w: number, env: Env): void
  /** The same thing with less in it, still good to be drawn small: what is seen from outside is written aside for every space. */
  brief?(o: Obj): Obj
  /** The picture it shows, and how far down it goes, as `ratio`. */
  picture?(o: Obj): { readonly ref: string; readonly to: number } | null
  /** Tap, with u from 0 to 1 and v from 0 to `ratio`. True when the tap was used here; otherwise the object is picked up. */
  tap?(o: Obj, u: number, v: number, env: Env): boolean
  /** Taps are for its parts only after `Env.play`. Before, it is picked up like everything else: who wants to move it does not use it by mistake. */
  readonly waits?: boolean
  /** It is there to be written in: its sheet opens as soon as it is added. */
  readonly written?: boolean
  /**
   * What can be done with it, at most two or three: the first is the main one, and two taps do it.
   * Moving, resizing, straightening and deleting are the same for everything, and the app adds them.
   */
  choices?(o: Obj, env: Env): Choice[]
  /** It can be turned, not only made bigger: for pictures, where there is nothing to read or to touch. */
  readonly turns?: boolean
  /** As quick to draw as a picture of it, because that is what it is: no other is kept for when the map moves. */
  readonly quick?: boolean
  /** What a screen reader says. */
  describe(o: Obj): string
  /** What of it is worth knowing without going there: what is still to be done, or has a day, or waits for me. Later, when something has to be fetched to know it. */
  outside?(o: Obj, env: Env): readonly Outside[] | Promise<readonly Outside[]>
  /** For what is `todo`: what to write on it to tick that one, or to take the tick away. */
  settle?(o: Obj, id: string, env: Env): Record<string, Json> | undefined
  /** One is going there to see that one: it turns to where it is, only on this screen, and opens what it is written on when it could not be read otherwise. */
  reveal?(o: Obj, id: string, env: Env): void
}

/** Only plain values: it is kept aside, so that a closed space does not have to be read to know what is in it. */
export interface Outside {
  /** Its own, inside the thing it comes from. */
  readonly id: string
  readonly text: string
  /** It can be ticked, and is late after its day. The rest goes by with its day. */
  readonly todo?: boolean
  /** `2027-01-05`. */
  readonly day?: string
  /** Who it is for, as in `Env.mine`. Nobody in particular, without. */
  readonly who?: readonly string[]
}
