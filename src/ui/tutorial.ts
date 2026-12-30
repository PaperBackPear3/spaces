import './tutorial.css'
import { words } from '../core/words.ts'
import { $, button, typing } from './dom.ts'
import { icons } from './icons.ts'

/** What the map is like now: a part of what the tests read. The steps ask nothing else of the app. */
export interface Seen {
  /** The space one is in, by the names down to it; empty on the map. */
  readonly here: string
  readonly moving: boolean
  readonly held: string | null
  /** Where each is on the screen, and its colour as one sees it. */
  readonly spaces: readonly { readonly path: string; readonly name: string; readonly x: number; readonly y: number; readonly r: number; readonly seen: string }[]
  /** `o` is the thing as it is written down: where it is in its space. */
  readonly items: readonly { readonly id: string; readonly in: string; readonly type: string; readonly text: string; readonly x: number; readonly y: number; readonly w: number; readonly h: number; readonly o: Readonly<Record<string, unknown>> }[]
}
export interface TutorialHost {
  state(): Seen
  /** Into the first space of the map, as a tap on it would go. */
  enter(): void
  /** The crayons of the look in use: the little joy of a thing done is made of them. */
  crayons(): readonly string[]
  /** The name of the storage that can be connected here, where there is one. */
  readonly storage: string | null
}

interface Point { readonly x: number; readonly y: number }
/** Where the finger shows what to do, and how: a tap, a hold, carried to another place, thrown that way; or only there, for what is shown and not done. */
type Hint = Point & ({ readonly how: 'tap' | 'hold' | 'here' } | { readonly how: 'drag' | 'throw'; readonly to: Point })
interface Step {
  /** The one line: what to do. Read when it is shown, so it follows the language. */
  say(): string
  /** It is done in the space: who comes to it from elsewhere is taken there. */
  readonly inside?: boolean
  /** Shown and not done: there is nothing to wait for. */
  readonly shown?: boolean
  /** When it begins: what it has to remember of how things were. */
  start?(s: Seen): void
  /** What it needs is there. When it is not, and stays so, its scene is made again. */
  ready(s: Seen): boolean
  show(s: Seen): Hint | null
  done(s: Seen): boolean
}

