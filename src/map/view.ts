import { clamp } from '../core/math.ts'
import { Camera, type Pose } from './camera.ts'
import { flood, reach } from './outline.ts'
import type { Rect } from './pack.ts'
import type { Painter } from './painter.ts'
import { findSpace, type Space } from './scene.ts'
import { ease, SLOW, Tiles } from './tiles.ts'

interface Bars { readonly top: number; readonly bottom: number }
/** Where it goes when it changes size: to see all of its place, a certain space, or what it was showing. */
export type Goal = 'all' | 'stay' | { readonly on: string }
export interface Fit {
  readonly goal: Goal
  /** What covers it at the top and at the bottom, and how round its corners are. */
  readonly bars: Bars
  readonly round: number
  /** Where it comes from, when it was not there before. */
  readonly from?: Rect
  /** At once, for who asked for less movement or when it is the screen that has changed. */
  readonly now?: boolean
}
/** A view told against a space: the same whatever the screen, and wherever that space goes meanwhile. */
interface Seen { readonly x: number; readonly y: number; readonly k: number }
interface Move { readonly t: number; readonly box: Rect; readonly to: Rect; readonly fit: Fit; readonly was: Bars; readonly round: number; readonly veil: number; readonly about: string; readonly seen: Seen }

const NONE: Bars = { top: 0, bottom: 0 }, ROOM = 22, NEARER = 1.7, mix = (a: number, b: number, e: number): number => a + (b - a) * e
const against = (s: Space, p: Pose, full: number): Seen => ({ x: (p.x - s.X) / s.R, y: (p.y - s.Y) / s.R, k: (p.k * s.R) / full })
const there = (s: Space, p: Seen, full: number): Pose => ({ x: s.X + p.x * s.R, y: s.Y + p.y * s.R, k: (p.k * full) / s.R })

/**
 * One look at the map: the whole screen, or one of the panes when there are many. Each has its own camera, and its own tree of spaces too,
 * because tiles are cut for the shape they are in. Who handles the gestures works on one of them at a time, and does not know which.
 */
export class View {
  readonly cam = new Camera()
  readonly tiles = new Tiles()
  root!: Space
  /** Something has changed since its tree was built. */
  stale = true
  /** The size its tiles are cut for: when it is changing, the one it will have. */
  area = { W: 1, H: 1, full: 1 }
  /** How each space was laid the last time. */
  laidOut = new Map<string, boolean>()
  bars: Bars = NONE
  round = 0
  /** One of many: it does not leave the space `place`, or the whole map when that is `null`. */
  pane = false
  place: string | null = null
  /** How much the colour of its place is all there is around it, from 0 to 1. */
  #veil = 0
  #swell = 1
  #all: { x0: number; y0: number; x1: number; y1: number } | null = null
  #fills = false
  #move: Move | null = null

