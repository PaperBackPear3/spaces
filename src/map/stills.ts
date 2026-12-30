/** How many times bigger, or smaller, than it was drawn a still may be shown before it is drawn again. Making it smaller spoils it less, and while flying nobody can tell. */
const BIGGER = 1.4, SMALLER = 2.2, FLYING = 3
/** The longest side, in real pixels: what is bigger than this is one of few on the screen, and is drawn as it is. */
const SIDE = 1100
/** For how many milliseconds, in one frame, new ones are drawn: then those there are go on, even if a bit soft. What has none costs nearly as much without. */
const AGAIN = 2, FIRST = 6

/** Around the point it is drawn from, in the same unit as its size. */
export interface Frame { readonly left: number; readonly top: number; readonly right: number; readonly bottom: number }
/** What there should be a still of. `D`: how many real pixels there are in one; `stamp`: all it depends on, apart from its size. */
export interface Wanted { readonly key: string; readonly stamp: readonly unknown[]; readonly size: number; readonly D: number; frame(size: number): Frame; paint(c: CanvasRenderingContext2D, size: number): void }
interface Still { readonly canvas: HTMLCanvasElement; readonly c: CanvasRenderingContext2D; readonly stamp: readonly unknown[]; readonly size: number; readonly left: number; readonly top: number; used: number }
const alike = (s: Still, w: Wanted): boolean => s.stamp.length === w.stamp.length && s.stamp.every((v, i) => v === w.stamp[i])

/**
 * Pictures of what does not change while the view moves: a name, a card, the crayon of a space.
 * Letters are made again by the browser for every size, so a map of names drawn while zooming costs several times what our own code does,
 * in a place where our code does not see it. A picture made bigger costs nothing. As soon as the view stops everything is drawn as it is.
 */
export class Stills {
  readonly #all = new Map<string, Still>()
  readonly budget: number
  #queue: Wanted[] = []
  #frame = 0
  #spent = 0
  /** Memory taken, in bytes. */
  size = 0
  constructor(budget = 24e6) { this.budget = budget }

  begin(): void { this.#frame++; this.#spent = 0; this.#queue = [] }
  clear(): void { this.#queue = []; for (const [k, s] of this.#all) this.#drop(k, s) }
  #drop(key: string, s: Still): void { this.#all.delete(key); this.size -= s.canvas.width * s.canvas.height * 4; s.canvas.width = s.canvas.height = 0 }

  /**
   * Draws at the origin of `c` what `w` says. `grow`: how many times bigger, or smaller, it is about to become, so that it is drawn once for all; 0 when a finger is moving the view, and nobody knows.
   * `false`: there is none and there will not be one now, so who asks draws the real thing.
   */
  draw(c: CanvasRenderingContext2D, w: Wanted, grow: number): boolean {
    let s = this.#all.get(w.key)
    const from = performance.now(), right = !!s && alike(s, w), good = right && (grow ? w.size <= s!.size * FLYING : this.#fits(s!, w))
    if (!good && this.#spent < (right ? AGAIN : FIRST)) s = this.#make(w, grow || 1); else if (!right) s = undefined
    if (!s) return false
    s.used = this.#frame
    const k = w.size / s.size / w.D
    c.drawImage(s.canvas, s.left * k, s.top * k, s.canvas.width * k, s.canvas.height * k)
    // the letters are made only here, when somebody asks for the picture
    if (!good) this.#spent += performance.now() - from
    return true
  }
  /** The view is still and this has been drawn as it is: its still can wait for a quiet moment. */
  later(w: Wanted): void { const s = this.#all.get(w.key); if (s && alike(s, w) && this.#fits(s, w)) s.used = this.#frame; else this.#queue.push(w) }
  /** Draws one of those that are waiting, so that the first frame of the next movement finds it. Are there more? */
  prepare(): boolean {
    const w = this.#queue.shift(), s = w && this.#make(w, 1)
    if (s) { this.#asks ??= document.createElement('canvas').getContext('2d')!; this.#asks.drawImage(s.canvas, 0, 0, 1, 1) }
    return this.#queue.length > 0
  }
  /** Asks for a picture, so that it is really made. */
  #asks: CanvasRenderingContext2D | undefined
  #fits(s: Still, w: Wanted): boolean { return w.size <= s.size * BIGGER && w.size * SMALLER >= s.size }

  #make(w: Wanted, grow: number): Still | undefined {
    const { key, D } = w, old = this.#all.get(key), before = old ? old.canvas.width * old.canvas.height * 4 : 0
    // a few sizes, so that the same canvas is good again when it changes a little
    const up = (v: number): number => Math.ceil((v + 1) / 32) * 32
    for (const size of grow > 1 ? [w.size * grow, w.size] : [w.size * grow]) {
      const f = w.frame(size), left = Math.floor(f.left * D) - 1, top = Math.floor(f.top * D) - 1, W = up(f.right * D - left), H = up(f.bottom * D - top)
      if (W > SIDE || H > SIDE || !this.#room(W * H * 4 - before, key)) continue
      const canvas = old?.canvas ?? document.createElement('canvas'), c = old?.c ?? canvas.getContext('2d')!
      if (canvas.width !== W || canvas.height !== H) { this.size += W * H * 4 - before; canvas.width = W; canvas.height = H } else { c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, W, H) }
      c.setTransform(D, 0, 0, D, -left, -top); c.globalAlpha = 1
      const s: Still = { canvas, c, stamp: w.stamp, size, left, top, used: this.#frame }
      this.#all.set(key, s); w.paint(c, size)
      return s
    }
    if (old) this.#drop(key, old)
    return undefined
  }
  /** Those not seen for longest leave their place; those on the screen now never do. */
  #room(more: number, but: string): boolean {
    if (this.size + more <= this.budget) return true
    for (const [k, s] of [...this.#all].sort(([, a], [, b]) => a.used - b.used)) {
      if (s.used >= this.#frame - 1) return false
      if (k !== but) this.#drop(k, s)
      if (this.size + more <= this.budget) return true
    }
    return false
  }
}
