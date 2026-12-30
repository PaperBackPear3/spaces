import type { Env, Face } from '../ports/content.ts'

type C = CanvasRenderingContext2D
export const font = (env: Env, px: number, weight = 600): string => `${weight} ${px}px ${env.theme.textFont},system-ui,sans-serif`

/** Everything that is a sheet starts from here: corners and shadow are those of the look. */
export function card(c: C, env: Env, w: number, h: number, fill = env.theme.palette.paper): void {
  const { round, shadow, line } = env.theme.card
  c.fillStyle = shadow; c.beginPath(); c.roundRect(w * 0.012, w * 0.03, w, h, w * round); c.fill()
  c.fillStyle = fill; c.beginPath(); c.roundRect(0, 0, w, h, w * round); c.fill()
  if (line) { c.strokeStyle = line; c.lineWidth = Math.max(0.8, w * 0.008); c.stroke() }
}

const wrapped = new Map<string, string[]>()
/** Wraps once: measuring text on every frame is what costs the most. Sizes are relative to the card width. */
export function wrap(c: C, env: Env, text: string, size: number, width: number, max: number): string[] {
  const key = `${env.theme.textFont}|${size}|${width}|${max}|${text}`
  let out = wrapped.get(key)
  if (out) return out
  if (wrapped.size > 2000) wrapped.clear()
  // letters that belong to the device may be wider when they are small, as in Safari: they are measured small, or what is written would reach the edge
  const unit = env.theme.textFont.startsWith('ui-') ? 12 / size : 1000
  c.font = font(env, size * unit)
  const limit = width * unit, measure = (s: string) => c.measureText(s).width
  /** How many letters of a word stay on one line. It is looked for from the start, because the word may be as long as a book: measuring all of it for each line would stop the app. */
  const fits = (word: string): number => {
    let least = 1, over = 16
    while (over < word.length && measure(word.slice(0, over)) <= limit) { least = over; over *= 2 }
    if (over >= word.length) { if (measure(word) <= limit) return word.length; over = word.length }
    while (over - least > 1) { const i = (least + over) >> 1; if (measure(word.slice(0, i)) <= limit) least = i; else over = i }
    // half of a family of emoji is wider than all of it: a few letters further it may fit again
    for (let i = Math.min(word.length, least + 16); i > least; i--) if (measure(word.slice(0, i)) <= limit) return i
    return least
  }
  out = []
  // one line more than can be seen is enough to know that there is more
  for (const paragraph of text.split('\n')) {
    if (out.length > max) break
    let line = ''
    for (let word of paragraph.split(' ')) {
      if (out.length > max) break
      for (let i = fits(word); i < word.length && out.length <= max; i = fits(word)) {
        if (i > 2 && word.length - i === 1) i-- // a full stop does not go on a line by itself
        if (line) { out.push(line); line = '' }
        out.push(word.slice(0, i)); word = word.slice(i)
      }
      const t = line ? `${line} ${word}` : word
      if (line && measure(t) > limit) { out.push(line); line = word } else line = t
    }
    out.push(line)
  }
  if (out.length > max) { out = out.slice(0, max); let l = out[max - 1]!; while (l.length > 1 && measure(l + '…') > limit) l = l.slice(0, -1).trimEnd(); out[max - 1] = l + '…' }
  wrapped.set(key, out)
  return out
}
/** Goes up when the letters change: what was worked out from their width is not good any more. */
export let letters = 0
/** To call when the real fonts arrive. */
export const forgetWraps = (): void => { wrapped.clear(); letters++ }

export function lines(c: C, env: Env, text: readonly string[], w: number, x: number, y: number, size: number, step: number, color = env.theme.palette.ink, weight = 600): void {
  if (w * size < 3.5) return
  c.fillStyle = color; c.font = font(env, w * size, weight); c.textAlign = 'left'; c.textBaseline = 'alphabetic'
  for (let i = 0; i < text.length; i++) c.fillText(text[i]!, w * x, w * (y + i * step))
}

/** A round place for a tick: empty, or of the colour of who has ticked it. The sign is there too, for who does not tell colours apart. */
export function tick(c: C, env: Env, x: number, y: number, r: number, done: string | null): void {
  c.beginPath(); c.arc(x, y, r, 0, 7); c.lineWidth = Math.max(0.8, r * 0.17)
  if (!done) { c.strokeStyle = env.theme.palette.muted; c.stroke(); return }
  c.fillStyle = done; c.fill()
  c.strokeStyle = env.theme.palette.ink; c.lineCap = c.lineJoin = 'round'; c.beginPath()
  c.moveTo(x - r * 0.42, y + r * 0.02); c.lineTo(x - r * 0.1, y + r * 0.36); c.lineTo(x + r * 0.45, y - r * 0.34); c.stroke()
}

/** Somebody, as under the name of a space: their letter on their colour. */
export function face(c: C, env: Env, f: Face, x: number, y: number, r: number): void {
  c.fillStyle = f.color; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill()
  if (r < 3) return
  c.fillStyle = env.theme.palette.ink; c.font = font(env, r * 1.25); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(f.letter, x, y + r * 0.06)
}
/** Its day has gone and it is not done: a sign, and not only a colour. */
export function lateSign(c: C, env: Env, x: number, y: number, r: number): void {
  const p = env.theme.palette
  c.fillStyle = p.players[0]; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill()
  c.strokeStyle = p.ink; c.lineCap = 'round'; c.lineWidth = r * 0.3; c.beginPath(); c.moveTo(x, y - r * 0.5); c.lineTo(x, y + r * 0.08); c.moveTo(x, y + r * 0.52); c.lineTo(x, y + r * 0.53); c.stroke()
}
