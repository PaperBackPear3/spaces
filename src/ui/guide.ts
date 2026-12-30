import './guide.css'
import { words } from '../core/words.ts'
import type { Example } from '../ports/language.ts'
import type { Theme } from '../ports/theme.ts'
import { $, button, crayon, hush } from './dom.ts'
import { icons } from './icons.ts'

export interface GuideHost {
  /** The look everybody starts with: the spaces in the pictures are drawn with it, as the real ones are. */
  readonly theme: Theme
  /** What is written in the pictures: the names of the example map. */
  readonly example: Example
  /** The ready looks: each draws its own small picture, in a square of that many pixels. */
  readonly looks: readonly ((c: CanvasRenderingContext2D, size: number) => void)[]
  /** The name of the storage that can be connected here, where there is one: then finding the map elsewhere and sharing are shown too. */
  readonly storage: string | null
  /** Already in the example map: there is no going to it. */
  readonly demo: boolean
}

/** A picture is 36 wide and 23 high, in `em`: one is a thirty-sixth of its width (guide.css), so it is the same at any size. */
const W = 36, H = 23
/** Pixels of canvas for each `em`: enough for the largest a picture gets. */
const UNIT = 13, D = Math.min(2, devicePixelRatio || 1)
/** How long something takes to come or to go, in parts of a round. */
const IN = 0.035
/** Where the buttons always are: the row at the bottom, and the corner with who I am, the pencil and sharing. */
const LOW = 20.25, ME = [33.25, 2.75] as const, PEN = [29.15, 2.75] as const, SHARE = [25.05, 2.75] as const
/** The crayons, by their place in the box. */
const ORANGE = 1, YELLOW = 2, GREEN = 3, MINT = 4, BLUE = 5, PINK = 8
/** The pencil of the corner: its drawing says what it will change. */
const PENCIL = { map: icons.editMap, space: icons.editSpace }
/** What is on Undo: its arrow, in the ring that empties. */
const UNDO = '<circle cx="32" cy="32" r="27"/><path d="M28 22l-7 7 7 7M21 29h15a7 7 0 0 1 0 14h-8"/>'
/** A note takes half of a crayon, as on the map. */
const pale = (c: string): string => '#' + [1, 3, 5].map((i) => Math.round((parseInt(c.slice(i, i + 2), 16) + 255) / 2).toString(16).padStart(2, '0')).join('')

/** What something is like at one moment of a round, from 0 to 1. */
type Moment = readonly [at: number, like: Keyframe]

