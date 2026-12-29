import type { Choice, Content, Env } from '../ports/content.ts'
import type { Obj } from '../core/document.ts'
import { broken } from '../content/basic.ts'
import { clamp, smooth } from '../core/math.ts'
import { words } from '../core/words.ts'
import type { Camera } from './camera.ts'
import { contains, reach, trace } from './outline.ts'
import { colorOf, type Space, type Thing } from './scene.ts'

/** How big, compared with the space one is inside of, a space is when it gets read: before it starts to open. */
const NEAR = 0.3

export interface Shape { readonly id: string; readonly w: number; /** Only for what can be turned. */ readonly rot?: number }

/** How long a thing takes to answer that it has been chosen. */
const POP = 240
export interface Hit { s: Space; t?: Thing; u?: number; v?: number }

export const turned = (o: Obj): number => (typeof o['rot'] === 'number' && Number.isFinite(o['rot']) ? o['rot'] : 0)

/** Draws the map. It does not know what things are: it asks each content to draw itself, and the theme how a space is coloured. */
export class Painter {
  readonly c: CanvasRenderingContext2D
  readonly cam: Camera
  readonly env: Env
  readonly #contentOf: (o: Obj) => Content
  /** What failed once is not tried again until it changes. */
  readonly #broken = new WeakSet<Obj>()
  #base: DOMMatrix | null = null
  /** A space about to open whose inside has not been read yet. */
  onNear: (s: Space) => void = () => {}
  /** Something could not be drawn. The canvas may have been left in disorder: better to start it again. */
  onBroken: (o: Obj, e: unknown) => void = () => {}
  /** What is in the hand, or being written, is neither drawn nor found in its place. */
  hidden: ReadonlySet<string> = new Set()
  /** Chosen together: all with their outline. */
  many: ReadonlySet<string> = new Set()
  #chosen: { readonly id: string; readonly from: number } | null = null
  /** What is being made bigger or turned, before it is saved. */
  shape: Shape | null = null
  /** How each name fits in its space. Working it out for every name at every frame was half of the time spent on a crowded map. */
  readonly #fits = new Map<string, { readonly rows: readonly string[]; readonly px: number }>()
  /** The font set last by the names, or nothing when somebody else may have changed it. */
  #font = ''

