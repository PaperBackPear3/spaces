import { clamp } from '../core/math.ts'
import { words } from '../core/words.ts'
import { gestures, type Grip } from '../map/gestures.ts'
import { Throw, type Speed } from '../map/throw.ts'
import { $ } from './dom.ts'
import { icons } from './icons.ts'
import { dropOn, FULL, nearest, row, SWOLLEN, type Growth, type Row, type Slot } from './row.ts'

/** A space in the row. `look` changes when what it shows does. */
export interface Circle { readonly id: string; readonly name: string; readonly look: string; readonly here: boolean; readonly chosen: boolean }
/** Where something would go if it were let go now: in the space of a circle, or in that place of the row. */
export type Target = { readonly on: string; readonly at?: undefined } | { readonly at: number; readonly on?: undefined }
export interface PinsHost {
  /** The line the circles stand on, and how wide and tall the screen is. */
  place(): { readonly W: number; readonly H: number; readonly base: number }
  draw(id: string, c: CanvasRenderingContext2D, size: number): void
  tap(id: string, x: number, y: number): void
  /** Shows what can be done with it, or takes that away. */
  press(id: string | null): void
  order(id: string, at: number): void
  unpin(id: string): void
  thrown(id: string, x: number, y: number, v: Speed, picture: HTMLCanvasElement): void
  zoom(f: number, x: number, y: number): void
  /** The last button: all of them on the screen together, or one alone again. */
  together(): void
  /** A circle is being carried over the map, at that point, or is not any more. */
  over(id: string, x: number, y: number): void
  away(): void
  /** It was let go there. */
  beside(id: string, x: number, y: number): void
}
/** What the last button is called among the circles. */
const ALL = '·'
interface Shown { c: Circle; readonly b: HTMLButtonElement; readonly pic: HTMLCanvasElement; readonly name: HTMLElement; drawn: string }

/** How near a mouse has to be for the row to grow, how long that takes, and how long it stays grown afterwards. */
const NEAR = 70, GROW = 180, LINGER = 400, BACK = 380, TOUCH = 44, PLACE = 28, HINT = { w: 236, h: 44 }
const calm = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches

