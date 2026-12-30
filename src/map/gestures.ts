/** Whatever takes over the finger: a thing being carried, the pen, a space being moved. */
/** `t` is when the finger moved, not when we got to know: on a slow phone the two are far apart. */
export interface Grip { move(x: number, y: number, t: number): void; drop(x: number, y: number, t: number): void; cancel(): void }
/** Two fingers on something: how much further apart they are, and how much they have turned, since they came down. */
export interface Twist { move(scale: number, angle: number): void; end(): void }
export interface Handlers {
  touch(x: number, y: number, mouse: boolean): Grip | null
  hold(x: number, y: number): Grip | null
  /** A mouse picks things up without waiting. */
  mouseDrag(x: number, y: number): Grip | null
  hover(x: number, y: number): void
  /** The right button of a mouse. */
  menu(x: number, y: number): void
  /** `at`: when the finger was there, which on a busy page is before now. */
  tap(x: number, y: number, at: number): void
  pan(dx: number, dy: number): void
  glide(vx: number, vy: number): void
  /** The fingers that moved the map, or brought it nearer, have gone. `dx` and `dy` are how far they took it. */
  rest(dx: number, dy: number): void
  zoom(f: number, x: number, y: number): void
  /** A second finger has come down: `null` when the two of them are for the map. */
  twist(): Twist | null
}

const HOLD = 430, SLOP = 6

/** Turns pointers into gestures: tap, hold, drag, pan, pinch, wheel. It knows nothing about the map. */
export function gestures(el: HTMLElement, on: Handlers): void {
  const pointers = new Map<number, { x: number; y: number }>()
  let far = { x: 0, y: 0 }, resting = 0, moved = 0, multi = false, grip: Grip | null = null, early = false, timer = 0, start = { x: 0, y: 0 }
  let pinch: { x: number; y: number; d: number } | null = null, speed: { x: number; y: number; t: number } | null = null
  let twist: Twist | null = null, from = { d: 1, a: 0 }
  const pair = () => { const [p, q] = [...pointers.values()] as [{ x: number; y: number }, { x: number; y: number }]; return { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2, d: Math.hypot(p.x - q.x, p.y - q.y) || 1, a: Math.atan2(q.y - p.y, q.x - p.x) } }

  el.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && (e.button === 2 || e.ctrlKey)) return on.menu(e.clientX, e.clientY)
    if (e.button > 0) return
    try { el.setPointerCapture(e.pointerId) } catch { /* the pointer is already gone */ }
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    clearTimeout(timer)
    if (pointers.size === 1) {
      moved = 0; multi = false; speed = null; far = { x: 0, y: 0 }; clearTimeout(resting); start = { x: e.clientX, y: e.clientY }
      grip = on.touch(e.clientX, e.clientY, e.pointerType === 'mouse'); early = !!grip
      if (!grip) timer = window.setTimeout(() => { if (moved <= SLOP + 2 && pointers.size === 1 && !multi) { grip = on.hold(start.x, start.y); early = false; navigator.vibrate?.(12) } }, HOLD)
    } else {
      multi = true; pinch = null
      // the first finger of a pinch had just started a pen stroke: throw it away
      if (grip && early && moved < 12) { grip.cancel(); grip = null }
      if (!grip && !twist && pointers.size === 2 && (twist = on.twist())) from = pair()
    }
  })

  el.addEventListener('pointermove', (e) => {
    const p = pointers.get(e.pointerId)
    if (!p) { if (e.pointerType === 'mouse') on.hover(e.clientX, e.clientY); return }
    const dx = e.clientX - p.x, dy = e.clientY - p.y
    p.x = e.clientX; p.y = e.clientY; moved += Math.hypot(dx, dy)
    if (grip) { if (pointers.size === 1) grip.move(p.x, p.y, e.timeStamp); return }
    if (pointers.size === 1 && !multi) {
      if (moved <= SLOP) return
      clearTimeout(timer)
      if (e.pointerType === 'mouse' && !speed && (grip = on.mouseDrag(start.x, start.y))) { grip.move(p.x, p.y, e.timeStamp); return }
      on.pan(dx, dy); far.x += dx; far.y += dy; speed = { x: dx, y: dy, t: performance.now() }
    } else if (pointers.size > 1) {
      const m = pair()
      if (twist) return twist.move(m.d / from.d, m.a - from.a)
      if (pinch) { on.pan(m.x - pinch.x, m.y - pinch.y); on.zoom(m.d / pinch.d, m.x, m.y) }
      pinch = m
    }
  })

  const end = (e: PointerEvent) => {
    if (!pointers.delete(e.pointerId)) return
    clearTimeout(timer); pinch = null
    if (twist && pointers.size < 2) { twist.end(); twist = null }
    if (pointers.size) return
    // the system can take the finger away at any time (a swipe from the edge, a call): nothing must be lost
    const ok = e.type === 'pointerup', g = grip
    grip = null
    if (g) { if (ok) g.drop(e.clientX, e.clientY, e.timeStamp); else g.cancel() }
    else if (ok && !multi) { if (moved <= SLOP) on.tap(e.clientX, e.clientY, e.timeStamp); else { if (speed && performance.now() - speed.t < 60) on.glide(speed.x, speed.y); on.rest(far.x, far.y) } } else on.rest(0, 0)
  }
  el.addEventListener('pointerup', end)
  el.addEventListener('pointercancel', end)
  el.addEventListener('wheel', (e) => {
    e.preventDefault()
    const d = e.deltaY * (e.deltaMode ? 18 : 1)
    on.zoom(Math.exp(-Math.min(120, Math.max(-120, d)) * (e.ctrlKey ? 0.011 : 0.0026)), e.clientX, e.clientY)
    clearTimeout(resting); resting = window.setTimeout(() => { if (!pointers.size) on.rest(0, 0) }, 170)
  }, { passive: false })
  // the browser must not see a scroll in a finger that lets go while moving: on Linux and Android it would then
  // swallow the next tap, wherever it is, as if it were there to stop the scrolling
  for (const g of ['touchstart', 'touchmove', 'touchend']) el.addEventListener(g, (e) => { if (e.cancelable) e.preventDefault() }, { passive: false })
  for (const g of ['gesturestart', 'gesturechange', 'contextmenu']) addEventListener(g, (e) => e.preventDefault())
}
