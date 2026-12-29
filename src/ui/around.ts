import { $ } from './dom.ts'

export interface Action { readonly label: string; /** For screen readers, when the word shown is a short one. */ readonly full?: string; readonly icon: string; readonly href?: string; act(): void }
/** The middle and the size, on screen, of what the actions belong to. */
export interface Box { readonly x: number; readonly y: number; readonly w: number; readonly h: number }

export const SIZE = 70, HANDLE = 46
const STEP = SIZE + 6, GAP = 8, EDGE = 8, TOP = 76, BOTTOM = 88

/**
 * Where `n` round buttons go: an arc over the thing, or under it when there is no room above.
 * The arc is moved as one piece to stay on screen, so the buttons never end up one over the other.
 */
export function around(n: number, b: Box, W: number, H: number): { x: number; y: number }[] {
  const up = b.h / 2 + GAP + SIZE / 2, R = Math.max(b.w, b.h, 80) / 2 + GAP + SIZE / 2
  const over = b.y - up - SIZE / 2 >= TOP || b.y + up + SIZE / 2 > H - BOTTOM
  const p = Array.from({ length: n }, (_, i) => {
    const dx = (i - (n - 1) / 2) * STEP, fall = Math.min(up, (R - Math.sqrt(Math.max(0, R * R - dx * dx))) * 0.7)
    return { x: b.x + dx, y: b.y + (over ? fall - up : up - fall) }
  })
  const slide = (v: number[], low: number, high: number) => Math.max(low - Math.min(...v), Math.min(0, high - Math.max(...v)))
  const dx = slide(p.map((q) => q.x), EDGE + SIZE / 2, W - EDGE - SIZE / 2), dy = slide(p.map((q) => q.y), TOP + SIZE / 2, H - BOTTOM - SIZE / 2)
  return p.map((q) => ({ x: q.x + dx, y: q.y + dy }))
}

/** The corner to pull: on the other side from the actions when there is room, and never under one of them. */
export function corner(b: Box, others: readonly { x: number; y: number }[], W: number, H: number): { x: number; y: number } {
  const m = HANDLE / 2, far = (SIZE + HANDLE) / 2, x = b.w / 2 + 6, y = b.h / 2 + 6, ys = others.map((o) => o.y), side = ys.reduce((n, v) => n + v, 0) / (ys.length || 1) > b.y ? -1 : 1
  const free = [[b.x + x, b.y + side * y], [b.x - x, b.y + side * y], [b.x + x, b.y - side * y], [b.x - x, b.y - side * y], [b.x + x, Math.max(...ys) + far], [b.x + x, Math.min(...ys) - far]]
    .map(([x, y]) => ({ x: Math.min(W - EDGE - m, Math.max(EDGE + m, x!)), y: Math.min(H - BOTTOM - m, Math.max(TOP + m, y!)) }))
  return free.find((c) => others.every((o) => Math.hypot(o.x - c.x, o.y - c.y) >= far)) ?? free[0]!
}

export function showAround(label: string, actions: readonly Action[], shapes = false): void {
  $('shape').hidden = !shapes
  const box = $('around')
  box.setAttribute('aria-label', label)
  box.replaceChildren(...actions.map((a) => {
    const b = document.createElement(a.href ? 'a' : 'button')
    if (a.href) Object.assign(b, { href: a.href, target: '_blank', rel: 'noopener noreferrer', className: 'button' })
    b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${a.icon}</svg><span></span>` // only our own shapes
    b.querySelector('span')!.textContent = a.label
    if (a.full) b.setAttribute('aria-label', a.full)
    b.onclick = () => a.act()
    return b
  }))
  box.hidden = !actions.length
}
export function placeAround(b: Box, W: number, H: number): void {
  const list = [...$('around').children] as HTMLElement[], at = around(list.length, b, W, H)
  list.forEach((k, i) => { k.style.translate = `${at[i]!.x - SIZE / 2}px ${at[i]!.y - SIZE / 2}px` })
  if (!$('shape').hidden) { const c = corner(b, at, W, H); $('shape').style.translate = `${c.x - HANDLE / 2}px ${c.y - HANDLE / 2}px` }
}
export const hideAround = (): void => { $('around').hidden = true; $('shape').hidden = true }
