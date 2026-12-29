import { pack, type Group, type Groups, type Part, type Rect } from './pack.ts'
import { flood } from './outline.ts'
import { unit, type Frame, type Space } from './scene.ts'

/** The three sizes of a tile: each takes twice as much as the one before. */
export const SIZES = [1, 2, 4] as const
/** Where the things of a space lie, when it has spaces too: a tile like the others, always the last. */
export const TABLE = '·'

/** As they are read: whoever moves one, moves it for everybody. */
export const byOrder = (a: Space, b: Space): number => a.order - b.order || (a.id < b.id ? -1 : 1)

/** What the layout needs to know from outside. */
export interface Setting {
  /** The screen, the radius a space has on it when one is inside (`Camera.full`), and what the bars take. */
  readonly W: number; readonly H: number; readonly full: number; readonly top: number; readonly bottom: number
  /** Between two tiles in that space, in pixels, a little less on a phone: `null` where they are free, each where it was put. */
  gap(s: Space): number | null
  ratio(s: Space, i: number): number
  /** The screen itself is changing size, at this pace: the tiles go with it. */
  readonly slow?: boolean
  /** The screen is only a part of it: what is in a space is seen whole, not just enough to know it is there. */
  readonly small?: boolean
  /** Who asked for less movement finds everything already in its place. */
  readonly calm: boolean
}
/** A tile compared with the space it is in, whose radius is 1. */
interface Place { readonly x: number; readonly y: number; readonly hw: number; readonly hh: number }
interface Way { from: Place; to: Place; t: number; slow?: boolean | undefined }

/** How long the big movements take, and how: slow at the start and at the end. */
export const SLOW = 650
export const ease = (q: number): number => (q < 0.5 ? 4 * q ** 3 : 1 - (2 - 2 * q) ** 3 / 2)
const TIME = 380, mix = (a: number, b: number, e: number): number => a + (b - a) * e
const between = (a: Place, b: Place, e: number): Place => ({ x: mix(a.x, b.x, e), y: mix(a.y, b.y, e), hw: mix(a.hw, b.hw, e), hh: mix(a.hh, b.hh, e) })
const same = (a: Place, b: Place): boolean => Math.abs(a.x - b.x) + Math.abs(a.y - b.y) + Math.abs(a.hw - b.hw) + Math.abs(a.hh - b.hh) < 1e-6
/** Where something can be put: between two tiles, with the line that says so. */
export interface Border {
  readonly p: Space; readonly k: Space; readonly along: boolean; readonly order: number
  readonly between: readonly [Space | undefined, Space | undefined]
  readonly line: readonly [x0: number, y0: number, x1: number, y1: number]
}
/** `n` places in a row between two that are there, or before the first, or after the last. */
export function orders(a: Space | undefined, b: Space | undefined, n: number): number[] {
  const from = a?.order ?? (b?.order ?? 0) - n - 1, to = b?.order ?? from + n + 1
  return Array.from({ length: n }, (_, i) => from + ((to - from) * (i + 1)) / (n + 1))
}

/** One by itself would fill the screen, and going into it would not be seen: there is some room around it. */
const alone = (W: number, H: number, top: number, bottom: number): Rect => ({ x: W * 0.14, y: top + (H - top - bottom - H * 0.72) / 2, w: W * 0.72, h: H * 0.72 })

/** Where it is after so much time: it starts at once and stops slowly. */
const at = (w: Way, now: number): Place => { const q = Math.min(1, (now - w.t) / (w.slow ? SLOW : TIME)); return q >= 1 ? w.to : between(w.from, w.to, w.slow ? ease(q) : 1 - (1 - q) ** 3) }

/**
 * Lays the spaces as tiles that fill the screen, instead of where they are on the map: the numbers that are kept do not change,
 * so another look finds everything where it was. What moves glides to its place.
 */