const shut = (id: string): boolean => document.getElementById(id)?.hidden !== false
const at = (e: Element | null | undefined, how: 'tap' | 'here'): Hint | null => { const r = e?.getBoundingClientRect(); return r?.width ? { x: r.x + r.width / 2, y: r.y + r.height / 2, how } : null }
/** The entry of the + that says so, and a crayon that is not the one in use: the sixth, or the first that is free. */
const entry = (label: string): Element | undefined => [...$('menu').children].find((b) => b.textContent?.trim() === label)
const crayon = (): Element | undefined => { const all = [...document.querySelectorAll('#colors button')], free = (b: Element): boolean => b.getAttribute('aria-pressed') !== 'true'; return all[5] && free(all[5]) ? all[5] : all.find(free) }
/** A crayon pressed hard: each of its colours twice as far from white, so that a speck of it shows on any paper, its own too. */
const pressed = (c: string): string => (/^#[0-9a-f]{6}$/i.test(c) ? '#' + [1, 3, 5].map((i) => Math.max(0, Math.round(255 - (255 - parseInt(c.slice(i, i + 2), 16)) * 1.9)).toString(16).padStart(2, '0')).join('') : c)
/** Somewhere else for a thing: a short way towards the middle of what is free. */
function aside(n: Point): Point {
  const cx = innerWidth / 2, cy = innerHeight * 0.62, d = Math.hypot(cx - n.x, cy - n.y), [dx, dy] = d < 70 ? [96, 64] : [((cx - n.x) / d) * 120, ((cy - n.y) / d) * 120]
  return { x: Math.min(Math.max(n.x + dx, 44), innerWidth - 44), y: Math.min(Math.max(n.y + dy, 210), innerHeight - 130) }
}

/** The things to do, in order. Each begins where the one before ends: `storage/practice.ts` makes the same scenes for who skips one. */
function steps(storage: string | null): readonly Step[] {
  // what a step remembers of how things were when it began
  let out = false, gone = false, from: readonly [number, number] | null = null, tone = ''
  const space = (s: Seen): Hint | null => { const k = s.spaces[0]; return k ? { x: k.x, y: k.y, how: 'tap' } : null }
  const note = (s: Seen) => s.items.find((i) => i.type === 'note' && i.text.trim())
  const place = (n: { readonly o: Readonly<Record<string, unknown>> }): readonly [number, number] => [Number(n.o['x']), Number(n.o['y'])]
  const recolored = (s: Seen): boolean => !!tone && !!s.spaces[0] && s.spaces[0].seen !== tone
  return [
    // a space: holding a spot with nothing on it. Shown below the middle, clear of the bar and of the buttons
    { say: () => words.learnNew, ready: () => true, show: (s) => (s.spaces.length ? null : { x: innerWidth / 2, y: Math.round(innerHeight * 0.62), how: 'hold' }), done: (s) => s.spaces.length > 0 },
    // its name: from the title, inside it. Not done while it is still being written
    { say: () => words.learnName, inside: true, ready: (s) => s.spaces.length > 0, show: (s) => (s.here ? at($('name'), 'tap') : space(s)), done: (s) => s.spaces.some((k) => k.name !== words.unnamed) && !typing() },
    // out with the arrow next to the name, and in again with a tap on the space
    { say: () => words.learnOut, inside: true, start() { out = false }, ready: (s) => s.spaces.length > 0, show: (s) => (s.here ? at($('exit'), 'tap') : space(s)), done(s) { if (!s.here) out = true; return out && !!s.here } },
    // a note: the +, then the entry that writes. Not done while it is being written, nor if nothing was
    { say: () => words.learnNote, inside: true, ready: (s) => s.spaces.length > 0, show: (s) => (!s.here ? space(s) : shut('menu') ? at($('plus'), 'tap') : at(entry(words.write), 'tap')), done: (s) => !!note(s) && !typing() },
    // moved: held and carried somewhere else. A little is enough
    {
      say: () => words.learnMove, inside: true, start(s) { const n = note(s); from = n ? place(n) : null }, ready: (s) => !!note(s) || !!s.held,
      show(s) { const n = note(s); return !s.here ? space(s) : n ? { x: n.x, y: n.y, how: 'drag', to: aside(n) } : null },
      done(s) { const n = note(s); if (n && !from) from = place(n); return !!n && !!from && !s.held && Math.hypot(place(n)[0] - from[0], place(n)[1] - from[1]) > 0.04 },
    },
    // thrown off the screen it is gone, and Undo brings it back, for as long as Undo is there
    {
      say: () => words.learnThrow, inside: true, start() { gone = false }, ready: (s) => !!note(s) || !!s.held || !shut('undo'),
      show(s) { const n = note(s); return !s.here ? space(s) : !n ? at($('undo'), 'tap') : gone ? null : { x: n.x, y: n.y, how: 'throw', to: { x: n.x < innerWidth / 2 ? innerWidth - 30 : 30, y: n.y - 30 } } },
      done(s) { const n = note(s); if (!n && !s.held) gone = true; return gone && !!n },
    },
    // the pencil, a crayon that is not the one the space has, and Done
    {
      say: () => words.learnColor, inside: true, start(s) { tone = s.spaces[0]?.seen ?? '' }, ready: (s) => s.spaces.length > 0,
      show: (s) => (!s.here ? space(s) : shut('look') ? at($('crayon'), 'tap') : recolored(s) ? at(document.querySelector('#options .last'), 'tap') : at(crayon(), 'tap')),
      done: (s) => recolored(s) && shut('look'),
    },
    // finding the map elsewhere, and sharing: only where there is a storage for it, and only pointed at
    ...(storage ? [{ say: () => words.learnKeep(storage), shown: true, ready: () => true, show: () => at($('me'), 'here'), done: () => false } satisfies Step] : []),
  ]
}

/** What Esc would close in the app before anything else: while one of these is open, Esc is for it. */
const OPEN = ['settings', 'dump', 'menu', 'look', 'around', 'invite', 'many', 'pickMore', 'shape']
/** How often the map is looked at; how long a step stays done before the next one comes; and for how many looks a scene may be missing before it is made again. */
const LOOK = 200, PAUSE = 900, LOST = 20

/**
 * How it works, by doing: one thing to do at a time on a map to practise on, which is the app itself. A finger shows where; when the thing is done
 * there is a little joy, and the next one comes. It only looks at the map: what happens there is the app's own doing, so this cannot teach what is no longer true.
 * `from` is the step to begin with. Going on without doing, and going back, load the page of that step: its scene is then the right one.
 */
export function tutorial(host: TutorialHost, from: number): void {
  const all = steps(host.storage), bar = document.createElement('div'), top = document.createElement('div'), low = document.createElement('div'), line = document.createElement('p'), dots = document.createElement('span'), finger = document.createElement('div')
  let now = Math.min(Math.max(0, Math.trunc(from) || 0), all.length - 1), finished = false, just = -1, down = false, lifted = -Infinity, lost = 0, coming = 0
  /** Where the finger last showed something, and where the person's own last was. */
  let spot: Point = { x: innerWidth / 2, y: innerHeight / 2 }, touch = spot
  const asked = (): URLSearchParams => new URLSearchParams(location.search)
  const address = (n: number): string => { const p = asked(); p.set('learn', String(n)); return `?${p}` }
  /** To another step without doing this one: its page is loaded, so its scene is the right one. Who got there with the keyboard finds the same button under the fingers. */
  const load = (n: number, e: MouseEvent, button: string): void => location.replace(address(n) + (e.detail ? '' : `#${button}`))
  /** The map one came from: the person's own, or the example. The same page, without what made it this one. */
  const home = (): string => { const p = asked(); p.delete('learn'); p.delete('back'); const rest = p.toString(); return location.pathname + (rest ? `?${rest}` : '') }
  /** Back where one was. Who came from the app has its page behind, as it was; who came straight here has none. */
  function leave(): void {
    if (!asked().has('back')) return location.replace(home())
    history.back()
    setTimeout(() => location.replace(home()), 1500)
  }
  const last = (): boolean => now === all.length - 1, touching = (): boolean => down || performance.now() - lifted < 1200
  function paint(): void {
    line.textContent = all[now]!.say()
    dots.replaceChildren(...all.map((k, i) => { const d = document.createElement('i'); d.className = `${i < now || (i === now && finished && !k.shown) ? 'on' : i === now ? 'now' : ''}${i === just ? ' just' : ''}`; return d }))
    bar.ariaLabel = words.howItWorks; dots.ariaLabel = words.learnStep(now + 1, all.length); close.ariaLabel = close.title = words.closeGuide; back.ariaLabel = back.title = words.learnBack
    back.style.visibility = now ? '' : 'hidden'; next.textContent = last() ? words.done : words.learnNext; next.classList.toggle('hot', last() && finished)
  }
  function point(h: Hint | null): void {
    if (!h) return finger.classList.add('away')
    finger.className = h.how; finger.style.translate = `${Math.round(h.x)}px ${Math.round(h.y)}px`; spot = h
    if ('to' in h) { finger.style.setProperty('--dx', `${Math.round(h.to.x - h.x)}px`); finger.style.setProperty('--dy', `${Math.round(h.to.y - h.y)}px`) }
  }
  /**
   * A little sign of joy where the thing was done: a few specks of crayon that open and fade, in less than a second, while its dot fills. More of them, once,
   * for the last thing there is to do. They take no touch and leave their middle free, where what was just made is. For who asked for less motion the dot fills, and that is all.
   */
  function cheer(): void {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const big = !all.slice(now + 1).some((k) => !k.shown), n = big ? 16 : 7, joy = document.createElement('div'), colors = host.crayons(), turn = Math.random() * 6.3, where = touching() ? touch : spot
    // near an edge it comes in a little, so that all of it is seen
    const room = big ? 84 : 56, inside = (v: number, most: number): number => Math.round(Math.min(Math.max(v, room), most - room))
    joy.id = 'learnJoy'; joy.ariaHidden = 'true'; joy.style.translate = `${inside(where.x, innerWidth)}px ${inside(where.y, innerHeight)}px`
    for (let i = 0; i < n; i++) {
      const d = document.createElement('i'), a = turn + (i / n) * Math.PI * 2, far = (big ? 66 : 42) * (0.8 + 0.4 * Math.random()), size = 7 + Math.round(Math.random() * 4), x = Math.cos(a), y = Math.sin(a)
      d.style.width = d.style.height = `${size}px`; d.style.background = pressed(colors[i % colors.length] ?? '#ffc4b8')
      // out fast, there for a moment, then gone: half of the time it is whole
      d.animate([{ translate: `${x * 18}px ${y * 18}px`, scale: 0.3, opacity: 0, easing: 'cubic-bezier(.2, .7, .3, 1)' }, { opacity: 1, offset: 0.12 }, { translate: `${x * far}px ${y * far}px`, scale: 1, opacity: 1, offset: 0.5, easing: 'ease-in' }, { translate: `${x * far * 1.1}px ${y * far * 1.1 + 6}px`, scale: 0.6, opacity: 0 }], { duration: big ? 900 : 640, fill: 'both' })
      joy.append(d)
    }
    document.body.insertBefore(joy, $('toast')); setTimeout(() => joy.remove(), big ? 940 : 680)
  }
  function begin(n: number): void {
    const s = host.state(), step = all[n]!
    now = n; finished = !!step.shown; just = -1; lost = 0; clearTimeout(coming); paint(); point(null)
    history.replaceState(null, '', address(n)); step.start?.(s)
    if (step.inside && !s.here && s.spaces.length) host.enter()
  }
  /** Looks at the map: what there is to do is done, or the finger shows it again. Nothing is asked while it moves or is being touched. */
  function look(): void {
    const s = host.state(), step = all[now]!
    if (line.textContent !== step.say()) paint()
    if (s.moving) return
    if (!step.shown) {
      if (finished) return
      if (step.done(s)) { finished = true; just = now; paint(); point(null); cheer(); if (!last()) coming = window.setTimeout(() => begin(now + 1), PAUSE); return }
      // somebody did something else: nothing is said. Only when what the step needs is gone, and stays gone, its scene comes back
      if (!step.ready(s)) { point(null); if (!touching() && !typing() && ++lost > LOST) location.replace(address(now)); return }
      lost = 0
    }
    point(touching() || typing() || !shut('settings') || !shut('dump') || document.getElementById('viewer') ? null : step.show(s))
  }

  const close = button('', leave, 'ico'), back = button('', () => {}, 'ico'), next = button('', () => {})
  back.onclick = (e) => load(now - 1, e, 'back')
  next.onclick = (e) => { if (last()) leave(); else if (finished) begin(now + 1); else load(now + 1, e, 'next') }
  close.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${icons.close}</svg>`; back.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${icons.back}</svg>`
  bar.id = 'learn'; bar.setAttribute('role', 'group'); top.className = low.className = 'row'; line.setAttribute('role', 'status'); dots.setAttribute('role', 'img')
  // the finger, with what carries it from one place to another, and the place it goes to, for who asked for less motion
  finger.id = 'learnFinger'; finger.className = 'tap away'; finger.ariaHidden = 'true'; finger.innerHTML = '<b><i></i><i></i></b><u></u>'
  top.append(line, close); low.append(back, dots, next); bar.append(top, low)
  // the bar is over the map and its buttons and under the pages, which have their own way out; the finger is over everything it may point at
  document.body.insertBefore(bar, $('dump')); document.body.insertBefore(finger, $('toast'))

  // while a finger is on the screen ours is not: it comes back a moment after
  addEventListener('pointerdown', (e) => { down = true; touch = { x: e.clientX, y: e.clientY }; point(null) }, true)
  for (const end of ['pointerup', 'pointercancel'] as const) addEventListener(end, (e) => { down = false; lifted = performance.now(); touch = { x: e.clientX, y: e.clientY } }, true)
  // Esc is one step back, as everywhere: out of here when there is nothing else to close
  addEventListener('keydown', (e) => {
    const s = host.state()
    if (e.key === 'Escape' && !typing() && !s.here && !s.held && OPEN.every(shut) && !document.querySelector('#viewer, #map.pen, body.picking')) { e.stopPropagation(); leave() }
  }, true)
  const held = location.hash.slice(1)
  begin(now); setInterval(look, LOOK)
  if (held === 'next' || held === 'back') (held === 'back' && now ? back : next).focus({ preventScroll: true })
}
