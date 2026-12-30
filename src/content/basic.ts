import type { Content, Env } from '../ports/content.ts'
import type { Theme } from '../ports/theme.ts'
import type { Obj } from '../core/document.ts'
import { ending, kindOf } from '../core/kinds.ts'
import { words } from '../core/words.ts'
import { card, lines, wrap } from './paper.ts'

const str = (v: unknown): string => (typeof v === 'string' ? v : '')
const num = (v: unknown, fallback: number): number => (typeof v === 'number' && Number.isFinite(v) ? v : fallback)

export const NOTE_COLORS = ['#ffffff', '#ffefb8', '#dff1fb', '#fde0ec']
/** A crayon is too strong to read on: a note takes half of it. Older notes only have the number of their paper. */
export function noteColor(o: Obj, theme: Theme): string {
  const own = str(o['color'])
  if (!/^#[0-9a-f]{6}$/i.test(own)) return theme.tint(NOTE_COLORS[num(o['bg'], 0)] ?? NOTE_COLORS[0]!)
  const c = theme.tint(own)
  return '#' + [1, 3, 5].map((i) => Math.round((parseInt(c.slice(i, i + 2), 16) + 255) / 2).toString(16).padStart(2, '0')).join('')
}
/** Where the text sits inside a note: the field used for writing goes exactly there. */
export const NOTE = { x: 0.09, y: 0.075, width: 0.82, size: 0.105, step: 0.14 }

export const note: Content = {
  type: 'note',
  ratio: (c, o, env) => Math.max(0.42, 0.2 + wrap(c, env, str(o['text']), NOTE.size, NOTE.width, 14).length * NOTE.step),
  draw(c, o, w, env) {
    card(c, env, w, w * this.ratio(c, o, env), noteColor(o, env.theme))
    lines(c, env, wrap(c, env, str(o['text']), NOTE.size, NOTE.width, 14), w, NOTE.x, 0.185, NOTE.size, NOTE.step)
  },
  /** The first words, in bigger letters. */
  glimpse(c, o, w, env) {
    const text = str(o['text']), h = this.ratio(c, o, env), said = new Set(text.split(/\s+/))
    const at = (k: number): readonly string[] => wrap(c, env, text, NOTE.size * k, NOTE.width, Math.max(1, Math.floor((h - 0.1) / (NOTE.step * k))))
    // not so big as to break a word, or to show only a piece of the first one
    const k = [1.75, 1.4, 1.15].find((k) => at(k).every((l) => l.endsWith('…') ? l.includes(' ') || said.has(l.slice(0, -1)) : said.has(l.split(' ').at(-1)!))) ?? 1, size = NOTE.size * k
    card(c, env, w, w * h, noteColor(o, env.theme))
    lines(c, env, at(k), w, NOTE.x, 0.09 + size * 0.9, size, NOTE.step * k)
  },
  choices: (o, env) => [
    { label: words.write, icon: 'edit', onMap: true, changes: true, act: () => env.edit(o.id) }, { label: words.edit, icon: 'color', changes: true, act: () => env.recolor(o.id) },
    { label: words.copy, icon: 'copy', act: () => env.copy(str(o['text'])) },
  ],
  describe: (o) => str(o['text']),
}

const site = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, '') } catch { return 'link' } }
/** The picture of a postcard: as tall as it is, within reason, because the document may come from others. */
const pictureOf = (o: Obj, ref: unknown): number => (str(ref) ? Math.min(1.2, Math.max(0.4, num(o['aspect'], 0.56))) * 0.9 + 0.05 : 0)
/** In the place of a picture that has to be asked for. */
function button(c: CanvasRenderingContext2D, env: Env, w: number, y: number): void {
  const p = env.theme.palette, size = w * 0.105, h = size * 2.1
  c.save(); c.font = `600 ${size}px ${env.theme.textFont}`; c.textAlign = 'center'; c.textBaseline = 'middle'
  const W = Math.min(w * 0.86, c.measureText(words.showPhotos).width + size * 1.8)
  c.fillStyle = p.paper; c.beginPath(); c.roundRect((w - W) / 2, y - h / 2, W, h, h / 2); c.fill()
  c.fillStyle = p.ink; c.fillText(words.showPhotos, w / 2, y + size * 0.05, w * 0.8); c.restore()
}
const pictured = (o: Obj, ref: unknown) => (str(ref) ? { ref: str(ref), to: pictureOf(o, ref) } : null)
function picture(c: CanvasRenderingContext2D, o: Obj, ref: string, w: number, H: number, env: Env): void {
  const im = env.image(o.id, ref, w), m = w * 0.05, W = w - 2 * m
  c.beginPath(); c.roundRect(m, m, W, H, w * env.theme.card.inner)
  if (im) {
    // it fills its place: what is too much is cut on both sides
    const k = Math.min(im.width / W, im.height / H), a = W * k, b = H * k
    c.save(); c.clip(); c.drawImage(im, (im.width - a) / 2, (im.height - b) / 2, a, b, m, m, W, H); c.restore()
  } else { c.fillStyle = env.theme.palette.line; c.fill(); if (env.asks?.(o.id, ref)) button(c, env, w, m + H / 2) }
}
export const link: Content = {
  type: 'link',
  ratio: (c, o, env) => pictureOf(o, o['ref']) + 0.29 + wrap(c, env, str(o['text']), 0.1, 0.76, 3).length * 0.13,
  draw(c, o, w, env) {
    const p = env.theme.palette, top = pictureOf(o, o['ref'])
    card(c, env, w, w * this.ratio(c, o, env))
    if (top) picture(c, o, str(o['ref']), w, w * (top - 0.05), env)
    c.fillStyle = p.players[0]; c.beginPath(); c.arc(w * 0.13, w * (top + 0.125), w * 0.045, 0, 7); c.fill()
    lines(c, env, [site(str(o['url']))], w, 0.21, top + 0.155, 0.08, 0.1, p.muted, 400)
    lines(c, env, wrap(c, env, str(o['text']), 0.1, 0.76, 3), w, 0.09, top + 0.32, 0.1, 0.13)
  },
  picture: (o) => pictured(o, o['ref']),
  choices(o, env) {
    const url = str(o['url'])
    // other people's documents may hold anything: only the web is opened
    return [...(/^https?:\/\//i.test(url) ? [{ label: words.open, icon: 'open' as const, href: url }] : []), { label: words.copy, icon: 'copy', act: () => env.copy(url) }]
  },
  describe: (o) => str(o['text']),
}

export const photo: Content = {
  type: 'photo',
  ratio: (_c, o) => num(o['aspect'], 0.75) * 0.9 + 0.1,
  draw(c, o, w, env) {
    const h = w * this.ratio(c, o, env), m = w * 0.05, im = env.image(o.id, str(o['ref']), w)
    card(c, env, w, h)
    c.beginPath(); c.roundRect(m, m, w - 2 * m, h - 2 * m, w * env.theme.card.inner)
    if (im) { c.save(); c.clip(); c.drawImage(im, m, m, w - 2 * m, h - 2 * m); c.restore() } else { c.fillStyle = env.theme.palette.line; c.fill(); if (env.asks?.(o.id, str(o['ref']))) button(c, env, w, h / 2) }
  },
  picture: (o) => (str(o['ref']) ? { ref: str(o['ref']), to: Infinity } : null),
  turns: true, quick: true,
  choices: (o, env) => [{ label: words.closer, icon: 'closer', onMap: true, act: () => env.closer(o.id) }, { label: words.saveFile, icon: 'save', act: () => env.save(o.id) }],
  describe: (o) => str(o['name']) || words.photo,
}

export const file: Content = {
  type: 'file',
  ratio(c, o, env) { const top = pictureOf(o, o['cover']); return top ? top + 0.09 + wrap(c, env, str(o['name']), 0.09, 0.82, 2).length * 0.12 : 0.48 },
  draw(c, o, w, env) {
    const p = env.theme.palette, name = str(o['name']), top = pictureOf(o, o['cover'])
    card(c, env, w, w * this.ratio(c, o, env))
    if (top) {
      picture(c, o, str(o['cover']), w, w * (top - 0.05), env)
      if (kindOf(name) === 'video') {
        const x = w / 2, y = (w * (top + 0.05)) / 2, r = w * 0.09
        c.fillStyle = p.paper; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill()
        c.fillStyle = p.ink; c.beginPath(); c.moveTo(x - r * 0.3, y - r * 0.45); c.lineTo(x + r * 0.5, y); c.lineTo(x - r * 0.3, y + r * 0.45); c.fill()
      }
      return lines(c, env, wrap(c, env, name, 0.09, 0.82, 2), w, 0.09, top + 0.105, 0.09, 0.12)
    }
    // a sheet with a folded corner, and what kind it is
    const x = w * 0.07, y = w * 0.09, W = w * 0.23, H = w * 0.3, f = w * 0.07
    c.fillStyle = p.players[1]; c.beginPath(); c.moveTo(x, y); c.lineTo(x + W - f, y); c.lineTo(x + W, y + f); c.lineTo(x + W, y + H); c.lineTo(x, y + H); c.fill()
    c.fillStyle = p.paper; c.globalAlpha = 0.6; c.beginPath(); c.moveTo(x + W - f, y); c.lineTo(x + W, y + f); c.lineTo(x + W - f, y + f); c.fill(); c.globalAlpha = 1
    lines(c, env, [ending(name).slice(0, 4).toUpperCase()], w, 0.09, 0.33, 0.065, 0.1)
    lines(c, env, wrap(c, env, name, 0.09, 0.56, 3), w, 0.35, 0.18, 0.09, 0.12)
  },
  picture: (o) => pictured(o, o['cover']),
  // what nobody here can read is only downloaded
  choices(o, env) {
    // one too big to be here is seen on the storage where it is
    if (str(o['big'])) { const href = env.page(str(o['big'])); return [{ label: words.open, icon: 'open', ...(href ? { href } : { act: () => env.notify(words.bigElsewhere) }) }] }
    return [...(kindOf(str(o['name'])) ? [{ label: words.open, icon: 'open' as const, act: () => env.view(o.id) }] : []), { label: words.saveFile, icon: 'save', act: () => env.save(o.id) }]
  },
  describe: (o) => str(o['name']),
}

export type Stroke = [color: string, ...points: number[]]
export const drawing: Content = {
  type: 'drawing',
  ratio: (_c, o) => num(o['aspect'], 1),
  draw(c, o, w, env) {
    if (!Array.isArray(o['strokes'])) return
    c.lineWidth = w * num(o['thick'], 0.05); c.lineCap = c.lineJoin = 'round'
    for (const [color, ...p] of o['strokes'] as Stroke[]) {
      env.theme.stroke(c, color); c.beginPath(); c.moveTo(p[0]! * w, p[1]! * w)
      for (let i = 2; i < p.length; i += 2) c.lineTo(p[i]! * w, p[i + 1]! * w)
      c.stroke(); c.stroke()
    }
  },
  turns: true,
  /** Fewer points: at that size nobody could tell. */
  brief(o) {
    const l = Array.isArray(o['strokes']) ? (o['strokes'] as Stroke[]).slice(0, 40) : [], n = l.reduce((t, s) => t + s.length / 2, 0), each = Math.max(1, Math.ceil(n / 130))
    return { ...o, strokes: l.map(([color, ...p]): Stroke => [color, ...p.filter((_, i) => (i >> 1) % each === 0 || i >= p.length - 2).map((v) => Math.round(v * 100) / 100)]) }
  },
  choices: (o, env) => [{ label: words.closer, icon: 'closer', onMap: true, act: () => env.closer(o.id) }],
  describe: () => words.drawing,
}

/** A type this version does not know: it is visible, it can be moved, it is never lost. */
export const unknown: Content = {
  type: '?',
  ratio: () => 0.5,
  draw(c, _o, w, env) {
    card(c, env, w, w * 0.5)
    lines(c, env, words.needsNewer, w, 0.09, 0.22, 0.085, 0.13, env.theme.palette.muted)
  },
  describe: (o: Obj) => words.unknownThing(o.type),
}

/** Something went wrong while drawing it: the rest of the map goes on, and this can still be moved or deleted. */
export const broken: Content = {
  type: '!',
  ratio: () => 0.5,
  draw(c, _o, w, env) {
    card(c, env, w, w * 0.5)
    lines(c, env, words.cannotShow, w, 0.09, 0.22, 0.085, 0.13, env.theme.palette.muted)
  },
  describe: () => words.brokenThing,
}

/** While the code of a content type is on its way. */
export const waiting: Content = { type: '…', ratio: () => 1, draw: (c, _o, w, env) => card(c, env, w, w), describe: () => '' }