/** One picture: things are put on it where they are in the app, and each is told what it is like at each moment of a round that lasts `ms`. */
function picture(theme: Theme, ms: number) {
  const box = document.createElement('div'), stage = document.createElement('div'), rounds: Animation[] = []
  box.className = 'scene'; box.ariaHidden = 'true'; stage.className = 'stage'; box.append(stage)
  const tint = (i: number): string => theme.palette.crayons[i] ?? '#cccccc', hot = theme.css['--hot'] ?? '#ffc4b8'
  /** With `text`, what is written on it: in an element of its own, which can have its own size. */
  const el = (cls: string, text?: string): HTMLElement => {
    const e = document.createElement('div')
    e.className = cls
    if (text !== undefined) { const s = document.createElement('span'); s.textContent = text; e.append(s) }
    return e
  }
  const put = <T extends HTMLElement>(e: T, x: number, y: number, into: HTMLElement = stage): T => { e.style.left = `${x}em`; e.style.top = `${y}em`; into.append(e); return e }
  const drawn = (w: number, h: number, draw: (c: CanvasRenderingContext2D) => void): HTMLCanvasElement => {
    const k = document.createElement('canvas')
    k.width = Math.round(w * UNIT * D); k.height = Math.round(h * UNIT * D); k.style.width = `${w}em`; k.style.height = `${h}em`
    // a picture that cannot be drawn leaves its place empty: the rest is still there
    try { const c = k.getContext('2d'); if (c) { c.scale(D, D); draw(c) } } catch { /* see above */ }
    return k
  }
  /** At half its size, as in the small pictures of the looks: the grain of a big space would be too coarse here. */
  const crayoned = (w: number, h: number, seed: number, color: string, r: number, open: number): HTMLCanvasElement =>
    drawn(w, h, (c) => { c.translate((w * UNIT) / 2, (h * UNIT) / 2); c.scale(0.5, 0.5); theme.space(c, seed, color, { x: 0, y: 0, r: r * UNIT * 2, open }) })

  /** A whole screen of its own, over what was put before: the map, a page. */
  const layer = (cls = ''): HTMLElement => { const e = el(`layer ${cls}`); stage.append(e); return e }
  /** The inside of a space of that colour: its paper, which takes the whole screen, and over it what is in the space. */
  const room = (color: string): readonly [paper: HTMLElement, inside: HTMLElement] => { const paper = layer('room'), inside = el('layer'); paper.append(crayoned(W, H, 1, color, W, 1), inside); return [paper, inside] }
  const space = (name: string, color: string, x: number, y: number, r: number, into: HTMLElement, seed: number): HTMLElement => {
    const e = el('place', name)
    e.style.setProperty('--halo', theme.halo(color)); e.prepend(crayoned(r * 2.3, r * 2.3, seed, color, r, 0))
    return put(e, x, y, into)
  }
  const sheet = (text: string, color: string, x: number, y: number, w: number, into: HTMLElement = stage): HTMLElement => { const e = el('sheet', text); e.style.width = `${w}em`; e.style.background = color; return put(e, x, y, into) }
  /** A round button. Only our own drawings go on it, never text from people. */
  const key = (icon: string, x: number, y: number, cls = '', into: HTMLElement = stage, view = '0 0 24 24'): HTMLElement => { const e = el(`key ${cls}`); e.innerHTML = `<svg viewBox="${view}">${icon}</svg>`; return put(e, x, y, into) }
  const crayonOf = (i: number, x: number, y: number, into: HTMLElement): HTMLElement => { const e = el('crayon'); e.innerHTML = `<svg viewBox="-50 -50 100 100">${crayon(tint(i))}</svg>`; return put(e, x, y, into) }
  const board = (x: number, y: number, w: number, h: number, into: HTMLElement): HTMLElement => { const e = el('board'); e.style.width = `${w}em`; e.style.height = `${h}em`; return put(e, x, y, into) }
  /** Words on buttons, side by side: from that corner, or around that point with `mid`. */
  const row = (x: number, y: number, into: HTMLElement, things: readonly HTMLElement[], cls = ''): HTMLElement => { const e = el(`row ${cls}`); e.append(...things); return put(e, x, y, into) }
  /** Where I am: the way out and the name. */
  const title = (name: string, cls = ''): HTMLElement => { const e = el(`chip ${cls}`, name); e.insertAdjacentHTML('afterbegin', `<svg viewBox="0 0 24 24">${icons.back}</svg>`); return put(e, 1, 1) }
  /** Paste, add and the dump. */
  const dock = (into: HTMLElement = stage): void => { key(icons.paste, 13.8, LOW, '', into); key(icons.add, 18, LOW, 'hot', into); key(icons.dump, 22.2, LOW, '', into) }

  /** Between one moment and the next it glides; the same thing twice keeps it still. */
  const act = (e: Element, ...moments: readonly Moment[]): void => { if (e.animate) rounds.push(e.animate(moments.map(([offset, like]) => ({ offset, ...like })), { duration: ms, iterations: Infinity })) }
  /** There from one moment to another and not before or after. With `pop` it comes out as the round buttons do. */
  const there = (e: Element, from: number, to: number, pop = true): void => {
    const off = { opacity: 0, scale: pop ? 0.4 : 1 }, on = { opacity: 1, scale: 1 }
    act(e, [0, off], [from, { ...off, easing: pop ? 'cubic-bezier(.3, 1.35, .5, 1)' : 'ease-out' }], [from + IN, on], [to, on], [Math.min(to + IN, 1), off], ...(to + IN < 1 ? [[1, off] as const] : []))
  }
  /** Of that colour from one moment to another. */
  const lit = (e: Element, from: number, to: number, color = hot): void => { const off = { backgroundColor: '#ffffff' }, on = { backgroundColor: color }; act(e, [0, off], [from - 0.005, off], [from, on], [to, on], [to + IN, off], [1, off]) }
  /**
   * Into the space at that point: the map grows around it until the space is all there is, and what is inside shows.
   * Then out again, from `back` to `out`.
   */
  const into = (map: HTMLElement, [paper, inside]: readonly [HTMLElement, HTMLElement], x: number, y: number, from: number, to: number, back = 0.95, out = 1): void => {
    const far = { transform: 'translate(0, 0) scale(1)', opacity: 1 }, near = { transform: `translate(${W / 2 - x}em, ${H / 2 - y}em) scale(4.2)`, opacity: 0 }
    const begun = from + (to - from) * 0.3, ended = back + (out - back) * 0.7
    map.style.transformOrigin = `${x}em ${y}em`
    act(map, [0, far], [from, { ...far, easing: 'ease-in' }], [to, near], [back, { ...near, easing: 'ease-out' }], [out, far], ...(out < 1 ? [[1, far] as const] : []))
    // the paper is there or not; what lies on it comes from small, as it does for who goes in
    act(paper, [0, { opacity: 0 }], [begun, { opacity: 0 }], [to, { opacity: 1 }], [back, { opacity: 1 }], [ended, { opacity: 0 }], [1, { opacity: 0 }])
    act(inside, [0, { scale: 0.55 }], [begun, { scale: 0.55, easing: 'ease-out' }], [to, { scale: 1 }], [back, { scale: 1, easing: 'ease-in' }], [ended, { scale: 0.55 }], [1, { scale: 0.55 }])
  }
  /** The finger: where it is at each moment, and from when to when it presses. It is seen from a little before its first place to a little after the last. */
  const finger = (path: readonly (readonly [at: number, x: number, y: number])[], presses: readonly (readonly [from: number, to: number])[]): void => {
    const f = el('finger'), ring = document.createElement('i'), tip = document.createElement('i'), first = path[0]!, last = path.at(-1)!
    const at = ([, x, y]: readonly [number, number, number]): Keyframe => ({ transform: `translate(${x}em, ${y}em)`, easing: 'ease-in-out' })
    const up = { scale: 1 }, down = { scale: 0.72 }, quiet = { opacity: 0, scale: 0.8 }
    f.append(ring, tip); stage.append(f)
    act(f, [0, at(first)], ...path.map((p): Moment => [p[0], at(p)]), [1, at(last)])
    act(f, [0, { opacity: 0 }], [Math.max(0, first[0] - IN), { opacity: 0 }], [first[0], { opacity: 1 }], [last[0], { opacity: 1 }], [Math.min(1, last[0] + IN), { opacity: 0 }], [1, { opacity: 0 }])
    act(tip, [0, up], ...presses.flatMap(([from, to]): Moment[] => [[from - 0.02, up], [from, down], [to, down], [to + 0.02, up]]), [1, up])
    // a ring that widens for as long as it is held: a tap is a quick one
    act(ring, [0, quiet], ...presses.flatMap(([from, to]): Moment[] => [[from, quiet], [from + 0.004, { opacity: 0.9, scale: 0.8 }], [Math.max(to, from + 0.08), { opacity: 0, scale: 2.2 }]]), [1, quiet])
  }
  /** Round after round; or, for who asked for less motion, still at the moment that says the most. */
  const play = (still: number | null): void => { if (still !== null) for (const r of rounds) { r.pause(); r.currentTime = still * ms } }
  return { box, stage, tint, hot, el, put, drawn, layer, room, space, sheet, key, crayonOf, board, row, title, dock, act, there, lit, into, finger, play }
}
type Picture = ReturnType<typeof picture>
type Draw = (p: Picture, h: GuideHost) => void

