import type { Choice, Content, Env } from '../ports/content.ts'
import type { Obj } from '../core/document.ts'
import type { Theme } from '../ports/theme.ts'
import { broken } from '../content/basic.ts'
import { clamp, smooth } from '../core/math.ts'
import { words } from '../core/words.ts'
import type { Camera } from './camera.ts'
import { arrange, biggest, type Item } from './glimpse.ts'
import { body, contains, reach, room, trace } from './outline.ts'
import type { Rect } from './pack.ts'
import { colorOf, type Space, type Thing } from './scene.ts'
import { Stills, type Frame, type Wanted } from './stills.ts'

/** How big, compared with the space one is inside of, a space is when it gets read: before it starts to open. */
const NEAR = 0.3

export interface Shape { readonly id: string; readonly w: number; /** Only for what can be turned. */ readonly rot?: number }

const PIN = typeof Path2D === 'undefined' ? (null as never) : new Path2D('M9 4h6l-.8 6.200L17 13.500H7l2.800-3.300zM12 13.500V20')
/** How long a thing takes to answer that it has been chosen. */
const POP = 240
/** How a name goes in its space. `end` and `wide`: how wide the last row and the widest are, in letters as tall as 1. */
interface Fit { readonly rows: readonly string[]; readonly px: number; readonly end: number; readonly wide: number }
/** A picture inside a thing, `part` of it wide. */
interface Asked { readonly id: string; readonly ref: string; readonly part: number }
export interface Hit { s: Space; t?: Thing; u?: number; v?: number }

export const turned = (o: Obj): number => (typeof o['rot'] === 'number' && Number.isFinite(o['rot']) ? o['rot'] : 0)

/** Draws the map. It does not know what things are: it asks each content to draw itself, and the theme how a space is coloured. */
export class Painter {
  /** What it is drawing on: the map, or for a moment a still. */
  c: CanvasRenderingContext2D
  cam: Camera
  readonly env: Env
  readonly #contentOf: (o: Obj) => Content
  /** What something looks like: its own look, or that of the place where it is. Of what is nowhere on the map, the look of the map itself. */
  wearOf: (o: Obj) => Theme = () => this.env.theme
  /** The same as `env`, for each look there is on the map. */
  readonly #envs = new WeakMap<Theme, Env>()
  /** What failed once is not tried again until it changes. */
  readonly #broken = new WeakSet<Obj>()
  #base: DOMMatrix | null = null
  /** A space about to open whose inside has not been read yet. */
  onNear: (s: Space) => void = () => {}
  /** Something could not be drawn. The canvas may have been left in disorder: better to start it again. */
  onBroken: (o: Obj, e: unknown) => void = () => {}
  /** What is in the hand, or being written, is neither drawn nor found in its place. */
  hidden: ReadonlySet<string> = new Set()
  /** Those kept at hand have a pin next to their name. */
  pinned: ReadonlySet<string> = new Set()
  /** Chosen together: all with their outline. */
  many: ReadonlySet<string> = new Set()
  #chosen: { readonly id: string; readonly from: number } | null = null
  /** What covers the map at the top and at the bottom. */
  bars: { readonly top: number; readonly bottom: number } = { top: 0, bottom: 0 }
  /** What is being made bigger or turned, before it is saved. */
  shape: Shape | null = null
  /** How each name fits in its space. Working it out for every name at every frame was half of the time spent on a crowded map. */
  readonly #fits = new Map<string, Fit>()
  /** The view is moving: what has a still is drawn from there. */
  moving = false
  /** It is still, and nothing else is going on: stills can be got ready for when it moves. */
  resting = false
  readonly stills = new Stills()
  /** Each pane has its own, because the same space may be in two of them, each with its size. */
  readonly #seats = new WeakMap<Camera, number>()
  #seat = 0
  #count = 0
  /** The pictures asked for while a still is being drawn: when one of them changes, so does the still. */
  #asked: Asked[] | null = null
  readonly #pictures = new WeakMap<Obj, readonly Asked[]>()
  /** Goes up when anything changes: what a thing shows may depend on more than the thing. */
  age = 0
  /** How wide each word is in letters as tall as 1, for when the size changes at every frame. */
  readonly #units = new Map<string, number>()
  /** The font set last by the names, or nothing when somebody else may have changed it. */
  #font = ''

  /** What each closed space is letting one see, and where: for the tests. */
  readonly seen = new Map<string, readonly { readonly id: string; readonly x: number; readonly y: number; readonly w: number; readonly h: number }[]>()
  readonly #items = new WeakMap<Space, { readonly n: number; readonly hidden: ReadonlySet<string>; readonly l: readonly Item[] }>()

