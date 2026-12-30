import type { Hand } from '../ports/hands.ts'

/** Where to draw a hand now, and how solid: 1, then fading to 0. */
export interface Shown extends Hand { readonly alpha: number }

/** The time to cover most of the way to the last known position: a little more than between two messages, so it never stops in between. */
const CATCH_UP = 110
/** A hand that does not move sends nothing. After a while it is in the way, and its person may well be gone. */
const STILL = 10_000, FADE = 600
/** For who wants less motion: it does not glide, it is found in another place once in a while. */
const SELDOM = 1_000

interface Kept { person: string; x: number; y: number; toX: number; toY: number; place: string | undefined; toPlace: string | undefined; heard: number; drawn: number }

/**
 * From ten jumps a second to a movement, at any frame rate. Pure: time comes from outside, in milliseconds.
 * Ask `at` in every frame and `next` for when to draw again: when hands are still there is nothing to do.
 */
export class Soft {
  readonly #calm: () => boolean
  #all = new Map<string, Kept>()
  constructor(calm: () => boolean = () => false) { this.#calm = calm }

  put({ id, person, x, y, place }: Hand, t: number): void {
    const h = this.#all.get(id)
    // back after having disappeared: it must not fly across the space
    if (!h || t - h.heard > STILL) { this.#all.set(id, { person, x, y, toX: x, toY: y, place, toPlace: place, heard: t, drawn: t }); return }
    if (!this.#calm() && this.#settled(h, t)) { h.x = h.toX; h.y = h.toY; h.drawn = t }
    h.person = person; h.toX = x; h.toY = y; h.toPlace = place; h.heard = t
    // another place has its own measures: there is no way from one to the other
    if (!this.#calm() && h.place !== place) { h.x = x; h.y = y; h.place = place; h.drawn = t }
  }
  drop(id: string): void { this.#all.delete(id) }
  clear(): void { this.#all.clear() }

  at(t: number): Shown[] {
    const calm = this.#calm(), shown: Shown[] = []
    for (const [id, h] of this.#all) {
      const quiet = t - h.heard
      if (quiet >= STILL + (calm ? 0 : FADE)) { this.#all.delete(id); continue }
      const moved = h.x !== h.toX || h.y !== h.toY || h.place !== h.toPlace
      if (calm) { if (moved && t - h.drawn >= SELDOM) { h.x = h.toX; h.y = h.toY; h.place = h.toPlace; h.drawn = t } } else {
        const k = this.#settled(h, t) ? 1 : 1 - Math.exp(-Math.max(0, t - h.drawn) / CATCH_UP)
        h.x += (h.toX - h.x) * k; h.y += (h.toY - h.y) * k; h.drawn = t
      }
      shown.push({ id, person: h.person, x: h.x, y: h.y, ...(h.place && { place: h.place }), alpha: quiet > STILL ? 1 - (quiet - STILL) / FADE : 1 })
    }
    return shown
  }

  /** Milliseconds before something changes: 0 = next frame, Infinity = nobody is here. */
  next(t: number): number {
    const calm = this.#calm()
    let min = Infinity
    for (const h of this.#all.values()) {
      const quiet = t - h.heard, rest = Math.max(0, STILL - quiet), moved = h.x !== h.toX || h.y !== h.toY || h.place !== h.toPlace
      min = Math.min(min, calm ? (moved ? Math.min(rest, Math.max(0, h.drawn + SELDOM - t)) : rest) : this.#settled(h, t) ? rest : 0)
    }
    return min
  }
  /** So near that nobody would see the rest of the way: eight times CATCH_UP leaves less than a thousandth of it. */
  #settled(h: Kept, t: number): boolean { return t - h.heard > CATCH_UP * 8 }
}
