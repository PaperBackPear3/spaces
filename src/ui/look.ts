import type { Ingredients, Looks, Part, Recipe } from '../ports/theme.ts'
import { words } from '../core/words.ts'
import { icons } from './icons.ts'

export interface LookHost {
  readonly looks: Looks
  readonly ready: readonly { readonly name: () => string; readonly recipe: Recipe }[]
  now(): Recipe
  /** The last one made by the person, which stays at hand while trying others. */
  own(): Recipe | null
  /** `own` when it is one that the person has made. `part` is what has been changed in it: of several, each keeps the rest as it was. */
  put(look: Recipe, own: boolean, part?: Partial<Recipe>): void
  /**
   * What is being changed, when it is not the whole map: what is around it, whether it follows that, and how to go back to it.
   * `mixed`: they are several, and not alike. Cards are drawn as they would be, one of each kind (`many`); `key` changes when they do.
   */
  apart(): { readonly around: Recipe; readonly follows: boolean; readonly mixed: boolean; follow(): void; readonly card?: { readonly key: string; readonly many: number; draw(c: CanvasRenderingContext2D, look: Recipe, size: number, i: number): void } } | null
  /** The look that others gave to that space, under its name: to have it back, or to take it. */
  given(): { readonly name: string; readonly recipe: Recipe; readonly on: boolean; take(): void } | null
  draw(): void
  photo(): void
  repaint(): void
}

const D = Math.min(3, devicePixelRatio || 1), LOOK = 64, SAMPLE = 44
const icon = (inner: string): string => `<svg viewBox="0 0 24 24" aria-hidden="true">${inner}</svg>`
function pick(label: string, inside: string | Element, pressed: boolean | undefined, act: () => void, cls = ''): HTMLButtonElement {
  const b = document.createElement('button')
  b.className = cls; b.setAttribute('aria-label', label); b.title = label; b.onclick = act
  if (pressed !== undefined) b.setAttribute('aria-pressed', String(pressed))
  if (typeof inside === 'string') b.innerHTML = inside // only our own drawings, never text from people
  else b.append(inside)
  return b
}
const named = (b: HTMLButtonElement, name: string): HTMLButtonElement => { const s = document.createElement('span'); s.textContent = name; b.append(s); return b }

/** The menu grows under the finger that holds: lifting it must not choose what is there now. */
function afterHold(): void {
  const no = (e: MouseEvent): void => { if (!e.detail) return /* from the keyboard */; e.stopPropagation(); e.preventDefault() }, next = (): void => { removeEventListener('click', no, true); removeEventListener('pointerdown', next, true) }
  addEventListener('click', no, true); addEventListener('pointerdown', next, true)
}

/**
 * The looks, and what each is made of. Everything is chosen by looking at it and is at once on the map behind:
 * there is no "apply", there is Undo.
 */