  constructor(c: CanvasRenderingContext2D, cam: Camera, env: Env, contentOf: (o: Obj) => Content) { this.c = c; this.cam = cam; this.env = env; this.#contentOf = contentOf }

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
  openness(s: Space, k = this.cam.k): number { return s.parent ? smooth(0.45, 0.8, (s.R * k) / this.cam.full) : 1 }
  inside(s: Space, x: number, y: number): boolean { return !s.parent || contains(this.env.theme, s.seed, s.R, x - s.X, y - s.Y) }
  /** The deepest open space at that point, magnified `zoom` times. */
  spaceAt(s: Space, x: number, y: number, zoom = this.cam.k): Space {
    for (let i = s.spaces.length - 1; i >= 0; i--) { const k = s.spaces[i]!; if (!this.hidden.has(k.id) && this.openness(k, zoom) > 0.5 && this.inside(k, x, y)) return this.spaceAt(k, x, y, zoom) }
    return s
  }
  choicesOf(o: Obj): Choice[] { return this.#safe(o, (k) => k.choices?.(o, this.env) ?? []) }
  ratio(o: Obj): number { return this.#safe(o, (k) => k.ratio(this.c, o, this.env)) }

  /** What is under the finger: a thing, a closed space, or nothing. */
  hit(s: Space, x: number, y: number): Hit | null {
    for (let i = s.things.length - 1; i >= 0; i--) {
      // the point is turned back as much as the thing is turned
      if (this.hidden.has(s.things[i]!.o.id)) continue
      const t = s.things[i]!, w = t.w * s.R, h = this.ratio(t.o), a = -turned(t.o), dx = (x - (s.X + t.x * s.R)) / w, dy = (y - (s.Y + t.y * s.R)) / w
      const u = dx * Math.cos(a) - dy * Math.sin(a) + 0.5, v = dx * Math.sin(a) + dy * Math.cos(a) + h / 2
      if (u >= 0 && u <= 1 && v >= 0 && v <= h) return { s, t, u, v }
    }
    for (let i = s.spaces.length - 1; i >= 0; i--) { const k = s.spaces[i]!; if (!this.hidden.has(k.id) && this.inside(k, x, y)) return this.openness(k) > 0.5 ? this.hit(k, x, y) : { s: k } }
    return null
  }

  /** The letters have changed: a font has arrived. */
  forget(): void { this.#fits.clear() }

  draw(root: Space): void { this.#font = ''; this.#base = this.c.getTransform(); this.#inside(root, 1); this.c.globalAlpha = 1 }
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

  thing(o: Obj, x: number, y: number, w: number): void {
    const { c } = this
    this.#safe(o, (k) => {
      c.save(); c.translate(x, y); c.rotate(turned(o))
      c.translate(-w / 2, (-w * k.ratio(c, o, this.env)) / 2)
      k.draw(c, o, w, this.env)
      c.restore()
    })
  }

  /** The whole screen is inside it, so nothing behind it can be seen: a little less than its nearest edge, because the line of the edge has holes. */
  #covers(s: Space): boolean {
    const { cam } = this, r = s.R * cam.k
    return r > cam.full && this.openness(s) === 1 && Math.hypot(Math.abs(cam.sx(s.X) - cam.W / 2) + cam.W / 2, Math.abs(cam.sy(s.Y) - cam.H / 2) + cam.H / 2) < r * 0.985 * reach(this.env.theme, s.seed).least
  }

  #inside(s: Space, A: number): void {
    // from the one that hides the others onwards
    const from = Math.max(0, s.spaces.findLastIndex((k) => this.#covers(k)))
    for (let i = from; i < s.spaces.length; i++) if (!this.hidden.has(s.spaces[i]!.id)) this.#space(s.spaces[i]!, A)
    const { cam } = this, f = s.R * cam.k
    for (const t of s.things) {
      if (this.hidden.has(t.o.id)) continue
      const now = this.shape?.id === t.o.id ? this.shape : null, pop = this.#pop(t.o.id), w = (now?.w ?? t.w) * f * (1 + 0.05 * pop), x = cam.sx(s.X + t.x * s.R), y = cam.sy(s.Y + t.y * s.R)
      if (w < 3 || x + w < 0 || x - w > cam.W || y + w * 2 < 0 || y - w * 2 > cam.H) continue
      const o = now?.rot === undefined ? t.o : { ...t.o, rot: now.rot }
      this.c.globalAlpha = A; this.thing(o, x, y, w); this.#font = ''
      if (pop) {
        const { c } = this, h = w * this.ratio(o)
        c.save(); c.translate(x, y); c.rotate(turned(o))
        this.#outline(pop, (g) => c.roundRect(-w / 2 - g, -h / 2 - g, w + 2 * g, h + 2 * g, w * this.env.theme.card.round + g))
        c.restore()
      }
    }
  }

  #space(s: Space, A: number): void {
    const { c, cam } = this, pop = this.#pop(s.id), x = cam.sx(s.X), y = cam.sy(s.Y), r = s.R * cam.k * (1 + 0.05 * pop), far = r * (reach(this.env.theme, s.seed).most + 0.04)
    if (r < 3 || x + far < 0 || x - far > cam.W || y + far < 0 || y - far > cam.H) return
    const open = this.openness(s)
    c.globalAlpha = A
    if (!s.ready && s.R * cam.aim.k > cam.full * NEAR && cam.meets(s.X, s.Y, s.R * 1.15)) this.onNear(s)
    if (!s.spaces.some((k) => this.#covers(k))) this.env.theme.space(c, s.seed, colorOf(s), { x, y, r, open })
    if (open > 0) this.#inside(s, A * open)
    if (open < 1) this.#name(s, x, y, r, A * (1 - open))
    if (pop) {
      c.globalAlpha = A
      this.#outline(pop, (g) => trace(this.env.theme, s.seed, x, y, r, g, (x, y) => c.lineTo(x, y)))
    }
  }

  #setFont(font: string): void { if (font !== this.#font) this.c.font = this.#font = font }

  #fit(name: string, r: number): { readonly rows: readonly string[]; readonly px: number } {
    const { c } = this, key = `${r}|${this.env.theme.titleFont}|${name}`, known = this.#fits.get(key)
    if (known) return known
    let rows = ['']
    for (const p of name.split(' ')) { const l = rows.at(-1)!; if (l && (l + ' ' + p).length > 11) rows.push(p); else rows[rows.length - 1] = l ? `${l} ${p}` : p }
    const font = (px: number) => this.#setFont(this.#title(px))
    let px = clamp(r * 0.19, 12, 38), width = 0
    font(px)
    for (const l of rows) width = Math.max(width, c.measureText(l).width)
    // one very long word would make the whole name too small to read: there, and only there, words are broken
    const least = Math.min(px, Math.max(px * 0.6, 9))
    if (r >= 24 && width * least > r * 1.6 * px && rows.some((l) => l.length > 16)) {
      font(px = least)
      const most = Math.max(1, Math.floor((r * 1.5) / (px * 1.12)))
      rows = rows.flatMap((l) => { const pieces = Math.ceil(c.measureText(l).width / (r * 1.6)), n = Math.ceil(l.length / pieces); return Array.from({ length: Math.ceil(l.length / n) }, (_, i) => l.slice(i * n, (i + 1) * n)) })
      if (rows.length > most) { rows = rows.slice(0, most); rows[most - 1] = rows[most - 1]!.slice(0, -1) + '…' }
      width = Math.max(...rows.map((l) => c.measureText(l).width))
    }
    if (width > r * 1.6) px *= (r * 1.6) / width
    // while zooming every frame has its own sizes: they are not worth keeping
    if (this.#fits.size > 2000) this.#fits.clear()
    const fit = { rows, px }
    this.#fits.set(key, fit)
    return fit
  }
  #title(px: number): string { return `600 ${px}px ${this.env.theme.titleFont},system-ui,sans-serif` }

  #name(s: Space, x: number, y: number, r: number, A: number): void {
    const { c } = this, t = this.env.theme, { rows, px } = this.#fit(s.name || words.unnamed, r)
    if (px < 6) return
    this.#setFont(this.#title(px))
    c.globalAlpha = A * (s.name ? 1 : 0.72); c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'
    c.strokeStyle = t.halo(colorOf(s)); c.lineWidth = px * 0.42; c.fillStyle = t.palette.ink
    const h = px * 1.12, y0 = y - ((rows.length - 1) * h) / 2
    for (let i = 0; i < rows.length; i++) c.strokeText(rows[i]!, x, y0 + i * h)
    for (let i = 0; i < rows.length; i++) c.fillText(rows[i]!, x, y0 + i * h)
    // one face per person, so a shared space is recognised at a glance
    const d = clamp(px * 0.4, 4, 12), n = Math.min(s.faces.length, 6), y1 = y0 + (rows.length - 0.35) * h + d
    for (let i = 0; i < n; i++) {
      const f = s.faces[i]!, X = x + (i - (n - 1) / 2) * d * 1.75
      c.fillStyle = '#fff'; c.beginPath(); c.arc(X, y1, d * 1.15, 0, 7); c.fill()
      c.fillStyle = f.color; c.beginPath(); c.arc(X, y1, d * 0.95, 0, 7); c.fill()
      if (d > 6) { c.fillStyle = t.palette.ink; this.#font = ''; c.font = `600 ${d}px ${t.textFont},system-ui,sans-serif`; c.fillText(f.letter, X, y1 + d * 0.06) }
    }
  }
}
