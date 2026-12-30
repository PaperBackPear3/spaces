import type { Hand } from '../ports/hands.ts'
import { Soft, type Shown } from '../hands/soft.ts'

/** Whose hand it is and where on the screen, or `null` when it is not of somebody of this space. */
export interface Seen { readonly x: number; readonly y: number; readonly name: string; readonly color: string }

const part = (x: number, y: number, w: number, h: number, r: number): string => `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${2 * r - w}a${r} ${r} 0 0 1 ${-r} ${-r}v${2 * r - h}a${r} ${r} 0 0 1 ${r} ${-r}z`
/** A small hand that points up and to the left: the tip of the finger is where the person is pointing. */
const FINGERS = part(-2.4, -1, 4.8, 17, 2.4) + part(1.8, 7, 4.6, 9, 2.3) + part(5.8, 8, 4.4, 9, 2.2) + part(9.6, 9.4, 4, 8, 2) + part(-2.4, 10.5, 16, 12, 5.5), THUMB = part(-2.3, -9, 4.6, 11, 2.3)
const shape = (c: string): string => `<g class="${c}"><path d="${FINGERS}"/><path d="${THUMB}" transform="translate(.4 18) rotate(-52)"/></g>`
const HAND = `<svg viewBox="-12 -8 40 40"><g transform="rotate(-21.8)">${shape('out')}${shape('line')}${shape('in')}</g></svg><b></b>`

/**
 * The others' hands, over the map and under every button. They are not drawn on the map, so when they move the map is not drawn again,
 * and they are not there for touches: whatever is under them takes the tap.
 */
export function handsOver(map: HTMLElement, see: (h: Hand) => Seen | null) {
  const layer = document.createElement('div'), calm = matchMedia('(prefers-reduced-motion: reduce)'), soft = new Soft(() => calm.matches), all = new Map<string, HTMLElement>()
  layer.id = 'hands'; layer.setAttribute('aria-hidden', 'true'); map.after(layer)
  let frame = 0, timer: ReturnType<typeof setTimeout> | undefined

  function draw(): void {
    cancelAnimationFrame(frame); clearTimeout(timer); frame = 0
    const t = performance.now(), here = new Set<string>()
    for (const h of soft.at(t)) { const s = see(h); if (s) { here.add(h.id); put(h, s) } }
    for (const [id, e] of all) if (!here.has(id)) { e.remove(); all.delete(id) }
    const rest = soft.next(t)
    if (rest === 0) frame = requestAnimationFrame(draw); else if (rest < Infinity) timer = setTimeout(draw, rest)
  }
  function put(h: Shown, s: Seen): void {
    let e = all.get(h.id)
    if (!e) { e = document.createElement('div'); e.innerHTML = HAND; layer.append(e); all.set(h.id, e) }
    e.style.transform = `translate(${s.x}px,${s.y}px)`; e.style.opacity = String(h.alpha)
    const b = e.lastElementChild as HTMLElement
    if (b.textContent !== s.name) b.textContent = s.name
    if (e.dataset['color'] !== s.color) { e.dataset['color'] = s.color; e.style.setProperty('--hand', s.color) }
  }
  return {
    put(h: Hand): void { soft.put(h, performance.now()); if (!frame) frame = requestAnimationFrame(draw) },
    drop(id: string): void { soft.drop(id); draw() },
    clear(): void { soft.clear(); draw() },
    /** The map has moved: the hands stay on the thing they were pointing at. */
    follow(): void { if (all.size) draw() },
  }
}
