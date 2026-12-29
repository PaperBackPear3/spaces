import { words } from '../core/words.ts'
import { gestures, type Grip } from '../map/gestures.ts'
import { $ } from './dom.ts'
import { TITLE } from './frames.ts'
import { icons } from './icons.ts'

/** What is written over a pane, and where it is on the screen. */
export interface Title {
  readonly name: string
  /** The space one is in, when it is further inside. */
  readonly deeper: string
  /** There is a step back that does not leave the pane. */
  readonly out: boolean
  readonly on: boolean
  readonly chosen: boolean
  readonly x: number; readonly y: number; readonly w: number
  /** From 0 to 1: while the panes come and go. */
  readonly shown: number
}
export interface PanesHost<V> {
  tap(v: V): void
  twice(v: V): void
  out(v: V): void
  /** Shows what can be done with it. */
  hold(v: V): void
  /** It is in the hand, `dx` and `dy` from its corner. */
  lift(v: V, x: number, y: number, dx: number, dy: number): Grip
}
interface Shown { readonly box: HTMLElement; readonly pill: HTMLElement; readonly out: HTMLButtonElement; readonly name: HTMLButtonElement; key: string }

/** The titles of the panes: the only thing of them that is not the map. */
export function paneTitles<V extends object>(host: PanesHost<V>) {
  const all = new Map<V, Shown>(), spare: Shown[] = []
  let of = new Map<HTMLElement, V>()
  function make(): Shown {
    const box = document.createElement('div'), pill = document.createElement('div'), out = document.createElement('button'), name = document.createElement('button')
    box.className = 'pane'; out.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${icons.back}</svg>`; name.append(document.createElement('b'), document.createElement('i'))
    pill.append(out, name); box.append(pill)
    const mine = (): V | undefined => of.get(box), onOut = (x: number): boolean => !out.hidden && x < out.getBoundingClientRect().right
    // the finger and the mouse go through the pill: these are for the keyboard, or for who reads the page aloud
    out.onclick = (e) => { const v = mine(); if (v && !e.detail) host.out(v) }
    name.onclick = (e) => { const v = mine(); if (v && !e.detail) host.tap(v) }
    let last = -1e9
    const lift = (x: number, y: number): Grip | null => { const v = mine(), r = box.getBoundingClientRect(); return v ? host.lift(v, x, y, x - r.x, y - r.y) : null }
    gestures(pill, {
      touch: () => null, hover() {}, pan() {}, glide() {}, rest() {}, zoom() {}, twist: () => null,
      tap(x) {
        const v = mine(), t = performance.now(), twice = t - last < 380
        if (!v) return
        if (onOut(x)) { last = -1e9; return host.out(v) }
        last = twice ? -1e9 : t; if (twice) host.twice(v); else host.tap(v)
      },
      hold(x, y) {
        const v = mine()
        if (!v) return null
        let g: Grip | null = null
        host.hold(v)
        return { move(X, Y, t) { if (!g) { if (Math.hypot(X - x, Y - y) < 8) return; g = lift(x, y) } g?.move(X, Y, t) }, drop(X, Y, t) { g?.drop(X, Y, t) }, cancel() { g?.cancel() } }
      },
      mouseDrag: lift,
      menu() { const v = mine(); if (v) host.hold(v) },
    })
    return { box, pill, out, name, key: '' }
  }
  return {
    show(list: readonly (readonly [V, Title])[]): void {
      for (const [v, s] of all) if (!list.some(([k]) => k === v)) { all.delete(v); s.box.remove(); s.key = ''; spare.push(s) }
      of = new Map()
      for (const [v, t] of list) {
        let s = all.get(v)
        if (!s) { all.set(v, (s = spare.pop() ?? make())); $('panes').append(s.box) }
        of.set(s.box, v)
        const key = JSON.stringify([t.name, t.deeper, t.out])
        if (s.key !== key) {
          s.key = key; s.name.children[0]!.textContent = t.name; s.name.children[1]!.textContent = t.deeper && `› ${t.deeper}`
          s.out.hidden = !t.out; s.out.setAttribute('aria-label', words.leaveSpace(t.deeper || t.name))
        }
        s.pill.classList.toggle('on', t.on); s.pill.classList.toggle('chosen', t.chosen); s.name.setAttribute('aria-current', String(t.on))
        s.box.style.translate = `${t.x}px ${t.y}px`; s.box.style.width = `${Math.max(0, t.w)}px`; s.box.style.opacity = String(t.shown); s.box.style.pointerEvents = t.shown < 0.5 ? 'none' : ''
        s.box.hidden = t.w < 60 || !t.shown
      }
    },
    /** Where it is on the screen. */
    box(v: V): DOMRect | undefined { return all.get(v)?.pill.getBoundingClientRect() },
  }
}
export { TITLE }
