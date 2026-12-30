import { $ } from './dom.ts'

/** One thing that can be done: always a round button, with its drawing and one word. */
export interface Action {
  readonly label: string
  /** For screen readers, when the word shown is a short one. */
  readonly full?: string
  /** The inside of an svg, from `icons.ts` or from who provides the action. */
  readonly icon: string
  readonly href?: string
  /** It deletes: it is red, and nothing else is. */
  readonly danger?: boolean
  /** What the Delete key does. */
  readonly byKey?: boolean
  act(): void
}
export interface Point { readonly x: number; readonly y: number }
/** The middle and the size, on screen, of what the actions belong to. */
export interface Box extends Point { readonly w: number; readonly h: number; /** A space: how far its edge is in that direction, compared with half its width. */ readonly edge?: (angle: number) => number }

export const SIZE = 72, HANDLE = 46
const STEP = SIZE + 4, GAP = 8, EDGE = 8
/** What the bars take at the top and at the bottom; a phone may need more, for its own things. */
export const bars = { top: 76, bottom: 88 }

const slide = (v: number[], low: number, high: number): number => Math.max(low - Math.min(...v), Math.min(0, high - Math.max(...v)))
/** Moves everything as one piece to stay on screen, so the buttons never end up one over the other. */
function onScreen(p: Point[], W: number, H: number): Point[] {
  const dx = slide(p.map((q) => q.x), EDGE + SIZE / 2, W - EDGE - SIZE / 2), dy = slide(p.map((q) => q.y), bars.top + SIZE / 2, H - bars.bottom - SIZE / 2)
  return p.map((q) => ({ x: q.x + dx, y: q.y + dy }))
}

/** Where `n` round buttons go around a thing: an arc over it, or under it when there is no room above. */
export function around(n: number, b: Box, W: number, H: number): Point[] {
  // the farthest its edge gets, over the middle and under it: that is where the buttons are
  const reach = (side: -1 | 1) => (b.edge ? Math.max(...[-0.5, -0.25, 0, 0.25, 0.5].map((a) => Math.cos(a) * b.edge!(side * (Math.PI / 2 + a)))) : 1), tall = b.h / 2 + GAP + SIZE / 2
  const above = tall + (b.h / 2) * (reach(-1) - 1), below = tall + (b.h / 2) * (reach(1) - 1), R = Math.max(b.w, b.h, 80) / 2 + GAP + SIZE / 2
  const over = b.y - above - SIZE / 2 >= bars.top || b.y + below + SIZE / 2 > H - bars.bottom, up = over ? above : below
  return onScreen(Array.from({ length: n }, (_, i) => {
    const dx = (i - (n - 1) / 2) * STEP, fall = Math.min(up, (R - Math.sqrt(Math.max(0, R * R - dx * dx))) * 0.7)
    return { x: b.x + dx, y: b.y + (over ? fall - up : up - fall) }
  }), W, H)
}

/** Where they go around a point: in rows of three, more when the screen is low. The last row is the full one, near the thumb. */
export function grid(n: number, at: Point, W: number, H: number): Point[] {
  const rows = Math.max(1, Math.floor((H - bars.top - bars.bottom) / STEP)), wide = Math.max(3, Math.ceil(n / rows)), all = Math.ceil(n / wide), first = n - (all - 1) * wide
  return onScreen(Array.from({ length: n }, (_, i) => {
    const row = i < first ? 0 : 1 + Math.floor((i - first) / wide), len = row ? wide : first, k = row ? (i - first) % wide : i
    return { x: at.x + (k - (len - 1) / 2) * STEP, y: at.y + (row - (all - 1) / 2) * STEP }
  }), W, H)
}

/** The corner to pull, on the edge of the thing: on the other side from the actions when there is room, and never under one of them. */
export function corner(b: Box, others: readonly Point[], W: number, H: number): Point {
  const m = HANDLE / 2, far = (SIZE + HANDLE) / 2, ys = others.map((o) => o.y), side = ys.reduce((n, v) => n + v, 0) / (ys.length || 1) > b.y ? -1 : 1
  const at = (h: number, v: number): [number, number] => { const q = b.edge ? 0.74 * b.edge(Math.atan2(v, h)) : 1; return [b.x + h * ((b.w / 2) * q + 6), b.y + v * ((b.h / 2) * q + 6)] }
  const free = [at(1, side), at(-1, side), at(1, -side), at(-1, -side), [at(1, side)[0], Math.max(...ys) + far], [at(1, side)[0], Math.min(...ys) - far]]
    .map(([x, y]) => ({ x: Math.min(W - EDGE - m, Math.max(EDGE + m, x!)), y: Math.min(H - bars.bottom - m, Math.max(bars.top + m, y!)) }))
  return free.find((c) => others.every((o) => Math.hypot(o.x - c.x, o.y - c.y) >= far)) ?? free[0]!
}

function fill(box: HTMLElement, actions: readonly Action[]): void {
  box.replaceChildren(...actions.map((a, i) => {
    const b = document.createElement(a.href ? 'a' : 'button')
    if (a.href) Object.assign(b, { href: a.href, target: '_blank', rel: 'noopener noreferrer' })
    b.className = `button round${a.danger ? ' danger' : ''}`
    b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${a.icon}</svg><span></span>` // only our own shapes
    b.querySelector('span')!.textContent = a.label
    if (a.full) b.setAttribute('aria-label', a.full)
    b.toggleAttribute('data-by-key', !!a.byKey)
    b.style.setProperty('--i', String(i))
    b.onclick = () => a.act()
    return b
  }))
  box.hidden = !actions.length
}
/** They come out of what they belong to: `from` is its middle. */
function put(k: HTMLElement, p: Point, from: Point, size = SIZE): void {
  k.style.translate = `${p.x - size / 2}px ${p.y - size / 2}px`
  k.style.setProperty('--from', `${from.x - size / 2}px ${from.y - size / 2}px`)
}

export function showAround(label: string, actions: readonly Action[]): void { $('around').setAttribute('aria-label', label); fill($('around'), actions) }
export function placeAround(b: Box, W: number, H: number): void {
  const list = [...$('around').children] as HTMLElement[], at = around(list.length, b, W, H)
  list.forEach((k, i) => put(k, at[i]!, b))
  if (!$('shape').hidden) put($('shape'), corner(b, at, W, H), b, HANDLE)
}
export const hideAround = (): void => { $('around').hidden = true; $('shape').hidden = true }

/** What can be put on the map: the same buttons, out of the + or out of the point that was touched. */
export function showMenu(actions: readonly Action[], at: Point, from: Point, W: number, H: number): void {
  fill($('menu'), actions)
  const p = grid(actions.length, at, W, H)
  ;([...$('menu').children] as HTMLElement[]).forEach((k, i) => put(k, p[i]!, from))
}
