import type { Content } from '../ports/content.ts'
import type { Obj } from '../core/document.ts'
import { words } from '../core/words.ts'
import { card, lines, wrap } from './paper.ts'

const str = (v: unknown): string => (typeof v === 'string' ? v : '')
const num = (v: unknown, fallback: number): number => (typeof v === 'number' && Number.isFinite(v) ? v : fallback)

export const NOTE_COLORS = ['#ffffff', '#ffefb8', '#dff1fb', '#fde0ec']
/** Where the text sits inside a note: the field used for writing goes exactly there. */
export const NOTE = { x: 0.09, y: 0.075, width: 0.82, size: 0.105, step: 0.14 }

export const note: Content = {
  type: 'note',
  ratio: (c, o, env) => Math.max(0.42, 0.2 + wrap(c, env, str(o['text']), NOTE.size, NOTE.width, 14).length * NOTE.step),
  draw(c, o, w, env) {
    card(c, w, w * this.ratio(c, o, env), NOTE_COLORS[num(o['bg'], 0)] ?? NOTE_COLORS[0]!, 0.04)
    lines(c, env, wrap(c, env, str(o['text']), NOTE.size, NOTE.width, 14), w, NOTE.x, 0.185, NOTE.size, NOTE.step)
  },
  describe: (o) => str(o['text']),
}

const site = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, '') } catch { return 'link' } }
export const link: Content = {
  type: 'link',
  ratio: (c, o, env) => 0.29 + wrap(c, env, str(o['text']), 0.1, 0.76, 3).length * 0.13,
  draw(c, o, w, env) {
    const p = env.theme.palette
    card(c, w, w * this.ratio(c, o, env), p.paper, 0.09)
    c.fillStyle = p.players[0]; c.beginPath(); c.arc(w * 0.13, w * 0.125, w * 0.045, 0, 7); c.fill()
    lines(c, env, [site(str(o['url']))], w, 0.21, 0.155, 0.08, 0.1, p.muted, 400)
    lines(c, env, wrap(c, env, str(o['text']), 0.1, 0.76, 3), w, 0.09, 0.32, 0.1, 0.13)
  },
  describe: (o) => str(o['text']),
}

export const photo: Content = {
  type: 'photo',
  ratio: (_c, o) => num(o['aspect'], 0.75) * 0.9 + 0.1,
  draw(c, o, w, env) {
    const h = w * this.ratio(c, o, env), m = w * 0.05, im = env.image(o.id, str(o['ref']), w)
    card(c, w, h, env.theme.palette.paper, 0.025)
    if (im) c.drawImage(im, m, m, w - 2 * m, h - 2 * m)
    else { c.fillStyle = env.theme.palette.line; c.fillRect(m, m, w - 2 * m, h - 2 * m) }
  },
  describe: (o) => str(o['name']) || words.photo,
}

export const file: Content = {
  type: 'file',
  ratio: () => 0.48,
  draw(c, o, w, env) {
    card(c, w, w * 0.48, env.theme.palette.paper, 0.07)
    c.fillStyle = env.theme.palette.players[1]; c.beginPath(); c.roundRect(w * 0.08, w * 0.1, w * 0.2, w * 0.28, w * 0.03); c.fill()
    lines(c, env, wrap(c, env, str(o['name']), 0.09, 0.56, 3), w, 0.35, 0.18, 0.09, 0.12)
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
  describe: () => words.drawing,
}

/** A type this version does not know: it is visible, it can be moved, it is never lost. */
export const unknown: Content = {
  type: '?',
  ratio: () => 0.5,
  draw(c, _o, w, env) {
    card(c, w, w * 0.5, env.theme.palette.paper)
    lines(c, env, words.needsNewer, w, 0.09, 0.22, 0.085, 0.13, env.theme.palette.muted)
  },
  describe: (o: Obj) => words.unknownThing(o.type),
}

/** Something went wrong while drawing it: the rest of the map goes on, and this can still be moved or deleted. */
export const broken: Content = {
  type: '!',
  ratio: () => 0.5,
  draw(c, _o, w, env) {
    card(c, w, w * 0.5, env.theme.palette.paper)
    lines(c, env, words.cannotShow, w, 0.09, 0.22, 0.085, 0.13, env.theme.palette.muted)
  },
  describe: () => words.brokenThing,
}

/** While the code of a content type is on its way. */
export const waiting: Content = { type: '…', ratio: () => 1, draw: (c, _o, w, env) => card(c, w, w, env.theme.palette.paper, 0.07), describe: () => '' }