  get base(): Space { return (this.place && findSpace(this.root, this.place)) || this.root }
  get moving(): boolean { return !!this.#move }
  /** How far it is on its way, from 0 to 1. */
  progress = 1
  get box(): Rect { const { L, T, W, H } = this.cam; return { x: L, y: T, w: W, h: H } }
  /** Where it will be when it stops. */
  get end(): Rect { return this.#move?.to ?? this.box }
  #put(r: Rect): void { const { cam } = this; cam.L = r.x; cam.T = r.y; cam.W = r.w; cam.H = r.h }

  /** After every layout: how much there is in its place. `fills`: that is laid for the whole of it already. */
  measure(fills: boolean, ratio: (s: Space, i: number) => number): void {
    this.#fills = fills; this.#all = null
    const s = this.base, T = s.table
    if (this.pane && !fills) {
      const a = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity }, add = (x: number, y: number, w: number, h: number): void => { a.x0 = Math.min(a.x0, x - w); a.x1 = Math.max(a.x1, x + w); a.y0 = Math.min(a.y0, y - h); a.y1 = Math.max(a.y1, y + h) }
      for (const k of s.spaces) { const r = k.R * reach(k.out, k.seed).most; add(k.X, k.Y, r, r) }
      s.things.forEach((t, i) => { const w = (t.w * T.R) / 2; add(T.X + t.x * T.R, T.Y + t.y * T.R, w, w * ratio(s, i)) })
      if (a.x0 < a.x1) this.#all = a
    }
    this.#hold()
  }
  /** The view from which all of its place is seen, now. */
  #whole(): Pose {
    const { cam } = this, s = this.base, a = this.#all
    if (this.#fills) return s.parent ? cam.on(s) : { x: 0, y: 0, k: cam.full / s.R }
    // a pane is small: what is there comes nearer than when one goes in, but a single note is not as big as the pane, and what is closed stays closed
    const door = cam.full / s.R, most = s.parent ? Math.max(door, Math.min(NEARER * door, (0.42 * cam.full) / Math.max(...s.spaces.map((k) => k.R), 1e-9))) : 1
    if (!a) return s.parent ? cam.on(s) : { x: 0, y: 0, k: most }
    const k = Math.min(most, Math.max(20, cam.W - 2 * ROOM) / (a.x1 - a.x0), Math.max(20, cam.H - 2 * ROOM) / (a.y1 - a.y0)), w = cam.W / 2 / k, h = cam.H / 2 / k, m = ROOM / k
    if (!s.parent) return { x: (a.x0 + a.x1) / 2, y: (a.y0 + a.y1) / 2, k }
    return { x: clamp(s.X, a.x1 + m - w, a.x0 - m + w), y: clamp(s.Y, a.y1 + m - h, a.y0 - m + h), k }
  }
  #hold(): void {
    const { cam } = this, s = this.base
    if (!this.pane) { cam.whole = null; if (!this.#move) return }
    const w = this.#whole(); if (this.pane) cam.whole = w
    // a little more than what one can get to see
    if (s.parent && !s.tile) this.#swell = flood(s.out, s.seed, (Math.abs(w.x - s.X) + (cam.W / 2 / w.k) * 1.14) / s.R, (Math.abs(w.y - s.Y) + (cam.H / 2 / w.k) * 1.14) / s.R)
  }

  /** It goes to another part of the screen. The tiles are cut at once for where it will be, and glide there with it. `about` is the space that keeps its place in it. */
  resize(to: Rect, fit: Fit, about: Space, area = to): void {
    const { cam } = this, s = fit.goal === 'all' ? this.base : typeof fit.goal === 'object' ? findSpace(this.root, fit.goal.on) ?? this.base : about
    if (fit.from) this.#put(fit.from)
    this.progress = 0; this.#move = { t: fit.now ? -Infinity : performance.now(), box: this.box, to, fit, was: { ...this.bars }, round: this.round, veil: this.#veil, about: s.id, seen: against(s, cam, cam.full) }
    const was = this.box; this.#put(area); this.area = { W: area.w, H: area.h, full: cam.full }; this.#put(was)
    if (fit.now) this.tiles.settle()
    this.stale = true
  }
  /** As big as that, before there is anything in it. */
  appear(r: Rect, round: number): void { this.#put(r); this.round = round; this.#veil = this.pane ? 1 : 0; this.area = { W: r.w, H: r.h, full: this.cam.full } }
  /** One step towards where it is going. */
  step(now: number): boolean {
    const m = this.#move
    if (!m) return false
    const q = clamp((now - m.t) / SLOW, 0, 1), e = this.progress = ease(q), { cam } = this, { to, fit } = m, still = cam.still
    this.#put(to)
    const s = findSpace(this.root, m.about) ?? this.base, end = fit.goal === 'all' ? against(s, this.pane ? this.#whole() : s.parent ? cam.on(s) : cam.home(s), cam.full) : fit.goal === 'stay' ? m.seen : { x: 0, y: 0, k: 1 }
    this.#put({ x: mix(m.box.x, to.x, e), y: mix(m.box.y, to.y, e), w: mix(m.box.w, to.w, e), h: mix(m.box.h, to.h, e) })
    this.bars = q === 1 ? fit.bars : { top: mix(m.was.top, fit.bars.top, e), bottom: mix(m.was.bottom, fit.bars.bottom, e) }
    this.round = mix(m.round, fit.round, e); this.#veil = mix(m.veil, this.pane ? 1 : 0, e)
    this.#hold()
    // somebody may have sent it elsewhere meanwhile: then it gets there by itself
    if (still) { const p = there(s, { x: mix(m.seen.x, end.x, e), y: mix(m.seen.y, end.y, e), k: m.seen.k * (end.k / m.seen.k) ** e }, cam.full); cam.jump(q === 1 && fit.goal !== 'all' ? cam.held(p) : p, fit.goal === 'all' && this.pane) }
    if (q === 1) this.#move = null
    return true
  }

  draw(painter: Painter): void {
    const s = this.base, v = this.#veil
    if (!s.parent || v < 1) painter.draw(this.root)
    if (!s.parent || !v) return
    const was = s.bloom
    s.bloom = this.#swell; painter.draw(s, v); s.bloom = was
  }
}
