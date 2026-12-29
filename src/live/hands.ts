import type { Hand } from '../ports/live.ts'

/** Where to draw a hand now, and how solid: 1, then fading to 0. */
export interface Shown extends Hand { readonly alpha: number }

/** The time to cover most of the way to the last known position: a little more than between two messages, so it never stops in between. */
const CATCH_UP = 60
/** A hand that does not move sends nothing. After a while it is in the way, and its person may well be gone. */
const STILL = 10_000, FADE = 600

interface Kept { person: string; x: number; y: number; toX: number; toY: number; heard: number; drawn: number }

/**
 * From twenty jumps a second to a movement, at any frame rate. Pure: time comes from outside, in milliseconds.
 * Ask `at` in every frame and `next` for when to draw again: when hands are still there is nothing to do.
 */
export class Hands {
  #all = new Map<string, Kept>()

  put({ id, person, x, y }: Hand, t: number): void {
    const h = this.#all.get(id)
    // back after having disappeared: it must not fly across the space
    if (!h || t - h.heard > STILL) { this.#all.set(id, { person, x, y, toX: x, toY: y, heard: t, drawn: t }); return }
    if (this.#settled(h, t)) { h.x = h.toX; h.y = h.toY; h.drawn = t }
    h.person = person; h.toX = x; h.toY = y; h.heard = t
  }
  drop(id: string): void { this.#all.delete(id) }
  clear(): void { this.#all.clear() }

  at(t: number): Shown[] {
    const shown: Shown[] = []
    for (const [id, h] of this.#all) {
      const quiet = t - h.heard
      if (quiet >= STILL + FADE) { this.#all.delete(id); continue }
      const k = this.#settled(h, t) ? 1 : 1 - Math.exp(-Math.max(0, t - h.drawn) / CATCH_UP)
      h.x += (h.toX - h.x) * k; h.y += (h.toY - h.y) * k; h.drawn = t
      shown.push({ id, person: h.person, x: h.x, y: h.y, alpha: quiet > STILL ? 1 - (quiet - STILL) / FADE : 1 })
    }
    return shown
  }

  /** Milliseconds before something changes: 0 = next frame, Infinity = nobody is here. */
  next(t: number): number {
    let ms = Infinity
    for (const h of this.#all.values()) ms = Math.min(ms, this.#settled(h, t) && (h.x === h.toX && h.y === h.toY) ? Math.max(0, h.heard + STILL - t) : 0)
    return ms
  }

  /** Counted in time and not in distance, because the same distance is a hair or a whole screen depending on the zoom. */
  #settled(h: Kept, t: number): boolean { return t - h.heard > 10 * CATCH_UP }
}