/* ---------- the pictures: one for each screen, with what a tap does there ---------- */

/** Holding an empty spot: a space is born there, and one is in it. */
const born: Draw = ({ tint, layer, room, space, key, dock, title, there, into, finger }, { example: e }) => {
  const map = layer()
  space(e.holiday.name, tint(YELLOW), 8.4, 8.4, 6, map, 2.7); space(e.recipes.name, tint(GREEN), 28.2, 9.2, 5.2, map, 6.1)
  const fresh = space(words.unnamed, tint(PINK), 18.2, 12.8, 4.4, map, 4.4)
  key(PENCIL.map, ...PEN); key(icons.person, ...ME); dock()
  there(fresh, 0.41, 0.95); into(map, room(tint(PINK)), 18.2, 12.8, 0.52, 0.66); there(title(words.unnamed, 'fresh'), 0.62, 0.93)
  finger([[0.05, 27.5, 17], [0.17, 18.2, 13.2], [0.5, 18.2, 13.2]], [[0.19, 0.43]])
}

/** A tap on a space goes in, the arrow next to its name goes out. */
const inAndOut: Draw = ({ tint, layer, room, space, key, dock, title, there, into, finger }, { example: e }) => {
  const map = layer()
  space(e.holiday.name, tint(YELLOW), 12.2, 11.4, 6.6, map, 2.7); space(e.recipes.name, tint(GREEN), 27.8, 7.6, 5, map, 6.1); space(e.christmas.name, tint(BLUE), 28.8, 18.2, 4.6, map, 7.8)
  const inside = room(tint(YELLOW))
  space(e.holiday.sleep, tint(ORANGE), 9.4, 11.2, 4.8, inside[1], 9.5); space(e.holiday.route, tint(MINT), 26.6, 11.6, 4.8, inside[1], 11.2)
  key(PENCIL.map, ...PEN); key(icons.person, ...ME); dock()
  there(title(e.holiday.name), 0.34, 0.66); into(map, inside, 12.2, 11.4, 0.22, 0.38, 0.64, 0.8)
  finger([[0.04, 21, 18], [0.14, 12.2, 12.6], [0.44, 12.2, 12.6], [0.55, 2.65, 2.85], [0.7, 2.65, 2.85]], [[0.16, 0.21], [0.58, 0.63]])
}

