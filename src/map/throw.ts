/** How fast a finger was going when it let go, and whether what it held flies off the screen. */
export interface Speed { readonly vx: number; readonly vy: number }

/** Only the last moments count: who slows down before letting go is putting it there. */
const RECENT = 90
/** Points per millisecond. Slower than this it is a move, wherever it ends. */
const FAST = 0.8
/** How long it would go on by itself. */
const FLIGHT = 180

export class Throw {
  #seen: { x: number; y: number; t: number }[] = []

  move(x: number, y: number, t: number): void { this.#seen.push({ x, y, t }); while (this.#seen.length > 1 && t - this.#seen[0]!.t > RECENT) this.#seen.shift() }

  /** `null` when it was put down inside the screen. */
  away(x: number, y: number, t: number, W: number, H: number): Speed | null {
    const from = this.#seen.find((s) => t - s.t <= RECENT), out = (x: number, y: number) => x < 0 || y < 0 || x > W || y > H
    const dt = from ? Math.max(t - from.t, 16) : 0, vx = from ? (x - from.x) / dt : 0, vy = from ? (y - from.y) / dt : 0
    if (out(x, y)) return { vx, vy } // carried out of the window with a mouse
    return Math.hypot(vx, vy) >= FAST && out(x + vx * FLIGHT, y + vy * FLIGHT) ? { vx, vy } : null
  }
}