/** The spaces kept at hand, in a row of circles at the bottom. It has its own little pictures, so growing and moving never draws the map again. */
export function pinRow(host: PinsHost) {
  const box = $('pins'), pad = $('pinPad'), hint = $('pinHint'), all: Shown[] = []
  let p = 0, swell = 0, slim = 0, last = -1e9, t0 = 0, from: number | null = null, x: number | null = null, y = 0, finger = matchMedia('(pointer: coarse)').matches
  let sliding = false, pressed: string | null = null, scheduled = false, timer = 0
  let drag: { readonly id: string; x: number; y: number; at: number | null } | null = null, back: { readonly id: string; readonly x: number; readonly y: number; readonly t: number } | null = null
  let carried: { readonly space: boolean; readonly room: boolean; target: Target | null } | null = null
  const every = document.createElement('button'), said1 = document.createElement('span'); every.className = 'pin all'; every.append(said1); every.onclick = () => host.together(); every.onfocus = every.onblur = () => again()
  every.onkeydown = (e) => { if (e.key === 'ArrowLeft') all.at(-1)?.b.focus(); else if (!e.key.startsWith('Arrow')) return; e.stopPropagation() }
  let many = false, line = 0
  let slots = new Map<string, Slot>(), now: Row = row(0, 1, 0, { p: 0, swell: 0, x: null, from: null, finger, slim: 0 }), gap: Slot | null = null

  const again = (): void => { if (!scheduled) { scheduled = true; requestAnimationFrame(step) } }
  const focused = (): Shown | undefined => all.find((s) => s.b.matches(':focus-visible'))
  const growth = (): Growth => ({ p, swell, x, from, finger, slim })
  const alongside = (Y: number, more = FULL + 22): boolean => { const { base, H } = host.place(); return Y > base - more && Y < Math.max(base + 22, base > H - 40 ? H + 40 : 0) }
  const near = (): boolean => !finger && x !== null && !!all.length && y > now.top - NEAR && y < now.base + 26 && x > now.left - NEAR && x < now.right + NEAR

  /** Works out where they all are. A place opens where what is in the hand would go. */
  function lay(): void {
    const { W, base } = host.place(), rest = all.filter((s) => s.c.id !== drag?.id), g = drag?.at ?? null, n1 = rest.length + (g === null ? 0 : 1), r = row(n1 + 1, W, base, growth()), to = carried?.space && carried.room && all.length ? carried.target?.at ?? null : null
    now = r; slots = new Map(rest.map((s, i) => [s.c.id, r[i + (g !== null && i >= g ? 1 : 0)]!])); gap = g === null ? null : r[g]!; slots.set(ALL, r[n1]!); line = n1 ? (r[n1 - 1]!.x + r[n1 - 1]!.r + r[n1]!.x - r[n1]!.r) / 2 : r[n1]!.x
    if (to === null) return
    // for what comes from outside it is a small one: a circle one is aiming at never runs away from the finger
    const l = r[to - 1], n = r[to], x = l && n ? (l.x + n.x) / 2 : l ? r.right : r.left, d = PLACE / 2
    gap = { x, y: (n ?? l)!.y, r: PLACE / 2 - 2, w: PLACE }; slots = new Map([...rest.map((s) => s.c.id), ALL].map((id, i) => [id, { ...r[i]!, x: r[i]!.x + (i < to ? -d : d) }])); line += to < all.length ? d : -d
    now = Object.assign([...r], { left: r.left - d, right: r.right + d, top: r.top, base })
  }
  /** Where they are when the row has grown and nothing is near: this does not change while something moves over it. */
  const grown = (): Row => { const { W, base } = host.place(); return row(all.length + 1, W, base, { ...growth(), p: 1, slim: 0, swell: 0, x: null, from: p ? from : null }) }
  function step(t: number): void {
    scheduled = false
    const dt = Math.min(50, t - t0 || 16), close = near(), hand = !!drag || !!carried, want = close || sliding || hand || !!pressed || !!focused() || every.matches(':focus-visible')
    t0 = t
    if (want) { if (!p) from = x !== null && (close || sliding || !!drag) ? x : null; last = t }
    const go = (a: number, b: number): number => (calm() ? b : a + clamp(b - a, -dt / GROW, dt / GROW)), to = want || (p > 0 && t - last < LINGER) ? 1 : 0, big = sliding || (close && !hand) ? 1 : 0, thin = sliding || (slim && !want && p) ? 1 : 0
    p = go(p, to); swell = go(swell, big); slim = go(slim, thin)
    clearTimeout(timer); if (to && !want) timer = window.setTimeout(again, LINGER - (t - last) + 10)
    if (back && t - back.t > BACK) back = null
    lay(); draw()
    if (p !== to || swell !== big || slim !== thin || back) again()
  }
  /** Whose name is said: one at a time, over it. */
  function said(): string | null {
    if (drag) return drag.id
    if (carried) return carried.target?.on ?? null
    if (pressed) return pressed
    const f = focused()
    if (f) return f.c.id
    if (every.matches(':focus-visible')) return ALL
    if (x === null || (sliding ? !alongside(y, FULL + 44) : finger || p < 0.3 || y < now.top - 16 || y > now.base + 12 || x < now.left - 4 || x > now.right + 4)) return null
    return at(x)
  }
  const at = (X: number): string | null => { const l = all.length ? [...slots] : []; return l.length ? l.reduce((m, k) => (Math.abs(k[1].x - X) < Math.abs(m[1].x - X) ? k : m))[0] : null }
  function draw(): void {
    const { W, H, base } = host.place(), name = said(), names = finger && (!!carried || !!drag) && p > 0.5, low = base > H - 40
    box.hidden = !all.length && !carried?.space
    hint.hidden = !!all.length || !carried?.space
    if (!hint.hidden) { hint.style.translate = `${W / 2 - HINT.w / 2}px ${base - HINT.h}px`; hint.classList.toggle('on', carried!.target !== null) }
    $('pinGap').hidden = !gap
    if (gap) { const g = $('pinGap').style; g.width = g.height = `${2 * gap.r}px`; g.translate = `${gap.x - gap.r}px ${gap.y - gap.r}px` }
    every.hidden = !all.length; $('pinLine').hidden = !all.length
    { const q = slots.get(ALL)!, l = $('pinLine').style, h = q.r * 1.3; every.style.translate = `${q.x - SWOLLEN / 2}px ${q.y - SWOLLEN / 2}px`; every.style.setProperty('--s', String((2 * q.r) / SWOLLEN)); every.style.setProperty('--r', `${q.r}px`); every.classList.toggle('said', name === ALL); l.height = `${h}px`; l.translate = `${line - 1}px ${q.y - h / 2}px`; const half = said1.offsetWidth / 2 + 6; every.style.setProperty('--dx', `${name === ALL ? clamp(q.x, half, Math.max(half, W - half)) - q.x : 0}px`) }
    // at least as big as a finger, and down to the edge of the screen when nothing is under it
    const tall = Math.max(base - now.top, finger ? TOUCH : 0) + 8
    pad.style.translate = `${now.left}px ${base - tall}px`; pad.style.width = `${now.right - now.left}px`; pad.style.height = `${tall + (low ? H - base : 6)}px`
    for (const s of all) {
      const { id } = s.c, slot = slots.get(id), hand = drag?.id === id
      let { x: X, y: Y, r } = slot ?? { x: drag?.x ?? 0, y: drag?.y ?? 0, r: FULL / 2 }
      if (back?.id === id && slot) { const q = 1 - (1 - clamp((performance.now() - back.t) / BACK, 0, 1)) ** 3; X = back.x + (X - back.x) * q; Y = back.y + (Y - back.y) * q }
      s.b.style.translate = `${X - SWOLLEN / 2}px ${Y - SWOLLEN / 2}px`; s.b.style.setProperty('--s', String((2 * r) / SWOLLEN)); s.b.style.setProperty('--r', `${r}px`)
      s.b.classList.toggle('over', carried?.target?.on === id); s.b.classList.toggle('hand', hand); s.b.classList.toggle('said', name === id); s.b.classList.toggle('named', names && !hand)
      // the name stays on the screen
      if (name === id) { const half = s.name.offsetWidth / 2 + 6; s.b.style.setProperty('--dx', `${clamp(X, half, Math.max(half, W - half)) - X}px`) } else s.b.style.removeProperty('--dx')
    }
  }
  function make(c: Circle): Shown {
    const b = document.createElement('button'), pic = document.createElement('canvas'), name = document.createElement('span'), size = Math.round(SWOLLEN * Math.min(devicePixelRatio || 1, 2))
    b.className = 'pin'; pic.width = pic.height = size; b.append(pic, name); box.append(b)
    // the finger and the mouse go through the pad: this is the keyboard, or who reads the page aloud
    b.onclick = () => { const q = slots.get(c.id); if (q) host.tap(c.id, q.x, q.y) }
    b.onfocus = b.onblur = again
    b.onkeydown = (e) => {
      const i = all.findIndex((s) => s.b === b), next = e.key === 'ArrowLeft' ? all[i - 1] : e.key === 'ArrowRight' ? all[i + 1] : undefined
      if (e.key === 'Delete' || e.key === 'Backspace') { (all[i + 1] ?? all[i - 1])?.b.focus(); host.unpin(c.id) } else if (e.key.startsWith('Arrow')) { if (next || e.key !== 'ArrowRight') next?.b.focus(); else every.focus() } else if (e.key !== 'Enter' && e.key !== ' ') return
      e.stopPropagation()
    }
    return { c, b, pic, name, drawn: '' }
  }

  addEventListener('pointermove', (e) => { finger = e.pointerType !== 'mouse'; x = e.clientX; y = e.clientY; if (all.length && (sliding || near() || p > 0)) again() }, true)
  addEventListener('pointerdown', (e) => { if (finger !== (e.pointerType !== 'mouse')) { finger = !finger; again() } }, true)
  document.documentElement.addEventListener('pointerleave', () => { x = null; again() })

  /** Picked up: it moves along the row, and only the circle is in the hand, never the space. */
  function lift(id: string, X: number, Y: number): Grip {
    const hand = new Throw(), first = all.findIndex((s) => s.c.id === id), stop = (): void => { drag = null; again() }
    host.press(null); drag = { id, x: X, y: Y, at: first }
    const slotAt = (X: number, Y: number): number | null => { if (!alongside(Y)) return null; const r = row(all.length + 1, host.place().W, host.place().base, growth()); return Math.min(nearest(r, X), all.length - 1) }
    again()
    return {
      move(X, Y, t) { hand.move(X, Y, t); drag = { id, x: X, y: Y, at: slotAt(X, Y) }; if (drag.at === null) host.over(id, X, Y); else host.away(); again() },
      drop(X, Y, t) {
        const { W, H } = host.place(), v = hand.away(X, Y, t, W, H), to = slotAt(X, Y), s = all.find((s) => s.c.id === id)
        stop(); host.away()
        // along the row one goes fast without wanting to throw anything away
        if (v && s && !(to !== null && Math.abs(v.vx) > Math.abs(v.vy))) return host.thrown(id, X, Y, v, s.pic)
        if (to === null) return host.beside(id, X, Y)
        if (!calm()) back = { id, x: X, y: Y, t: performance.now() }
        if (to !== null && to !== first) host.order(id, to)
      },
      cancel() { stop(); host.away() },
    }
  }
  const go = (id: string, X: number, Y: number): void => { if (id === ALL) host.together(); else host.tap(id, X, Y) }
  function hold(X: number, Y: number): Grip | null {
    const id = at(X)
    if (!id || id === ALL) return null
    let g: Grip | null = null
    host.press(id)
    return { move(x, y, t) { if (!g) { if (Math.hypot(x - X, y - Y) < 8) return; g = lift(id, X, Y) } g.move(x, y, t) }, drop(x, y, t) { g?.drop(x, y, t) }, cancel() { if (g) g.cancel(); else host.press(null) } }
  }
  // the system has taken the finger away: nothing was asked for
  pad.addEventListener('pointercancel', () => { sliding = false; again() }, true)
  gestures(pad, {
    touch: () => null, hold, hover() {}, glide() {}, twist: () => null, zoom: host.zoom,
    mouseDrag(X, Y) { const id = at(X); return id && id !== ALL ? lift(id, X, Y) : null },
    menu(X) { const id = at(X); if (id && id !== ALL) host.press(id) },
    tap(X, Y) { const id = at(X); if (id) go(id, X, Y) },
    // without waiting, along the row: it grows under the finger, and one goes where the finger is lifted
    pan() { sliding = true; again() },
    rest() { if (!sliding) return; sliding = false; again(); const id = x !== null && alongside(y, FULL + 44) ? at(x) : null; if (id && x !== null) go(id, x, y) },
  })

  return {
    /** The spaces to show, in order. */
    show(list: readonly Circle[], together: boolean): void {
      if (many !== together || !every.querySelector('svg')) { many = together; every.querySelector('svg')?.remove(); every.insertAdjacentHTML('afterbegin', `<svg viewBox="0 0 24 24" aria-hidden="true">${many ? icons.one : icons.many}</svg>`) }
      { const t = many ? words.alone : words.together; said1.textContent = t; every.setAttribute('aria-label', t); every.setAttribute('aria-pressed', String(many)); every.classList.toggle('on', many) }
      const old = new Map(all.map((s) => [s.c.id, s])), focus = focused()?.c.id
      for (const [id, s] of old) if (!list.some((c) => c.id === id)) s.b.remove()
      all.splice(0, all.length, ...list.map((c) => { const s = old.get(c.id) ?? make(c); s.c = c; return s }))
      all.forEach((s, i) => {
        const { b, c, pic } = s, D = pic.width / SWOLLEN
        // the order in the page is the one of the row: for the keyboard
        if (box.children[i] !== b) box.insertBefore(b, box.children[i] ?? null)
        s.name.textContent = c.name; b.setAttribute('aria-label', words.openNamed(c.name)); b.classList.toggle('here', c.here); b.classList.toggle('chosen', c.chosen); b.setAttribute('aria-current', String(c.here))
        if (s.drawn !== c.look) { s.drawn = c.look; const k = pic.getContext('2d')!; k.setTransform(D, 0, 0, D, 0, 0); host.draw(c.id, k, SWOLLEN) }
      })
      if (box.lastElementChild !== every) { const on = document.activeElement === every; box.append(every); if (on) every.focus() }
      if (focus && !focused()) all.find((s) => s.c.id === focus)?.b.focus()
      if (pressed && !all.some((s) => s.c.id === pressed)) pressed = null
      lay(); draw(); again()
    },
    /** Something is in the hand, at that point: a place opens for it, or its circle gets bigger. `room`: whether there is place for one more. `null` when there is nothing any more. */
    carry(what: { readonly space: boolean; readonly room: boolean } | null, X = 0, Y = 0): Target | null {
      if (!what) { if (carried) { carried = null; again() } return null }
      const was = carried
      carried = { ...what, target: null }
      if (!was) { lay(); again() }
      const target = ((): Target | null => {
        if (!all.length) { const { W, base } = host.place(); return what.space && Math.abs(X - W / 2) < HINT.w / 2 && Y > base - HINT.h && Y < base + 4 ? { at: 0 } : null } // only what one sees: around it there may be a space to go in
        const l = grown()
        if (!alongside(Y) || X < l.left - 34 || X > l.right + 34) return null
        const d = dropOn(l, X)
        // over the last button, or after it: at the end
        if ('on' in d && d.on >= all.length) return what.space ? { at: all.length } : null
        return 'at' in d && what.space ? { at: Math.min(d.at, all.length) } : { on: all[Math.min('on' in d ? d.on : nearest(l, X), all.length - 1)]!.c.id }
      })()
      if (JSON.stringify(target) !== JSON.stringify(was?.target ?? null)) again()
      carried.target = target
      return target
    },
    /** While what can be done with it is showing, it stays as big as it gets. */
    press(id: string | null): void { if (id !== pressed) { pressed = id; again() } },
    /** Where it is on the screen now. */
    circle: (id: string): Slot | undefined => slots.get(id),
    /** Where it will be when the row has grown: what appears around it does not have to follow it. */
    grown: (id: string): Slot | undefined => grown()[all.findIndex((s) => s.c.id === id)],
    again,
    get moving(): boolean { return scheduled || !!back },
    get names(): string | null { return said() },
    /** The last button. */
    get all(): Slot | undefined { return all.length ? slots.get(ALL) : undefined },
  }
}
