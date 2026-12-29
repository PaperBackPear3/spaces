import type { Grip } from '../map/gestures.ts'

const HOLD = 430, SLOP = 8

/**
 * A button in a page that scrolls, which can also be picked up: at once with a mouse, after holding it with a finger.
 * A plain tap stays a click. `lift` takes over the pointer until it is let go.
 */
export function pick(b: HTMLElement, hold: () => void, lift: (x: number, y: number) => Grip): void {
  let from: { x: number; y: number } | null = null, held = false, grip: Grip | null = null, timer = 0
  const end = (e: PointerEvent) => {
    if (!from) return
    clearTimeout(timer); from = null
    const g = grip
    grip = null
    if (g) { if (e.type === 'pointerup') g.drop(e.clientX, e.clientY, e.timeStamp); else g.cancel() }
  }
  b.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && (e.button === 2 || e.ctrlKey)) { hold(); return }
    if (e.button > 0 || from) return
    from = { x: e.clientX, y: e.clientY }; held = false
    if (e.pointerType === 'mouse') b.setPointerCapture(e.pointerId) // a quick one is out of the button at the first move
    timer = window.setTimeout(() => { held = true; navigator.vibrate?.(12); hold() }, HOLD)
  })
  b.addEventListener('pointermove', (e) => {
    if (!from) return
    if (grip) return grip.move(e.clientX, e.clientY, e.timeStamp)
    if (Math.hypot(e.clientX - from.x, e.clientY - from.y) < SLOP) return
    clearTimeout(timer)
    if (!held && e.pointerType !== 'mouse') { from = null; return } // the page is being scrolled
    held = true
    b.setPointerCapture(e.pointerId)
    grip = lift(e.clientX, e.clientY)
  })
  b.addEventListener('pointerup', end)
  b.addEventListener('pointercancel', end)
  // once held, the finger is ours and no longer scrolls
  b.addEventListener('touchmove', (e) => { if (held && e.cancelable) e.preventDefault() }, { passive: false })
  // what has been held or carried has already been answered
  b.addEventListener('click', (e) => { if (held) { held = false; e.stopImmediatePropagation(); e.preventDefault() } }, true)
}