/** The + and what comes out of it: one of them puts a note down. */
const adding: Draw = ({ tint, room, sheet, key, dock, title, there, finger }, { example: e }) => {
  const [, inside] = room(tint(YELLOW))
  sheet(e.holiday.beach, pale(tint(BLUE)), 6.8, 9.4, 8.8, inside)
  const note = sheet(e.holiday.vote, '#ffffff', 27, 9.2, 9.4, inside)
  title(e.holiday.name); key(PENCIL.space, ...PEN); key(icons.person, ...ME); dock()
  // in rows of three, the last ones the nearest to the thumb, as in the app
  const menu = [icons.play, icons.today, icons.photo, icons.draw, icons.space, icons.edit].map((icon, i) => key(icon, 13.6 + (i % 3) * 4.4, i < 3 ? 10.8 : 15.2, 'big'))
  menu.forEach((k, i) => there(k, 0.235 + (5 - i) * 0.006, 0.5))
  there(note, 0.5, 0.94)
  finger([[0.05, 26.5, 15.5], [0.15, 18, LOW], [0.3, 18, LOW], [0.41, 22.4, 15.2], [0.6, 22.4, 15.2]], [[0.17, 0.22], [0.44, 0.49]])
}

/** Held and dragged, a thing moves. Thrown off the screen it is deleted, and Undo brings it back. */
const moving: Draw = ({ tint, room, space, sheet, key, dock, title, there, act, finger }, { example: e }) => {
  const [, inside] = room(tint(YELLOW)), at = (x: number, y: number, k = 1, opacity = 1): Keyframe => ({ transform: `translate(${x}em, ${y}em) scale(${k})`, opacity })
  space(e.holiday.route, tint(MINT), 27.6, 8.8, 4.8, inside, 11.2)
  const note = sheet(e.holiday.beach, pale(tint(BLUE)), 9.6, 9.2, 8.8, inside)
  title(e.holiday.name); key(PENCIL.space, ...PEN); key(icons.person, ...ME); dock()
  there(key(UNDO, 3, LOW, 'undo', undefined, '0 0 64 64'), 0.31, 0.94)
  act(note,
    [0, at(0, 0)], [0.14, at(0, 0)], [0.17, { ...at(0, 0, 1.07), easing: 'ease-in-out' }], [0.28, at(8.6, 5.2, 1.07)], [0.31, at(8.6, 5.2)],
    [0.39, at(8.6, 5.2)], [0.42, { ...at(8.6, 5.2, 1.07), easing: 'ease-in' }], [0.49, at(31, 3.2, 1.07)], [0.5, at(34, 3, 1.07, 0)],
    [0.69, { ...at(8.6, 5.2, 0.4, 0), easing: 'cubic-bezier(.3, 1.35, .5, 1)' }], [0.725, at(8.6, 5.2)],
    [0.94, at(8.6, 5.2)], [0.965, at(8.6, 5.2, 1, 0)], [0.966, at(0, 0, 1, 0)], [1, at(0, 0)])
  finger([[0.03, 22, 18], [0.11, 9.6, 9.8], [0.17, 9.6, 9.8], [0.28, 18.2, 15], [0.42, 18.2, 15], [0.47, 30, 12.6], [0.5, 30, 12.6], [0.6, 3, LOW], [0.72, 3, LOW]], [[0.13, 0.3], [0.37, 0.47], [0.63, 0.68]])
}

