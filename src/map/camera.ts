import { clamp } from '../core/math.ts'
import type { Space } from './scene.ts'

const calm = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches
export interface Pose { readonly x: number; readonly y: number; readonly k: number }
/** The view from which all of a place is seen: from there one can only get nearer. */
export interface Whole extends Pose {}
type Circle = Pick<Space, 'X' | 'Y' | 'R'>

/** Where I am looking: the centre of the screen, or of a part of it, is at (x, y) on the map, magnified k times. */
export class Camera {
  x = 0; y = 0; k = 1
  W = 1; H = 1
  /** Where that part begins, on the left and at the top. */
  L = 0; T = 0
  /** Set when one must not leave the place this is about. */
  whole: Whole | null = null
  #flight: { a: { x: number; y: number; k: number }; b: { x: number; y: number; k: number }; t: number } | null = null
  #glide: { x: number; y: number; t: number } | null = null

  sx(x: number): number { return (x - this.x) * this.k + this.W / 2 + this.L }
  sy(y: number): number { return (y - this.y) * this.k + this.H / 2 + this.T }
  wx(x: number): number { return (x - this.L - this.W / 2) / this.k + this.x }
  wy(y: number): number { return (y - this.T - this.H / 2) / this.k + this.y }
  /** Radius on screen of a space one is inside of. */
  get full(): number { return Math.max(0.52 * this.H, 0.45 * this.W) }
  /** The view when it stops. What gets read or prepared on the way is chosen from here, not from what flies past. */
  get aim(): Pose { return this.#flight?.b ?? this }
  /** Will this circle be on screen then? */
  meets(x: number, y: number, r: number): boolean { const a = this.aim; return (Math.abs(x - a.x) - r) * a.k < this.W / 2 && (Math.abs(y - a.y) - r) * a.k < this.H / 2 }
  /** Is nothing of that box, on the screen, in this view? */
  misses(x0: number, y0: number, x1: number, y1: number): boolean { return x1 < this.L || x0 > this.L + this.W || y1 < this.T || y0 > this.T + this.H }
  has(x: number, y: number): boolean { return x >= this.L && x < this.L + this.W && y >= this.T && y < this.T + this.H }
  get still(): boolean { return !this.#flight && !this.#glide }

  /** The view from far away: all the spaces, none of them so big that it opens. */
  home(root: Space): Pose {
    // the tiles already fill the screen
    if (!root.spaces.length || root.spaces[0]!.tile) return { x: 0, y: 0, k: 1 }
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, R = 0
    for (const s of root.spaces) { x0 = Math.min(x0, s.X - s.R); x1 = Math.max(x1, s.X + s.R); y0 = Math.min(y0, s.Y - s.R); y1 = Math.max(y1, s.Y + s.R); R = Math.max(R, s.R) }
    const w = x1 - x0 + 60, h = y1 - y0 + 60, fit = Math.min(this.W / w, this.H / h), cover = Math.max(this.W / w, this.H / h)
    return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, k: Math.min(fit * 1.38, Math.sqrt(fit * cover), (0.4 * this.full) / R) }
  }

  /** The nearest view that does not leave the place: near its edges a little more can be seen, or what is there could not be in the middle. */
  held(b: Pose): Pose {
    const w = this.whole
    if (!w) return b
    const k = Math.max(b.k, w.k), q = (0.5 + (0.5 * w.k) / k) / k, a = Math.max(0, this.W / 2 / w.k - (this.W / 2) * q), e = Math.max(0, this.H / 2 / w.k - (this.H / 2) * q)
    return { x: clamp(b.x, w.x - a, w.x + a), y: clamp(b.y, w.y - e, w.y + e), k }
  }
  /** One is looking at all of the place, and goes on doing so when what is there changes. */
  get resting(): boolean { return this.#all && !!this.whole }
  #all = false
  /** Back in, when a finger has pushed it a little out; and to all of the place, when it was all of it and now it is more, or less. */
  back(): void {
    const h = this.resting ? this.whole! : this.held(this), all = this.#all
    if (this.still && (Math.abs(Math.log(h.k / this.k)) > 0.002 || Math.hypot(h.x - this.x, h.y - this.y) * this.k > 1)) { this.go(h); this.#all = all }
  }
  go(b: Pose): void {
    this.#glide = null; this.#all = b === this.whole
    if (calm) { this.x = b.x; this.y = b.y; this.k = b.k } else this.#flight = { a: { x: this.x, y: this.y, k: this.k }, b: { ...b }, t: performance.now() }
    this.progress = calm ? 1 : 0
  }
  jump(b: Pose, all = b === this.whole): void { this.stop(); this.x = b.x; this.y = b.y; this.k = b.k; this.#all = all }
  /** From another view to that one: what is on the screen now has nothing to do with it. */
  fly(a: Pose, b: Pose): void { this.jump(a); this.go(b) }
  /** How far the flight is, from 0 to 1: slow at the start and at the end, like everything that moves here. */
  progress = 1
  /** Where a space fills the screen. */
  on(s: Circle): Pose { return { x: s.X, y: s.Y, k: this.full / s.R } }
  enter(s: Space): void { this.go(s.parent ? this.on(s) : this.home(s)) }
  glide(x: number, y: number): void { if (!calm) this.#glide = { x, y, t: performance.now() } }
  /** The space one is in has moved or changed size: the view goes with it, and so does where it was flying to. `arriving`: one is not there yet, only the end of the flight changes. */
  follow(from: Circle, to: Circle, arriving = false): void {
    const f = to.R / from.R
    for (const p of !this.#flight ? [this] : arriving ? [this.#flight.b] : [this, this.#flight.a, this.#flight.b]) { p.x = to.X + (p.x - from.X) * f; p.y = to.Y + (p.y - from.Y) * f; p.k /= f }
  }
  stop(): void { this.#flight = this.#glide = null }
  /** Past the edge of its place it follows the finger less and less; by itself (`soft` false) it stops there. */
  pan(dx: number, dy: number, soft = true): void {
    const to = { x: clamp(this.x - dx / this.k, -6000, 6000), y: clamp(this.y - dy / this.k, -6000, 6000), k: this.k }, h = this.whole ? this.held(to) : to, f = soft ? 0.3 : 0
    this.x = h.x + (to.x - h.x) * f; this.y = h.y + (to.y - h.y) * f
    this.#all = !!this.whole && this.k <= this.whole.k * 1.01
  }
  zoom(f: number, px: number, py: number): void {
    this.stop()
    const x = this.wx(px), y = this.wy(py)
    const least = this.whole?.k ?? 0, k = clamp(this.k * f, 0.1, 1e5)
    this.k = k < least && f < 1 ? Math.max(least * 0.9, this.k <= least ? this.k * f ** 0.2 : least * (k / least) ** 0.2) : k
    this.x = x - (px - this.L - this.W / 2) / this.k; this.y = y - (py - this.T - this.H / 2) / this.k
    this.pan(0, 0)
  }

  /** One step of movement. It counts time, not frames: same speed at 30, 60 or 120 Hz. */
  step(t: number): boolean {
    const v = this.#flight
    if (v) {
      const q = clamp((t - v.t) / 650, 0, 1), e = q < 0.5 ? 4 * q ** 3 : 1 - (2 - 2 * q) ** 3 / 2, { a, b } = v
      const k = a.k * (b.k / a.k) ** e, s = Math.abs(Math.log(b.k / a.k)) < 0.05 ? e : (1 / a.k - 1 / k) / (1 / a.k - 1 / b.k)
      this.k = k; this.x = a.x + (b.x - a.x) * s; this.y = a.y + (b.y - a.y) * s
      this.progress = e
      if (q >= 1) this.#flight = null
      return true
    }
    const g = this.#glide
    if (g) {
      const dt = clamp(t - g.t, 0, 50) / 16.7, f = 0.93 ** dt
      g.t = t; this.pan(g.x * dt, g.y * dt, false); g.x *= f; g.y *= f
      if (Math.hypot(g.x, g.y) < 0.2) this.#glide = null
      return true
    }
    return false
  }
}