  constructor(c: CanvasRenderingContext2D, cam: Camera, env: Env, contentOf: (o: Obj) => Content) {
    this.c = c; this.cam = cam; this.#contentOf = contentOf
    const image: Env['image'] = (id, ref, w) => { this.#asked?.push({ id, ref, part: w / this.#wide }); return env.image(id, ref, w) }
    this.env = Object.create(env, { image: { value: image } }) as Env
  }
  /** How wide the thing being drawn on a still is. */
  #wide = 1

  /**
   * `paint` at (x, y), or the still of it while the view moves. `stamp` is all it depends on; `size` is what it grows with.
   * `most`: how big it gets, when it stops growing at a certain point.
   * Where nothing has grown it lands on whole pixels, so it is as sharp as the real one.
   */
  #still(key: string, stamp: readonly unknown[], x: number, y: number, size: number, turn: number, A: number, frame: (size: number) => Frame, paint: (size: number) => void, most = Infinity): boolean {
    if (!this.#base || this.#asked || !(this.moving || this.resting)) return false
    const { c, cam } = this, base = this.#base, D = base.a
    const wanted: Wanted = {
      key: `${this.#seat} ${key}`, stamp, size, D, frame,
      paint: (k, size) => {
        const was = this.c, b = this.#base, font = this.#font
        this.c = k; this.#base = k.getTransform(); this.#font = ''; this.#asked = []
        try { paint(size) } finally { this.c = was; this.#base = b; this.#font = font; this.#asked = null }
      },
    }
    if (!this.moving) { this.stills.later(wanted); return false }
    c.save(); c.globalAlpha = A; if (turn) { c.translate(x, y); c.rotate(turn) } else c.translate(Math.round(x * D) / D, Math.round(y * D) / D)
    const done = this.stills.draw(c, wanted, cam.still ? 0 : clamp(cam.aim.k / cam.k, 0.5, Math.max(1, Math.min(3, most / size))))
    c.restore(); this.#font = ''
    return done
  }
  /** The paper and the edge of a space, `r` big: `at` as the theme wants it. Tiles are few, big and quick to fill: a still of them costs more than it saves. */
  #body(s: Space, at: { readonly x: number; readonly y: number; readonly r: number; readonly open: number; readonly rx?: number; readonly ry?: number }, as: Theme): void {
    const { c } = this, { x, y, r, open, rx, ry } = at, color = colorOf(s), far = reach(as, s.seed).most + 0.04
    if (!open && as.tiles === null && rx === ry && this.#still(`${s.id} body`, [s.wear, as, s.seed, color], x, y, r, 0, c.globalAlpha, (r) => ({ left: -r * far, top: -r * far, right: r * far, bottom: r * far + 7 }), (r) => s.wear.space(this.c, s.seed, color, { x: 0, y: 0, r, open: 0 }, as), r)) return
    s.wear.space(c, s.seed, color, at, as)
  }

  #envOf(t: Theme): Env {
    if (t === this.env.theme) return this.env
    let e = this.#envs.get(t)
    if (!e) this.#envs.set(t, (e = Object.create(this.env, { theme: { value: t } }) as Env))
    return e
  }
  contentOf(o: Obj): Content { return this.#broken.has(o) ? broken : this.#contentOf(o) }
  /** What is chosen jumps up a little and gets an outline that closes in on it: the same for a thing and for a space. */
  choose(id: string | null, calm = false): void { if (id !== this.#chosen?.id) this.#chosen = id === null ? null : { id, from: calm ? -Infinity : performance.now() } }
  get popping(): boolean { return !!this.#chosen && performance.now() - this.#chosen.from < POP }
  /** From 0 to 1, going a bit further before coming back. */
  #pop(id: string): number {
    if (this.#chosen?.id !== id) return this.many.has(id) ? 1 : 0
    const t = Math.min(1, (performance.now() - this.#chosen.from) / POP) - 1
    return 1 + 2.7 * t ** 3 + 1.7 * t ** 2
  }

  /** Runs what a content does; if it fails, that thing is shown as broken and nothing else notices. */
  #safe<T>(o: Obj, f: (k: Content) => T): T {
    try { return f(this.contentOf(o)) } catch (e) {
      this.#broken.add(o); this.onBroken(o, e)
      if (this.#base) this.c.setTransform(this.#base)
      return f(broken)
    }
  }

  /** From 0 (closed, shows its name) to 1 (open, shows what is inside), depending on how big it is on screen. */
  openness(s: Space, at: { readonly x: number; readonly y: number; readonly k: number } = this.cam): number {
    if (!s.parent) return 1
    const big = (s.R * at.k) / this.cam.full
    if (!s.tile) return smooth(0.45, 0.8, big) * (s.bloom > 1 ? 1 - smooth(0, 0.25, Math.hypot(at.x - s.X, at.y - s.Y) / s.R - 0.9) : 1) // one that will fill the screen does it only when it is in front of us
    // a tile may already be big where it rests: there it is closed all the same. And of many that grow together, only the one in front of us opens
    const from = Math.max(0.45, s.tile.rest * 1.08), off = Math.hypot(Math.max(0, Math.abs(at.x - s.X) - s.tile.hw), Math.max(0, Math.abs(at.y - s.Y) - s.tile.hh)) / s.R
    return smooth(from, Math.min(0.97, Math.max(0.8, from + 0.22)), big) * (1 - smooth(0, 0.25, off))
  }
  inside(s: Space, x: number, y: number): boolean {
    if (!s.parent) return true
    if (!s.tile && s.bloom === 1) return contains(s.out, s.seed, s.R, x - s.X, y - s.Y)
    const b = body(s.out, s, this.openness(s))
    return contains(s.out, s.seed, 1, (x - b.x) / b.rx, (y - b.y) / b.ry)
  }
  /** The one that is opening is over the others: among tiles it grows until it is all there is, and so does one that has tiles inside. */
  #stack(s: Space): readonly Space[] {
    if (!s.spaces.some((k) => k.tile || k.bloom > 1)) return s.spaces
    let top: Space | undefined, most = 0
    for (const k of s.spaces) { if (!k.tile && k.bloom === 1) continue; const o = this.openness(k) || (this.#chosen?.id === k.id ? 0.01 : 0); if (o > most) { top = k; most = o } }
    return top ? [...s.spaces.filter((k) => k !== top), top] : s.spaces
  }
  /** The deepest open space at that point. With `zoom`, as it will be when the view is there, magnified that many times. */
  spaceAt(s: Space, x: number, y: number, zoom?: number): Space {
    const l = this.#stack(s)
    for (let i = l.length - 1; i >= 0; i--) { const k = l[i]!; if (!this.hidden.has(k.id) && this.openness(k, zoom === undefined ? this.cam : { x, y, k: zoom }) > 0.5 && this.inside(k, x, y)) return this.spaceAt(k, x, y, zoom) }
    return s
  }
  choicesOf(o: Obj): Choice[] { return this.#safe(o, (k) => k.choices?.(o, this.env) ?? []) }
  ratio(o: Obj, t: Theme = this.wearOf(o)): number { return this.#safe(o, (k) => k.ratio(this.c, o, this.#envOf(t))) }

  /** What is under the finger: a thing, a closed space, or nothing. */
  hit(s: Space, x: number, y: number): Hit | null {
    for (let i = s.things.length - 1; i >= 0; i--) {
      // the point is turned back as much as the thing is turned
      if (this.hidden.has(s.things[i]!.o.id)) continue
      const t = s.things[i]!, { X, Y, R } = s.table, w = t.w * R, h = this.ratio(t.o, t.wear), a = -turned(t.o), dx = (x - (X + t.x * R)) / w, dy = (y - (Y + t.y * R)) / w
      const u = dx * Math.cos(a) - dy * Math.sin(a) + 0.5, v = dx * Math.sin(a) + dy * Math.cos(a) + h / 2
      if (u >= 0 && u <= 1 && v >= 0 && v <= h) return { s, t, u, v }
    }
    const l = this.#stack(s)
    for (let i = l.length - 1; i >= 0; i--) { const k = l[i]!; if (!this.hidden.has(k.id) && this.inside(k, x, y)) return this.openness(k) > 0.5 ? this.hit(k, x, y) : { s: k } }
    return null
  }

  /** The letters have changed: a font has arrived. */
  forget(): void { this.#fits.clear(); this.#units.clear(); this.stills.clear() }

  /** A new frame begins. */
  begin(): void { this.seen.clear(); this.stills.begin() }
  /** Everything in `s`. When it is not the whole map its colour is all there is around, however far one looks: `A` is how much it covers what is there already. */
  draw(s: Space, A = 1): void {
    const { c, cam } = this
    this.#font = ''; this.#base = c.getTransform()
    this.#seats.set(cam, (this.#seat = this.#seats.get(cam) ?? ++this.#count))
    if (s.parent) {
      const b = body(s.out, s, 1), t = s.tile, k = cam.k, wide = (at: number, from: number, size: number, half: number): number => Math.max(1, ((Math.abs(at - from - size / 2) + size / 2) * 1.05) / half)
      const X = cam.sx(s.X), Y = cam.sy(s.Y), fx = t ? wide(X, cam.L, cam.W, t.hw * k) : 1, fy = t ? wide(Y, cam.T, cam.H, t.hh * k) : 1, at = { x: X + (b.x - s.X) * k * fx, y: Y + (b.y - s.Y) * k * fy, rx: b.rx * k * fx, ry: b.ry * k * fy }
      c.globalAlpha = A; if (!s.ready) this.onNear(s)
      if (!s.spaces.some((k) => this.#covers(k))) this.#body(s, { ...at, r: Math.min(at.rx, at.ry), open: 1 }, s.out)
    }
    this.#inside(s, A); c.globalAlpha = 1
  }
  /** A space as a circle as wide as `d`: its colour and the biggest things in it, or its first letter when there is nothing to show. */
  round(s: Space, d: number): void {
    const { c } = this, theme = s.wear, r = d / 2, l = s.shut ? [] : biggest(s.ready ? s : s.brief ?? { things: [], spaces: [] }, 2, (o, t) => this.ratio(o, t))
    this.#font = ''; this.#base = c.getTransform(); c.clearRect(0, 0, d, d); c.save(); c.beginPath(); c.arc(r, r, r, 0, 7); c.clip()
    c.globalAlpha = 1; theme.space(c, s.seed, colorOf(s), { x: r, y: r, r: d, rx: d, ry: d, open: 0 }, s.out)
    if (l.length) this.#glimpse(s, l, { x: r * 0.36, y: r * 0.36, w: r * 1.28, h: r * 1.28 }, 1, 0)
    else { c.font = this.#title(r * 0.9, theme); c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.strokeStyle = theme.halo(colorOf(s)); c.lineWidth = r * 0.3; c.fillStyle = theme.palette.ink; const [t = '?'] = s.name || '?', T = t.toUpperCase(); c.strokeText(T, r, r * 1.06); c.fillText(T, r, r * 1.06) }
    c.restore()
  }
  /** One that is in the hand: over everything else, wherever it says it is. */
  carried(s: Space): void { this.#font = ''; this.#space(s, 0.85); this.c.globalAlpha = 1 }

  /** Drawn with the same crayon as everything else, in the colour of the buttons that matter. */
  #outline(pop: number, trace: (gap: number) => void): void {
    const { c } = this, A = c.globalAlpha
    c.save(); c.globalAlpha = A * clamp(pop, 0, 1); c.lineWidth = 5; c.lineJoin = c.lineCap = 'round'
    c.beginPath(); trace(7 + 16 * (1 - pop)); c.closePath()
    // a plain line under the crayon, whose grain would leave holes around something small
    c.strokeStyle = this.env.theme.palette.chosen; c.stroke()
    this.env.theme.stroke(c, this.env.theme.palette.chosen); c.stroke(); c.stroke()
    c.restore()
  }

  thing(o: Obj, x: number, y: number, w: number, small = false, t: Theme = this.wearOf(o)): void {
    const on = this.moving || this.resting, known = on ? this.#pictures.get(o) : undefined, k = this.contentOf(o), h = on ? w * this.ratio(o, t) : 0
    if (on && !k.quick && this.#still(`${o.id} ${small ? 'small' : 'thing'}`, [o, k, t, this.age, ...known?.map((p) => this.env.image(p.id, p.ref, p.part * w)) ?? []], x, y, w, turned(o), this.c.globalAlpha,
      (w0) => { const m = w0 * 0.06 + 2, v = (h * w0) / w / 2 + m; return { left: -w0 / 2 - m, top: -v, right: w0 / 2 + m, bottom: v } },
      (w) => { this.#wide = w; this.#thing(o, 0, 0, w, small, t, 0); this.#pictures.set(o, this.#asked!) })) return
    this.#thing(o, x, y, w, small, t, turned(o))
  }
  #thing(o: Obj, x: number, y: number, w: number, small: boolean, t: Theme, turn: number): void {
    const { c } = this, env = this.#envOf(t)
    this.#safe(o, (k) => {
      c.save(); c.translate(x, y); c.rotate(turn)
      c.translate(-w / 2, (-w * k.ratio(c, o, env)) / 2)
      if (small && k.glimpse) k.glimpse(c, o, w, env); else k.draw(c, o, w, env)
      c.restore()
    })
  }

  /** The whole screen is inside it, so nothing behind it can be seen: a little less than its nearest edge, because the line of the edge has holes. */
  #covers(s: Space): boolean {
    const { cam } = this, { L, T } = cam, r = s.R * cam.k
    if (s.tile || s.bloom > 1) {
      if (this.openness(s) < 1) return false
      const theme = s.out, b = body(theme, s, 1), at = (x: number, y: number): boolean => contains(theme, s.seed, 0.985, (cam.wx(x) - b.x) / b.rx, (cam.wy(y) - b.y) / b.ry)
      return [0, 0.5, 1].every((u) => [0, 0.5, 1].every((v) => (u === 0.5 && v === 0.5) || at(L + cam.W * u, T + cam.H * v)))
    }
    return r > cam.full && this.openness(s) === 1 && Math.hypot(Math.abs(cam.sx(s.X) - L - cam.W / 2) + cam.W / 2, Math.abs(cam.sy(s.Y) - T - cam.H / 2) + cam.H / 2) < r * 0.985 * reach(s.out, s.seed).least
  }

  /** What a space lets one see while it is closed: a few things, and fewer where there is less room. */
  #window(s: Space): readonly Item[] {
    if (!s.wear.inside || s.shut) return []
    const n = (this.cam.W > 700 ? 3 : 2) + (s.wear.tiles === null && s.out.tiles === null ? 0 : 1), was = this.#items.get(s)
    if (was?.n === n && was.hidden === this.hidden) return was.l
    const l = biggest(s.ready ? s : s.brief ?? { things: [], spaces: [] }, n, (o, t) => this.ratio(o, t), this.hidden)
    this.#items.set(s, { n, hidden: this.hidden, l })
    return l
  }
  /** They are in `box` as they are inside, only closer. While the space opens (`e` from 0 to 1) each flies to its real place: there is no jump between what was seen and what is there. */
  #glimpse(s: Space, l: readonly Item[], box: Rect, A: number, e: number): void {
    const { c, cam } = this, theme = s.wear, T = s.table, k = cam.k, gap = Math.min(8, box.w * 0.05), mix = (a: number, b: number): number => a + (b - a) * e, at = arrange(l, box)
    const seen: { id: string; x: number; y: number; w: number; h: number }[] = []; this.seen.set(s.id, seen)
    l.forEach((i, n) => {
      const q = at[n]!, w = Math.max(q.w - gap, 1), h = Math.max(q.h - gap, 1), x = q.x + q.w / 2, y = q.y + q.h / 2, X = cam.sx(T.X + i.x * T.R), Y = cam.sy(T.Y + i.y * T.R)
      if (i.s) {
        // one inside another: only its name, there is no end otherwise
        const o = i.s, m = Math.min(w, h) / 2, b = s.ready ? body(theme, o) : { x: T.X + i.x * T.R, y: T.Y + i.y * T.R, rx: o.r * T.R, ry: o.r * T.R }, tile = theme.tiles !== null, f = tile ? 1 / theme.edge(o.seed, 0) : 1
        const a = { x: mix(x, cam.sx(b.x)), y: mix(y, cam.sy(b.y)), rx: mix(tile ? (w / 2) * f : m, b.rx * k), ry: mix(tile ? (h / 2) * f : m, b.ry * k) }
        seen.push({ id: i.id, x: a.x, y: a.y, w: (2 * a.rx) / f, h: (2 * a.ry) / f }); c.globalAlpha = A; this.#body(o, { ...a, r: Math.min(a.rx, a.ry), open: 0 }, theme)
        return void this.#name(o, a.x, a.y, Math.min(a.rx, a.ry * 1.4), A, 0, 0, false)
      }
      const own = i.t.wear, ratio = this.ratio(i.t.o, own), W0 = Math.min(w, h / ratio), W = mix(W0, i.t.w * T.R * k), full = W0 >= 100 ? 1 : smooth(0.2, 0.8, e)
      seen.push({ id: i.id, x: mix(x, X), y: mix(y, Y), w: W, h: W * ratio })
      if (full < 1) { c.globalAlpha = A; this.thing(i.t.o, mix(x, X), mix(y, Y), W, true, own) }
      if (full > 0) { c.globalAlpha = A * full; this.thing(i.t.o, mix(x, X), mix(y, Y), W, false, own) }
      this.#font = ''
    })
  }
  /** How big the name is when it is over what shows of the inside, and how much of the space it takes. */
  #over(s: Space, r: number): { readonly px: number; readonly tall: number } { const { rows, px } = this.#fit(s.name || words.unnamed, r, s.wear, 16), p = Math.min(px * 0.72, 24); return { px: p, tall: rows.length * p * 1.12 } }
  /** Name and, where there is room, what is inside. A name that would be too small to read, or would leave no room, stays alone. `area`: where the space is on the screen, `top` and `low` how much of it no button covers. */
  #front(s: Space, area: { readonly x: number; readonly y: number; readonly rx: number; readonly ry: number }, l: readonly Item[], x: number, y: number, r: number, A: number, open: number, top = -Infinity, low = Infinity): void {
    const q = room(s.out, s.seed), w = q.w * area.rx * 0.95, h = q.h * area.ry * 0.95, X = area.x + q.x * area.rx, Y = area.y + q.y * area.ry, y0 = Math.max(Y - h, top), y1 = Math.min(Y + h, low)
    const over = this.#over(s, r), up = l.length && over.px > 8.5 && over.tall < (y1 - y0) * 0.45 ? smooth(40, 40.6, Math.min(w, (y1 - y0) / 2)) : 0, under = this.#name(s, x, y, r, A * (1 - open), up, y0)
    if (up) this.#glimpse(s, l, { x: X - w, y: under, w: 2 * w, h: Math.max(8, y1 - under) }, A * up, smooth(0, 0.8, open))
  }

  #inside(s: Space, A: number, but: ReadonlySet<string> | null = null): void {
    // from the one that hides the others onwards
    const l = this.#stack(s), from = Math.max(0, l.findLastIndex((k) => this.#covers(k)))
    for (let i = from; i < l.length; i++) if (!this.hidden.has(l[i]!.id) && !but?.has(l[i]!.id)) this.#space(l[i]!, A)
    const { cam } = this, { X, Y, R } = s.table, f = R * cam.k
    for (const t of s.things) {
      if (this.hidden.has(t.o.id) || but?.has(t.o.id)) continue
      const now = this.shape?.id === t.o.id ? this.shape : null, pop = this.#pop(t.o.id), w = (now?.w ?? t.w) * f * (1 + 0.05 * pop), x = cam.sx(X + t.x * R), y = cam.sy(Y + t.y * R)
      if (w < 3 || cam.misses(x - w, y - w * 2, x + w, y + w * 2)) continue
      const o = now?.rot === undefined ? t.o : { ...t.o, rot: now.rot }
      this.c.globalAlpha = A; this.thing(o, x, y, w, false, t.wear); this.#font = ''
      if (pop) {
        const { c } = this, h = w * this.ratio(o, t.wear)
        c.save(); c.translate(x, y); c.rotate(turned(o))
        this.#outline(pop, (g) => c.roundRect(-w / 2 - g, -h / 2 - g, w + 2 * g, h + 2 * g, w * t.wear.card.round + g))
        c.restore()
      }
    }
  }

  #space(s: Space, A: number): void {
    if (s.tile) return this.#tile(s, A)
    const { c, cam } = this, pop = this.#pop(s.id), x = cam.sx(s.X), y = cam.sy(s.Y), r = s.R * cam.k * (1 + 0.05 * pop), open = this.openness(s), big = r * (1 + (s.bloom - 1) * open), far = big * (reach(s.out, s.seed).most + 0.04)
    if (r < 3 || cam.misses(x - far, y - far, x + far, y + far)) return
    c.globalAlpha = A
    if (!s.ready && s.R * cam.aim.k > cam.full * NEAR && cam.meets(s.X, s.Y, s.R * 1.15)) this.onNear(s)
    if (!s.spaces.some((k) => this.#covers(k))) this.#body(s, { x, y, r: big, open }, s.out)
    const l = open < 1 ? this.#window(s) : []
    if (open > 0) {
      // the tiles are as wide as the screen: until the space is too, they stay inside its edge
      const cut = s.bloom > 1 && open < 1
      if (cut) { c.save(); c.beginPath(); trace(s.out, s.seed, x, y, big, 0, (x, y) => c.lineTo(x, y)); c.clip() }
      this.#inside(s, A * open, l.length ? new Set(l.map((i) => i.id)) : null)
      if (cut) { c.restore(); this.#font = '' }
    }
    if (open < 1) if (l.length) this.#front(s, { x, y, rx: r, ry: r }, l, x, y, r, A, open); else this.#name(s, x, y, r, A * (1 - open))
    if (pop) {
      c.globalAlpha = A
      this.#outline(pop, (g) => trace(s.out, s.seed, x, y, big, g, (x, y) => c.lineTo(x, y)))
    }
  }

  #tile(s: Space, A: number): void {
    const { c, cam } = this, theme = s.out, { hw, hh, rest } = s.tile!, k = cam.k, pop = this.#pop(s.id), open = this.openness(s), b = body(theme, s, open), x = cam.sx(s.X), y = cam.sy(s.Y), w = hw * k, h = hh * k
    const m = 1.2 * (open ? 2 : 1)
    if (Math.min(w, h) < 2 || cam.misses(x - w * m, y - h * m, x + w * m, y + h * m)) return
    c.globalAlpha = A
    // read when it is about to open, not because its tile is a big one or next to that
    if (!s.ready && s.R * cam.aim.k > cam.full * Math.max(NEAR, rest * 1.04) && Math.abs(cam.aim.x - s.X) < hw && Math.abs(cam.aim.y - s.Y) < hh) this.onNear(s)
    const at = { x: cam.sx(b.x), y: cam.sy(b.y), rx: b.rx * k, ry: b.ry * k }
    if (!s.spaces.some((k) => this.#covers(k))) this.#body(s, { ...at, r: Math.min(at.rx, at.ry), open }, theme)
    const l = open < 1 ? this.#window(s) : []
    if (open > 0) this.#inside(s, A * open, l.length ? new Set(l.map((i) => i.id)) : null)
    if (open < 1) {
      // under the bars there would be a name nobody can read: it goes in the middle of what is left
      const end = cam.T + cam.H, top = Math.max(y - h, cam.T + this.bars.top * smooth(0, 40, 40 - (y - h - cam.T))), low = Math.min(y + h, end - this.bars.bottom * smooth(0, 60, y + h - end + 60)), free = low - top > 26
      const Y = free ? (top + low) / 2 : y, r = Math.min(w * 1.07, (free ? (low - top) / 2 : h) * 1.5), b0 = body(theme, s)
      if (l.length) this.#front(s, { x: cam.sx(b0.x), y: cam.sy(b0.y), rx: b0.rx * k, ry: b0.ry * k }, l, x, Y, r, A, open, ...(free ? [top + 8, low - 8] : [])); else this.#name(s, x, Y, r, A * (1 - open))
    }
    if (pop) {
      c.globalAlpha = A
      // with no room between the tiles, the outline is inside
      const inner = (theme.tiles ?? 0) < 8
      this.#outline(pop, (g) => trace(theme, s.seed, at.x, at.y, at.rx, inner ? 3 - g : g - 3, (x, y) => c.lineTo(x, y), at.ry))
    }
  }

  #setFont(font: string): void { if (font !== this.#font) this.c.font = this.#font = font }

  #fit(name: string, r: number, t: Theme, long = 11): Fit {
    const { c } = this, key = `${r}|${long}|${t.titleFont}|${name}`, known = this.#fits.get(key)
    if (known) return known
    let rows = ['']
    for (const p of name.split(' ')) { const l = rows.at(-1)!; if (l && (l + ' ' + p).length > long) rows.push(p); else rows[rows.length - 1] = l ? `${l} ${p}` : p }
    let px = clamp(r * 0.19, 12, 38), width = 0
    // while zooming every frame has its own sizes: the words are measured once, and the rest is arithmetic
    const font = (px: number) => { if (!this.moving) this.#setFont(this.#title(px, t)) }, wide = (l: string): number => (this.moving ? this.#unit(l, t) * px : c.measureText(l).width)
    font(px)
    for (const l of rows) width = Math.max(width, wide(l))
    // one very long word would make the whole name too small to read: there, and only there, words are broken
    const least = Math.min(px, Math.max(px * 0.6, 9))
    if (r >= 24 && width * least > r * 1.6 * px && rows.some((l) => l.length > 16)) {
      font(px = least)
      const most = Math.max(1, Math.floor((r * 1.5) / (px * 1.12)))
      rows = rows.flatMap((l) => { const pieces = Math.ceil(wide(l) / (r * 1.6)), n = Math.ceil(l.length / pieces); return Array.from({ length: Math.ceil(l.length / n) }, (_, i) => l.slice(i * n, (i + 1) * n)) })
      if (rows.length > most) { rows = rows.slice(0, most); rows[most - 1] = rows[most - 1]!.slice(0, -1) + '…' }
      width = Math.max(...rows.map(wide))
    }
    const end = wide(rows.at(-1)!) / px, most = width / px
    if (width > r * 1.6) px *= (r * 1.6) / width
    const fit = { rows, px, end, wide: most }
    if (this.moving) return fit
    if (this.#fits.size > 2000) this.#fits.clear()
    this.#fits.set(key, fit)
    return fit
  }
  #unit(l: string, t: Theme): number {
    const key = `${t.titleFont}|${l}`
    let u = this.#units.get(key)
    if (u === undefined) { if (this.#units.size > 2000) this.#units.clear(); this.#setFont(this.#title(100, t)); this.#units.set(key, (u = this.c.measureText(l).width / 100)) }
    return u
  }
  #title(px: number, t: Theme): string { return `600 ${px}px ${t.titleFont},system-ui,sans-serif` }

  /** In the middle, or more and more at the top (`up` from 0 to 1), smaller, when what is inside shows too. It says where it ends. */
  #name(s: Space, x: number, y: number, r: number, A: number, up = 0, top = 0, faces = true): number {
    const t = s.wear, fit = this.#fit(s.name || words.unnamed, r, t, up > 0.5 ? 16 : 11), px = up ? Math.min(fit.px * (1 - 0.28 * up), 38 - 14 * up) : fit.px, { rows } = fit
    if (px < 6) return y
    const h = px * 1.12, mid = y - ((rows.length - 1) * h) / 2, y0 = mid + (top + h * 0.6 - mid) * up, pin = this.pinned.has(s.id) && faces, n = faces ? Math.min(s.faces.length, 6) : 0, alpha = A * (s.name ? 1 : 0.72)
    const around = (px: number): Frame => { const d = clamp(px * 0.4, 4, 12), w = Math.max((fit.wide / 2 + 0.3) * px, pin ? (fit.end / 2 + 1.3) * px : 0, n * d + 2); return { left: -w, right: w, top: -px * 0.95, bottom: rows.length * px * 1.12 + (n ? d * 2.4 : 0) } }
    if (!this.#still(`${s.id} name`, [t, colorOf(s), rows.join('\n'), pin, n && s.faces], x, y0, px, 0, alpha, around, (px) => this.#letters(s, fit, 0, 0, px, 1, pin, n), 38)) this.#letters(s, fit, x, y0, px, alpha, pin, n)
    return n ? y0 + (rows.length - 0.35) * h + clamp(px * 0.4, 4, 12) * 2.5 : y0 + (rows.length - 0.4) * h + px * 0.1
  }
  /** The name itself, with its pin and the first `n` faces: the middle of its first row is at (x, y0). */
  #letters(s: Space, { rows, end }: Fit, x: number, y0: number, px: number, A: number, pin: boolean, n: number): void {
    const { c } = this, t = s.wear, h = px * 1.12
    this.#setFont(this.#title(px, t))
    c.globalAlpha = A; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'
    c.strokeStyle = t.halo(colorOf(s)); c.lineWidth = px * 0.42; c.fillStyle = t.palette.ink
    for (let i = 0; i < rows.length; i++) c.strokeText(rows[i]!, x, y0 + i * h)
    for (let i = 0; i < rows.length; i++) c.fillText(rows[i]!, x, y0 + i * h)
    if (pin) {
      const d = px * 0.95, X = x + (end * px) / 2 + px * 0.12, Y = y0 + (rows.length - 1) * h - d * 0.5
      c.save(); c.translate(X, Y); c.scale(d / 24, d / 24); c.lineCap = 'round'; c.lineWidth = 7; c.stroke(PIN); c.fill(PIN); c.strokeStyle = t.palette.ink; c.lineWidth = 2.2; c.stroke(PIN); c.restore()
    }
    // one face per person, so a shared space is recognised at a glance
    const d = clamp(px * 0.4, 4, 12), y1 = y0 + (rows.length - 0.35) * h + d
    for (let i = 0; i < n; i++) {
      const f = s.faces[i]!, X = x + (i - (n - 1) / 2) * d * 1.75
      c.fillStyle = '#fff'; c.beginPath(); c.arc(X, y1, d * 1.15, 0, 7); c.fill()
      c.fillStyle = f.color; c.beginPath(); c.arc(X, y1, d * 0.95, 0, 7); c.fill()
      if (d > 6) { c.fillStyle = t.palette.ink; this.#font = ''; c.font = `600 ${d}px ${t.textFont},system-ui,sans-serif`; c.fillText(f.letter, X, y1 + d * 0.06) }
    }
  }
}