/** The dump: one tap and there is an empty page, where what is pasted stays until it is wanted. */
const dumping: Draw = ({ tint, layer, space, sheet, key, dock, el, put, there, finger }, { example: e }) => {
  const map = layer()
  space(e.holiday.name, tint(YELLOW), 9, 9.6, 6, map, 2.7); space(e.recipes.name, tint(GREEN), 27.6, 8.8, 5.2, map, 6.1)
  key(PENCIL.map, ...PEN); key(icons.person, ...ME); dock()
  const page = layer('dumped')
  put(el('say hint', words.dumpHint), 2, 5.2, page); key(icons.close, ...ME, '', page); key(icons.paste, 15.7, 19.9, 'big', page); key(icons.photo, 20.3, 19.9, 'big', page)
  there(page, 0.225, 0.94, false); there(sheet(e.dump.dentist, '#ffffff', 7.2, 13, 9, page), 0.5, 0.94)
  finger([[0.04, 28, 15.5], [0.14, 22.2, LOW], [0.3, 22.2, LOW], [0.4, 15.7, 19.9], [0.6, 15.7, 19.9]], [[0.16, 0.21], [0.44, 0.49]])
}

/** The pencil: colours and looks of the place one is in, on a panel that Done puts away. */
const looking: Draw = ({ tint, layer, room, space, sheet, key, dock, title, crayonOf, board, row, el, put, drawn, there, lit, act, finger }, { example: e, looks }) => {
  room(tint(YELLOW))
  const [other] = room(tint(BLUE)), things = layer(), docked = layer(), x = (i: number): number => 18 + (i - 3.5) * 3.3
  space(e.holiday.sleep, tint(ORANGE), 8.8, 10.4, 4.6, things, 9.5); sheet(e.holiday.beach, pale(tint(BLUE)), 25.4, 10.8, 8.8, things)
  title(e.holiday.name); const pencil = key(PENCIL.space, ...PEN); key(icons.person, ...ME); dock(docked)
  const panel = layer(); board(18, 17.2, 31, 10, panel)
  const was = put(el('mark'), x(YELLOW), 14.5, panel), now = put(el('mark'), x(BLUE), 14.5, panel)
  for (let i = 0; i < 8; i++) crayonOf(i, x(i), 14.5, panel)
  looks.slice(0, 4).forEach((draw, i) => { const k = drawn(3.8, 3.8, (c) => draw(c, 3.8 * UNIT)); k.className = i ? 'look' : 'look on'; put(k, 5.6 + i * 4.6, 19.1, panel) })
  row(29.2, 19.1, panel, [el('pill hot', words.done)], 'mid')
  there(panel, 0.2, 0.715, false); lit(pencil, 0.2, 0.715)
  act(docked, [0, { opacity: 1 }], [0.2, { opacity: 1 }], [0.2 + IN, { opacity: 0 }], [0.715, { opacity: 0 }], [0.715 + IN, { opacity: 1 }], [1, { opacity: 1 }])
  act(other, [0, { opacity: 0 }], [0.44, { opacity: 0 }], [0.5, { opacity: 1 }], [0.94, { opacity: 1 }], [0.975, { opacity: 0 }], [1, { opacity: 0 }])
  act(was, [0, { opacity: 1 }], [0.44, { opacity: 1 }], [0.445, { opacity: 0 }], [0.95, { opacity: 0 }], [0.975, { opacity: 1 }], [1, { opacity: 1 }])
  act(now, [0, { opacity: 0 }], [0.44, { opacity: 0 }], [0.445, { opacity: 1 }], [0.95, { opacity: 1 }], [0.975, { opacity: 0 }], [1, { opacity: 0 }])
  finger([[0.04, 22, 11], [0.12, 29.15, 2.9], [0.24, 29.15, 2.9], [0.35, x(BLUE), 14.7], [0.52, x(BLUE), 14.7], [0.62, 29.2, 19.3], [0.75, 29.2, 19.3]], [[0.14, 0.19], [0.39, 0.44], [0.66, 0.71]])
}