export function lookMenu(host: LookHost) {
  const { looks } = host
  let changing = false, last = { name: '', t: 0 }
  // drawn once each: at every tap only what is new
  const pictures = new Map<string, HTMLCanvasElement>()
  function draw(key: string, size: number, f: (c: CanvasRenderingContext2D) => void): HTMLCanvasElement {
    let k = pictures.get(key)
    if (!k) {
      if (pictures.size > 150) pictures.clear()
      k = document.createElement('canvas'); k.width = k.height = size * D
      const c = k.getContext('2d')!; c.scale(D, D); f(c); pictures.set(key, k)
    }
    return k
  }
  /** The cards being changed, one of each kind, in the looks seen until now. They are compared by looking at them: which ingredients count depends on what it is and on what is written on it. */
  let card: NonNullable<ReturnType<LookHost['apart']>>['card'], cards = new Map<string, readonly { readonly k: HTMLCanvasElement; readonly d: Uint8ClampedArray }[]>(), about = ''
  const EVEN = 128
  function cardIn(r: Recipe): readonly { readonly k: HTMLCanvasElement; readonly d: Uint8ClampedArray }[] {
    const id = looks.of(r).id
    let q = cards.get(id)
    if (!q) {
      q = Array.from({ length: card!.many }, (_, i) => {
        const k = document.createElement('canvas'), c = k.getContext('2d', { willReadFrequently: true })!
        k.width = k.height = EVEN; card!.draw(c, r, EVEN, i)
        return { k, d: c.getImageData(0, 0, EVEN, EVEN).data }
      })
      cards.set(id, q)
    }
    return q
  }
  /** Each button has a picture of its own. */
  const cardPicture = (r: Recipe): HTMLCanvasElement => { const k = document.createElement('canvas'); k.width = k.height = EVEN; k.getContext('2d')!.drawImage(cardIn(r)[0]!.k, 0, 0); return k }
  /** One could not tell them apart: a rounder corner counts, a slightly darker ink does not. */
  function twins(a: Uint8ClampedArray, b: Uint8ClampedArray): boolean {
    let n = 0
    for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i]! - b[i]!) + Math.abs(a[i + 1]! - b[i + 1]!) + Math.abs(a[i + 2]! - b[i + 2]!) + Math.abs(a[i + 3]! - b[i + 3]!) > 36 && ++n > 30) return false
    return true
  }
  const same = (a: Recipe, b: Recipe): boolean => looks.of(a) === looks.of(b) || (!!card && cardIn(a).every((q, i) => twins(q.d, cardIn(b)[i]!.d)))
  /** Those that can be told apart, the first of each. `keep` stays, whatever it looks like. */
  const apart = <T>(l: readonly T[], of: (t: T) => Recipe, keep?: T): T[] => l.reduce<T[]>((out, t) => (t !== keep && out.some((k) => same(of(k), of(t))) ? out : [...out, t]), [])
  const sample = (part: string, look: Recipe, crayon: number): HTMLCanvasElement => draw(`${part} ${looks.of(look).id}`, SAMPLE, (c) => looks.sample(c, look, SAMPLE, crayon))
  /** What was drawn and what came from a photo go along, even when they are not in use. */
  const full = (): Recipe => { const own = host.own(), now = host.now(), radii = now.radii ?? own?.radii, colors = now.colors ?? own?.colors; return { ...now, ...(radii && { radii }), ...(colors && { colors }) } }
  const make = (part: Partial<Recipe>): void => { host.put({ ...full(), ...part }, true, part); host.repaint() }

  const picture = (name: string, r: Recipe): HTMLCanvasElement => (card ? cardPicture(r) : draw(`look ${name} ${looks.of(r).id}`, LOOK, (c) => looks.portrait(c, r, LOOK)))

  /** A tap puts it on. Two taps, holding it or the right button open it to be changed. */
  function look(name: string, recipe: Recipe, on: boolean): HTMLButtonElement {
    let timer = 0, held = false, from = 0
    const wear = (): void => { if (looks.of(recipe) !== looks.of(host.now()) || host.apart()?.follows || host.apart()?.mixed) host.put(recipe, false) }
    const open = (): void => { held = true; clearTimeout(timer); wear(); changing = true; host.repaint() }
    const b = named(pick(name, picture(name, recipe), on, () => {
      const now = performance.now(), twice = last.name === name && now - last.t < 380
      last = { name, t: twice ? 0 : now }
      if (held) return
      if (twice) return open()
      changing = false; wear(); host.repaint()
    }, 'look'), name)
    b.onpointerdown = (e) => { if (e.button) return; held = false; from = e.clientX; timer = window.setTimeout(() => { afterHold(); open() }, 430) }
    b.onpointermove = (e) => { if (Math.abs(e.clientX - from) > 8) clearTimeout(timer) }
    b.onpointerup = b.onpointercancel = b.onpointerleave = () => clearTimeout(timer)
    b.oncontextmenu = (e) => { e.preventDefault(); open() }
    return b
  }
  function line(label: string, list: readonly HTMLElement[]): HTMLElement {
    const d = document.createElement('div')
    d.className = 'line'; d.setAttribute('role', 'group'); d.setAttribute('aria-label', label); d.append(...list)
    return d
  }

  /** Of a card only what one sees on a card: its colours, its letters, how it ends. */
  function cardRows(now: Recipe, at: Partial<Recipe>): HTMLElement[] {
    const { parts } = looks, has = full(), out: HTMLElement[] = []
    const add = <K extends 'edge' | 'palette' | 'letters'>(k: K, label: string, l: readonly Ingredients[K][], draw: (v: Ingredients[K], name: string) => HTMLButtonElement): void => {
      const own = l.find((v) => at[k] === v), shown = apart(l, (v) => ({ ...has, [k]: v }), own).filter((v) => v === own || own === undefined || !same({ ...has, [k]: v }, now))
      if (shown.length > 1) out.push(line(label, shown.map((v) => draw(v, (words.ingredients[k] as Record<string, string>)[v]!))))
    }
    add('palette', words.colors, parts.palette.filter((v) => v !== 'photo' || has.colors), (v, name) => pick(name, cardPicture({ ...has, palette: v }), at.palette === v, () => make({ palette: v })))
    out.at(-1)?.append(named(pick(words.fromPhoto, icon(icons.photo), undefined, host.photo, 'text'), words.fromPhoto))
    add('edge', words.paperAndEdge, parts.edge, (v, name) => pick(name, cardPicture({ ...has, edge: v }), at.edge === v, () => make({ edge: v })))
    add('letters', words.letters, parts.letters, (v, name) => { const b = named(pick(name, '', at.letters === v, () => make({ letters: v }), 'text'), name); b.style.fontFamily = `${looks.of({ ...now, letters: v }).textFont},system-ui,sans-serif`; return b })
    return out
  }
  /** Any other look that shows: on a card some of what a look is made of does not. */
  function another(): Recipe {
    const now = full()
    if (!card) return looks.random(now)
    for (let i = 0; ; i++) { const { palette, edge, letters } = looks.random(now), r = { ...now, palette, edge, letters }; if (i > 8 || !same(r, now)) return r }
  }

  function rows(): HTMLElement[] {
    const alone = host.apart()
    card = alone?.card
    if (card && about !== card.key) { cards.clear(); about = card.key }
    const now = host.now(), own = host.own(), follows = !!alone?.follows, given = host.given(), none = follows || !!alone?.mixed || !!given?.on, known = none ? undefined : host.ready.find((l) => same(l.recipe, now)), out: HTMLElement[] = []
    // what looks like what is around it is there already, under that name
    const ready = !alone ? host.ready : apart(host.ready, (l) => l.recipe, known).filter((l) => l === known || !same(l.recipe, alone.around)), had = (r: Recipe): boolean => host.ready.some((l) => same(l.recipe, r)) || (!!alone && same(r, alone.around))
    const mine = !known && !none ? now : own && !had(own) ? own : null
    out.push(line(words.looks, [
      ...(alone ? [named(pick(words.asAround, picture('', alone.around), follows, () => { changing = false; alone.follow(); host.repaint() }, 'look'), words.asAround)] : []),
      ...(given ? [named(pick(given.name, picture('given', given.recipe), given.on, () => { changing = false; given.take(); host.repaint() }, 'look'), given.name)] : []),
      ...ready.map((l) => look(l.name(), l.recipe, l === known)),
      named(pick(words.edit, `<i>${icon(icons.pencil)}</i>`, changing, () => { changing = !changing; host.repaint() }, 'look'), words.edit),
      named(pick(words.anyLook, `<i>${icon(icons.dice)}</i>`, undefined, () => { host.put(another(), true); host.repaint() }, 'look'), words.anyLook),
      ...(mine ? [look(words.myLook, mine, !known && !none)] : []), // last, or it would push the dice away from under the finger
    ]))
    if (!changing) return out
    // of several that are not alike, no part is the one in use
    const at: Partial<Recipe> = alone?.mixed ? {} : now
    if (card) return [...out, ...cardRows(now, at)]
    const { parts } = looks, has = full(), name = <K extends Part>(k: K, v: Ingredients[K]): string => (words.ingredients[k] as Record<Ingredients[K], string>)[v]
    const said = <K extends 'layout' | 'closed'>(k: K): HTMLElement => line(words[k], parts[k].map((v) => named(pick(name(k, v), '', at[k] === v, () => make({ [k]: v }), 'text'), name(k, v))))
    const one = <K extends Part>(k: K, v: Ingredients[K], inside: Element): HTMLButtonElement => pick(name(k, v), inside, at[k] === v, () => make({ [k]: v }))
    const dots = (v: Ingredients['palette']): Element => {
      const t = looks.of({ ...has, palette: v }), g = document.createElement('i')
      g.innerHTML = `<svg viewBox="0 0 44 44" aria-hidden="true">${[0, 2, 4, 6].map((i, n) => `<circle cx="${14.5 + (n % 2) * 15}" cy="${14.5 + (n >> 1) * 15}" r="9" fill="${t.tint(t.palette.crayons[i]!)}"/>`).join('')}</svg>`
      return g
    }
    const bar = document.createElement('b')
    out.push(
      line(words.shape, [...parts.shape.filter((v) => v !== 'mine' || has.radii).map((v) => one('shape', v, sample('shape', { ...has, shape: v }, 5))), named(pick(words.drawYours, icon(icons.pencil), undefined, host.draw, 'text'), words.drawYours)]),
      said('layout'), said('closed'),
      line(words.paperAndEdge, [
        ...parts.fill.map((v) => one('fill', v, sample('fill', { ...has, fill: v, shape: 'pebble', edge: 'none' }, 0))), bar,
        ...parts.edge.map((v) => one('edge', v, sample('edge', { ...has, edge: v, fill: 'tempera', palette: 'sand', shape: 'cloud' }, 9)))]),
      line(words.colors, [...parts.palette.filter((v) => v !== 'photo' || has.colors).map((v) => one('palette', v, dots(v))), named(pick(words.fromPhoto, icon(icons.photo), undefined, host.photo, 'text'), words.fromPhoto)]),
      line(words.letters, parts.letters.map((v) => { const b = named(pick(name('letters', v), '', at.letters === v, () => make({ letters: v }), 'text'), name('letters', v)); b.style.fontFamily = `${looks.of({ ...now, letters: v }).titleFont},system-ui,sans-serif`; return b })),
    )
    return out
  }

  return {
    /** The look in use with something changed: it becomes the person's own. */
    make,
    get changing(): boolean { return changing },
    set changing(v: boolean) { changing = v },
    /** Fills the box. Each row stays where it had been moved to, and the keyboard on the button it was on. */
    paint(box: HTMLElement): void {
      const all = (): HTMLElement[] => [...box.querySelectorAll<HTMLElement>('.line')], id = (e: Element): string | null => e.getAttribute('aria-label')
      const moved = new Map(all().map((d) => [id(d), d.scrollLeft])), on = box.contains(document.activeElement) ? [id(document.activeElement!.closest('.line')!), id(document.activeElement!)] : null
      box.replaceChildren(...rows())
      for (const d of all()) {
        const x = moved.get(id(d)), chosen = d.querySelector<HTMLElement>('[aria-pressed=true]')
        if (x !== undefined) d.scrollLeft = x
        else if (chosen && chosen.offsetLeft + chosen.offsetWidth > d.scrollLeft + d.clientWidth) d.scrollLeft = chosen.offsetLeft - d.clientWidth / 2
        if (on?.[0] === id(d)) [...d.children].find((b) => id(b) === on[1] && b instanceof HTMLElement && (b.focus({ preventScroll: true }), true))
      }
    },
  }
}
