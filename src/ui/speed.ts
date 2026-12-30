import { words } from '../core/words.ts'

/** A frame that comes this much later than the screen could show it is one that was missed. */
const LATE = 1.5
const at = (l: readonly number[], q: number): number => [...l].sort((a, b) => a - b)[Math.min(l.length - 1, Math.floor(l.length * q))] ?? 0

/**
 * How fast the map moves on this device, for who asks with `?speed` in the address. It is written here and goes nowhere.
 * `whole` is what the browser does after our code too, up to when it is ready for something else: letters are made there.
 */
export function speed(plain: (on: boolean) => void) {
  const pill = document.createElement('button'), gaps: number[] = [], ours: number[] = [], whole: number[] = [], after = new MessageChannel()
  let last = 0, began = 0, drawn = 0, ticking = false, old = false, timer = 0
  pill.id = 'speed'; document.body.append(pill)
  // a finger that stops for a moment asks for nothing: only the wait after something was drawn says how long that took
  const tick = (t: number): void => { if (drawn === last) gaps.push(t - last); last = t; ticking = t - drawn < 200; if (ticking) requestAnimationFrame(tick) }
  const show = (): void => {
    const pace = at(gaps, 0.1), fps = Math.round(1000 / pace), late = Math.round((100 * gaps.filter((g) => g > pace * LATE).length) / gaps.length), n = (v: number): string => v.toFixed(1)
    pill.textContent = [old ? words.speedPlain : words.speedStills, gaps.length < 20 ? words.speedHow : words.speed(fps, late, Math.round(at(gaps, 1)), n(at(ours, 0.5)), n(at(whole, 0.5)), n(at(whole, 0.95)))].join('\n')
  }
  const clear = (): void => { gaps.length = ours.length = whole.length = 0; show() }
  // it changes how the map is drawn while it moves, so the two ways can be told apart by hand as well
  pill.onclick = () => { old = !old; plain(old); clear() }
  after.port1.onmessage = () => { whole.push(performance.now() - began) }
  clear()
  /** After each frame: which one, when our code began, and whether the view is moving. */
  return (t: number, from: number, moving: boolean): void => {
    if (!moving) return
    began = from; drawn = t; ours.push(performance.now() - from); after.port2.postMessage(0)
    if (!ticking) { ticking = true; last = t; requestAnimationFrame(tick) }
    // written when it stops: writing costs time as well
    clearTimeout(timer); timer = window.setTimeout(show, 300)
  }
}