/** The profile: a page with one's name and one's colour, which the corner then wears. */
const yours: Draw = ({ tint, layer, space, key, dock, crayonOf, row, el, put, there, lit, finger }, { example: e }) => {
  const map = layer()
  space(e.holiday.name, tint(YELLOW), 9, 9.6, 6, map, 2.7); space(e.recipes.name, tint(GREEN), 27.6, 8.8, 5.2, map, 6.1)
  key(PENCIL.map, ...PEN); const me = key(icons.person, ...ME); dock()
  const page = layer('paper'), x = (i: number): number => 3.6 + i * 3.2
  put(el('say', words.you), 2, 1.7, page); key(icons.close, ...ME, '', page); put(el('ask', words.yourNameHint), 2, 5.4, page)
  const mine = put(el('mark'), x(PINK), 12.4, page)
  for (let i = 0; i < 10; i++) crayonOf(i, x(i), 12.4, page)
  row(2, 15.8, page, [el('pill', words.downloadCopy), el('pill', words.restoreCopy)])
  there(page, 0.2, 0.675, false); there(mine, 0.45, 0.9, false); lit(me, 0.68, 0.94, tint(PINK))
  finger([[0.04, 24, 12], [0.12, 33.25, 2.9], [0.24, 33.25, 2.9], [0.36, x(PINK), 12.6], [0.5, x(PINK), 12.6], [0.6, 33.25, 2.9], [0.72, 33.25, 2.9]], [[0.14, 0.19], [0.4, 0.45], [0.62, 0.67]])
}