export class Tiles {
  /** How they were grouped the last time, for each space and for each kind of screen. */
  readonly #groups = new Map<string, Groups>()
  /** What a certain set of tiles looked like: by going back one finds exactly that again. */
  readonly #seen = new Map<string, { readonly rects: Rect[]; readonly groups: Groups }>()
  readonly #ways = new Map<string, Way>()
  /** True while something is still on its way. */
  moving = false
  /** Those whose inside had already been laid: what comes there later arrives from somewhere. */
  readonly #known = new Set<string>()
  /** Where the tile of the things is, on the map. */
  readonly #tables = new Map<string, Rect>()
  readonly #rooms = new Map<string, Rect>()
  /** Where the things of a space were on their tile, on the screen when one is inside it. */
  readonly #frames = new Map<string, Frame & { readonly id: string }>()
  /** The groups have changed: they are worth keeping. */
  news = false
  /** The next time everything is already in its place: another screen, another look. */
  #still = true

  /** How the tiles are grouped, to find them the same tomorrow. Losing it does no harm. */
  save(): string { this.news = false; return JSON.stringify([...this.#groups].slice(-120).map(([k, g]) => [k, [...g]])) }
  load(saved: string): void {
    try { for (const [k, g] of JSON.parse(saved) as [string, [string, Group][]][]) this.#groups.set(k, new Map(g)) } catch { /* they are laid from scratch */ }
  }
  /** Is that point on the tile of the things? */
  onTable(s: Space, x: number, y: number): boolean { const q = this.#tables.get(s.id); return !q || (x > q.x && x < q.x + q.w && y > q.y && y < q.y + q.h) }

  /** The part of it that no button covers: a thing that stays inside moves none of the others. */
  room(s: Space): Rect | undefined { return this.#rooms.get(s.id) }

  settle(): void { this.#still = true; this.#frames.clear() }
  /** It comes from somewhere else, for example from the hand. */
  from(s: Space, f: Frame): void {
    const p = s.parent!, w = this.#ways.get(s.id), k = f.R / s.R
    if (w && s.tile) this.#ways.set(s.id, { ...w, from: { x: (f.X - p.X) / p.R, y: (f.Y - p.Y) / p.R, hw: (s.tile.hw * k) / p.R, hh: (s.tile.hh * k) / p.R }, t: performance.now() })
  }
  /** The border nearest to a point, when the point is near one: what is put there goes between the two. `far` and `band` are on the map. */
  border(p: Space, x: number, y: number, moving: ReadonlySet<string>, far: number, band: number, set: Setting): Border | null {
    const off = (k: Space): number => Math.hypot(Math.max(0, Math.abs(x - k.X) - k.tile!.hw), Math.max(0, Math.abs(y - k.Y) - k.tile!.hh))
    const k = p.spaces.filter((k) => k.tile && !moving.has(k.id) && off(k) <= far).sort((a, b) => off(a) - off(b))[0]
    if (!k) return null
    const u = x - k.X, v = y - k.Y, { hw, hh } = k.tile!, ex = hw - Math.abs(u), ey = hh - Math.abs(v)
    if (Math.min(ex, ey) > Math.min(band, Math.min(hw, hh) * 0.36)) return null
    const side = ex < ey, before = side ? u < 0 : v < 0, along = side !== set.H >= set.W, groups = this.#groups.get(this.#key(p.id, set)), mine = groups?.get(k.id)
    const pile = along ? [k] : p.spaces.filter((o) => o.tile && groups?.get(o.id)?.[1] === mine?.[1]), l = p.spaces.filter((o) => !moving.has(o.id)).sort(byOrder)
    const near = pile.filter((o) => !moving.has(o.id)).sort(byOrder), i = l.indexOf(before ? near[0]! : near.at(-1)!) + (before ? 0 : 1)
    const x0 = Math.min(...pile.map((o) => o.X - o.tile!.hw)), x1 = Math.max(...pile.map((o) => o.X + o.tile!.hw)), y0 = Math.min(...pile.map((o) => o.Y - o.tile!.hh)), y1 = Math.max(...pile.map((o) => o.Y + o.tile!.hh))
    const at = before ? (side ? x0 : y0) : side ? x1 : y1
    return { p, k, along, order: orders(l[i - 1], l[i], 1)[0]!, between: [l[i - 1], l[i]], line: side ? [at, y0, at, y1] : [x0, at, x1, at] }
  }
  /** It was put on that border: it stays there with the one it touched. */
  join(ids: readonly string[], { p, k, along }: Border, set: Setting): void {
    const key = this.#key(p.id, set), all = new Map(this.#groups.get(key)), g = all.get(k.id)
    if (g) for (const id of ids) all.set(id, along ? g : [g[0], ids[0]!, 0])
    this.#groups.set(key, all)
  }
  /** A phone upright, one lying down, one unfolded: each has its own way. */
  #key(id: string, { W, H }: Setting): string { return `${id} ${Math.round(Math.log2(W / H) * 2)}` }

  lay(root: Space, set: Setting): void {
    const now = performance.now(), { W, H, full, top, bottom } = set, there = new Set<string>()
    this.moving = false; if (set.calm) this.#still = true
    /** Where people put them, whatever is around: also inside a tile. */
    const free = (s: Space): void => {
      this.#tables.delete(s.id); this.#rooms.delete(s.id); s.table = { X: s.X, Y: s.Y, R: unit(s) }
      for (const k of s.spaces) { k.X = s.X + k.x * unit(s); k.Y = s.Y + k.y * unit(s); k.R = k.r * unit(s); k.tile = null; k.bloom = set.gap(k) === null || !k.spaces.length ? 1 : flood(k.out, k.seed, W / 2 / full, H / 2 / full); put(k) }
      if (s.ready) this.#known.add(s.id)
    }
    const put = (s: Space): void => {
      const gap = set.gap(s)
      if (gap === null) return free(s)
      const l = [...s.spaces].sort(byOrder), px = s.R / full, known = this.#known.has(s.id), w = W * px, h = H * px, parts: Part[] = l.map((k) => ({ id: k.id, size: k.size })), n = parts.length
      if (n && s.things.length) parts.push({ id: TABLE, size: 4 })
      let table: Rect | undefined = { x: 0, y: 0, w: W, h: H }
      if (n) {
        const key = this.#key(s.id, set), what = `${s.id} ${W} ${H} ${parts.map((p) => p.id + p.size).join(' ')}`
        let r = this.#seen.get(what)
        if (r) this.#seen.delete(what)
        r ??= pack(parts, W, H, this.#groups.get(key))
        this.#seen.set(what, r); if (this.#groups.get(key) !== r.groups) { this.#groups.delete(key); this.#groups.set(key, r.groups); this.news = true }
        if (this.#seen.size > 400) this.#seen.delete(this.#seen.keys().next().value!)
        const g = (gap * Math.min(1, Math.min(W, H) / 470)) / 2, X = (v: number) => g + (v * (W - 2 * g)) / W, Y = (v: number) => g + (v * (H - 2 * g)) / H
        const rects = n + s.things.length === 1 ? [alone(W, H, top, bottom)] : r.rects.map((q): Rect => ({ x: X(q.x) + g, y: Y(q.y) + g, w: X(q.x + q.w) - X(q.x) - 2 * g, h: Y(q.y + q.h) - Y(q.y) - 2 * g }))
        l.forEach((k, i) => {
          const q = rects[i]!, to: Place = { x: (q.x + q.w / 2 - W / 2) / full, y: (q.y + q.h / 2 - H / 2) / full, hw: Math.max(q.w, 1) / 2 / full, hh: Math.max(q.h, 1) / 2 / full }
          let way = this.#ways.get(k.id)
          // one that has just come here grows from the middle of its place
          if (!way || this.#still) this.#ways.set(k.id, (way = this.#still || !known ? { from: to, to, t: -Infinity } : { from: { ...to, hw: to.hw * 0.3, hh: to.hh * 0.3 }, to, t: now }))
          else if (!same(way.to, to)) this.#ways.set(k.id, (way = { from: at(way, now), to, t: now, slow: set.slow }))
          there.add(k.id)
          const p = at(way, now)
          if (p !== way.to) this.moving = true
          k.X = s.X + p.x * s.R; k.Y = s.Y + p.y * s.R
          // inside it, the screen is as wide as the tile, or as tall: the whole screen is in it
          const rest = Math.min((2 * p.hw * full) / W, (2 * p.hh * full) / H)
          k.tile = { hw: p.hw * s.R, hh: p.hh * s.R, rest }; k.R = rest * s.R
          put(k)
        })
        table = rects[n]
        if (table) this.#tables.set(s.id, { x: s.X - w / 2 + table.x * px, y: s.Y - h / 2 + table.y * px, w: table.w * px, h: table.h * px })
      }
      if (!n || !s.things.length) { this.#tables.delete(s.id); this.#rooms.delete(s.id) }
      s.table = table && s.things.length ? this.#glide(`${s.id} ${TABLE}`, s, this.#table(s, table, set, { x: s.X - w / 2, y: s.Y - h / 2, px }), now, known, there, set.slow) : { X: s.X, Y: s.Y, R: unit(s) }
      if (s.ready) this.#known.add(s.id)
    }
    Object.assign(root, { X: 0, Y: 0, R: set.gap(root) === null ? 1 : full })
    put(root)
    for (const id of this.#ways.keys()) if (!there.has(id)) this.#ways.delete(id)
    this.#still = false
  }

  /** The group of the things goes to its new place as the tiles do. */
  #glide(id: string, s: Space, f: Frame, now: number, known: boolean, there: Set<string>, slow?: boolean): Frame {
    const to: Place = { x: (f.X - s.X) / s.R, y: (f.Y - s.Y) / s.R, hw: f.R / s.R, hh: 0 }, was = this.#ways.get(id)
    let way = was
    if (!way || this.#still || !known) way = { from: to, to, t: -Infinity }
    else if (!same(way.to, to)) way = { from: at(way, now), to, t: now, slow }
    this.#ways.set(id, way); there.add(id)
    const p = at(way, now)
    if (p !== way.to) this.moving = true
    return { X: s.X + p.x * s.R, Y: s.Y + p.y * s.R, R: p.hw * s.R }
  }

  /**
   * The things keep their arrangement. Alone in their space they are where they were put, and come nearer only when some would be out of the screen.
   * With tiles beside them they have one of their own: the group is in the middle of it, as big as it can be. While that tile stays the same so does the group,
   * as long as everything fits: whoever drags a note must find it where it was let go.
   */
  #table(s: Space, q: Rect, { W, H, full, top, bottom, ratio, small }: Setting, o: { x: number; y: number; px: number }): Frame {
    const alone = !s.spaces.length, part = alone && !small ? 0.2 : 0.5, x: number[] = [], y: number[] = []
    s.things.forEach((t, i) => { const w = t.w * part, h = w * ratio(s, i); x.push(t.x - w, t.x + w); y.push(t.y - h, t.y + h) })
    const x0 = Math.min(...x), x1 = Math.max(...x), y0 = Math.min(...y), y1 = Math.max(...y)
    const l = q.x + 14, r = q.x + q.w - 14, t = q.y + (q.y < 20 ? top : 14), b = q.y + q.h - (q.y + q.h > H - 20 ? bottom : 14)
    if (!alone) this.#rooms.set(s.id, { x: o.x + l * o.px, y: o.y + t * o.px, w: (r - l) * o.px, h: (b - t) * o.px })
    // on the map things are measured in pixels, inside a space against its radius
    const one = s.parent ? full : 1, fits = Math.min(Math.max(20, r - l) / (x1 - x0), Math.max(20, b - t) / (y1 - y0))
    const id = `${q.x} ${q.y} ${q.w} ${q.h}`, was = alone ? { id, X: W / 2, Y: H / 2, R: one } : this.#frames.get(s.id), now = was?.id === id ? was : undefined
    const R = Math.max(Math.min(fits, now?.R ?? one), one * 0.02), within = (low: number, high: number, a: number, z: number, v = (low + high) / 2 - ((a + z) / 2) * R): number => Math.min(high - z * R, Math.max(low - a * R, v))
    const f = { id, X: within(l, r, x0, x1, now?.X), Y: within(t, b, y0, y1, now?.Y), R }
    if (!alone) this.#frames.set(s.id, f)
    return { X: o.x + f.X * o.px, Y: o.y + f.Y * o.px, R: R * o.px }
  }
}