/** Sharing: an address, Invite, Done. Then somebody else is in the space too. */
const together: Draw = ({ tint, layer, room, space, sheet, key, dock, title, board, row, el, put, there, lit, finger }, { example: e }) => {
  const [, inside] = room(tint(YELLOW))
  space(e.holiday.route, tint(MINT), 8.4, 14.6, 4.4, inside, 11.2); sheet(e.holiday.vote, '#ffffff', 29, 17.8, 8.8, inside)
  title(e.holiday.name); const share = key(icons.share, ...SHARE); key(PENCIL.space, ...PEN); key(icons.person, ...ME); dock()
  const invite = layer(), others = put(el('here'), 1, 5.2)
  for (const i of [PINK, BLUE]) { const dot = document.createElement('i'); dot.style.background = tint(i); others.append(dot) }
  board(22.9, 10.2, 23.8, 9.4, invite)
  row(12, 6.6, invite, [el('field', words.inviteEmail), el('pill hot', words.inviteSend)]); row(12, 10.8, invite, [el('pill quiet', words.copyLink), el('pill quiet', words.done)], 'wide')
  there(invite, 0.19, 0.645, false); lit(share, 0.19, 0.645); there(others, 0.7, 0.94)
  finger([[0.04, 20, 16], [0.11, 25.05, 2.9], [0.22, 25.05, 2.9], [0.32, 29.8, 8.3], [0.48, 29.8, 8.3], [0.56, 31.4, 12.5], [0.68, 31.4, 12.5]], [[0.13, 0.18], [0.36, 0.41], [0.59, 0.64]])
}

/** Each with its title, what it says, its picture, how long a round lasts, and the moment that says the most. */
const cards = (h: GuideHost): readonly (readonly [title: string, how: string, draw: Draw, ms: number, still: number])[] => [
  [words.guideNew, words.guideNewHow, born, 6400, 0.46],
  [words.guideEnter, words.guideEnterHow, inAndOut, 7600, 0.4],
  [words.guideAdd, words.guideAddHow, adding, 6800, 0.47],
  [words.guideMove, words.guideMoveHow, moving, 8600, 0.27],
  [words.guideDump, words.guideDumpHow, dumping, 6800, 0.57],
  [words.guideLook, words.guideLookHow, looking, 7600, 0.5],
  [words.guideYou, words.guideYouHow, yours, 7600, 0.44],
  ...(h.storage ? [[words.guideShare, words.guideShareHow(h.storage), together, 8200, 0.4] as const] : []),
]

/**
 * How it works, shown more than told: a few small pictures of the app, where a finger does what a person would and the screen answers.
 * It builds itself when opened, so nothing of it is loaded before. One tap on the X, or Esc, and it is gone.
 */
export function guide(host: GuideHost): void {
  if (document.getElementById('guide')) return
  const page = document.createElement('div'), top = document.createElement('header'), name = document.createElement('h2'), list = document.createElement('ol'), before = document.activeElement
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  function leave(): void {
    page.remove(); removeEventListener('keydown', keys, true)
    for (const t of OUTSIDE) removeEventListener(t, stop, true)
    if (before instanceof HTMLElement) before.focus({ preventScroll: true })
  }
  // the map is still there behind: what is typed, pasted or dropped here is not for it
  const keys = (e: KeyboardEvent): void => { e.stopPropagation(); if (e.key === 'Escape') leave() }
  const stop = (e: Event): void => { e.stopPropagation(); e.preventDefault() }
  const close = button('', leave, 'ico')
  close.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${icons.close}</svg>`; close.ariaLabel = close.title = words.closeGuide
  page.id = 'guide'; page.setAttribute('role', 'dialog'); page.ariaModal = 'true'; page.ariaLabel = name.textContent = words.howItWorks
  top.append(name, close); page.append(top, list)
  for (const [title, how, draw, ms, still] of cards(host)) {
    const card = document.createElement('li'), h = document.createElement('h3'), p = document.createElement('p'), pic = picture(host.theme, ms)
    h.textContent = title; p.textContent = how
    draw(pic, host); pic.play(calm ? still : null)
    card.append(pic.box, h, p); list.append(card)
  }
  // to try all this without making anything: the example map
  if (!host.demo) { const end = document.createElement('div'), a = document.createElement('a'); end.className = 'buttons'; a.className = 'button'; a.href = '?demo'; a.textContent = words.exampleMap; end.append(a); page.append(end) }
  addEventListener('keydown', keys, true)
  for (const t of OUTSIDE) addEventListener(t, stop, true)
  hush(); document.body.insertBefore(page, $('toast')); close.focus({ preventScroll: true })
}
const OUTSIDE = ['paste', 'dragover', 'drop'] as const
