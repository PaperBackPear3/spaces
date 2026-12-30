import type { Ingredients, Looks, Part, Recipe } from '../ports/theme.ts'
import { words } from '../core/words.ts'
import { icons } from './icons.ts'

export interface LookHost {
  readonly looks: Looks
  readonly ready: readonly { readonly name: () => string; readonly recipe: Recipe }[]
  now(): Recipe
  /** The last one made by the person, which stays at hand while trying others. */
  own(): Recipe | null
  /** `own` when it is one that the person has made. */
  put(look: Recipe, own: boolean): void
  /** Inside a space: for which place a look is being chosen, and what else can be done with the one it has. Nothing on the map. */
  where(): readonly { readonly label: string; readonly on?: boolean; /** In plain words, while it is the one in use. */ readonly means?: string; readonly act: () => void }[]
  /** What is there was given by others, and only they can change it. */
  fixed(): boolean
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
  const same = (a: Recipe, b: Recipe): boolean => looks.of(a) === looks.of(b)
  const sample = (part: string, look: Recipe, crayon: number): HTMLCanvasElement => draw(`${part} ${looks.of(look).id}`, SAMPLE, (c) => looks.sample(c, look, SAMPLE, crayon))
  /** What was drawn and what came from a photo go along, even when they are not in use. */
  const full = (): Recipe => { const own = host.own(), now = host.now(), radii = now.radii ?? own?.radii, colors = now.colors ?? own?.colors; return { ...now, ...(radii && { radii }), ...(colors && { colors }) } }
  const make = (part: Partial<Recipe>): void => { host.put({ ...full(), ...part }, true); host.repaint() }

  /** A tap puts it on. Two taps, holding it or the right button open it to be changed. */
  function look(name: string, recipe: Recipe, on: boolean): HTMLButtonElement {
    let timer = 0, held = false, from = 0
    const wear = (): void => { if (!same(recipe, host.now())) host.put(recipe, false) }
    const open = (): void => { held = true; clearTimeout(timer); wear(); changing = true; host.repaint() }
    const b = named(pick(name, draw(`look ${name} ${looks.of(recipe).id}`, LOOK, (c) => looks.portrait(c, recipe, LOOK)), on, () => {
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

  const meaning = (text: string): HTMLElement => { const p = document.createElement('p'); p.textContent = text; return p }

  function rows(): HTMLElement[] {
    const now = host.now(), own = host.own(), known = host.ready.find((l) => same(l.recipe, now)), out: HTMLElement[] = []
    const mine = !known ? now : own && !host.ready.some((l) => same(l.recipe, own)) ? own : null
    const change = changing ? words.done : words.changeIt
    const places = host.where()
    if (places.length > 1) out.push(line(words.where, places.map((p) => named(pick(p.label, '', p.on, () => { p.act(); host.repaint() }, 'text'), p.label))), meaning(places.find((p) => p.on)?.means ?? ''))
    if (host.fixed()) return out
    out.push(line(words.looks, [
      ...host.ready.map((l) => look(l.name(), l.recipe, l === known)),
      named(pick(change, `<i>${icon(icons.color)}</i>`, undefined, () => { changing = !changing; host.repaint() }, 'look'), change),
      named(pick(words.anyLook, `<i>${icon(icons.dice)}</i>`, undefined, () => make(looks.random(full())), 'look'), words.anyLook),
      ...(mine ? [look(words.myLook, mine, !known)] : []), // last, or it would push the dice away from under the finger
    ]))
    if (!changing) return out
    const { parts } = looks, has = full(), name = <K extends Part>(k: K, v: Ingredients[K]): string => (words.ingredients[k] as Record<Ingredients[K], string>)[v]
    const said = <K extends 'layout' | 'closed'>(k: K): HTMLElement => line(words[k], parts[k].map((v) => named(pick(name(k, v), '', now[k] === v, () => make({ [k]: v }), 'text'), name(k, v))))
    const one = <K extends Part>(k: K, v: Ingredients[K], inside: Element): HTMLButtonElement => pick(name(k, v), inside, now[k] === v, () => make({ [k]: v }))
    const dots = (v: Ingredients['palette']): Element => {
      const t = looks.of({ ...has, palette: v }), g = document.createElement('i')
      g.innerHTML = `<svg viewBox="0 0 44 44" aria-hidden="true">${[0, 2, 4, 6].map((i, n) => `<circle cx="${14.5 + (n % 2) * 15}" cy="${14.5 + (n >> 1) * 15}" r="9" fill="${t.tint(t.palette.crayons[i]!)}"/>`).join('')}</svg>`
      return g
    }
    const bar = document.createElement('b')
    out.push(
      line(words.shape, [...parts.shape.filter((v) => v !== 'mine' || has.radii).map((v) => one('shape', v, sample('shape', { ...has, shape: v }, 5))), named(pick(words.drawYours, icon(icons.color), undefined, host.draw, 'text'), words.drawYours)]),
      said('layout'), said('closed'),
      line(words.paperAndEdge, [
        ...parts.fill.map((v) => one('fill', v, sample('fill', { ...has, fill: v, shape: 'pebble', edge: 'none' }, 0))), bar,
        ...parts.edge.map((v) => one('edge', v, sample('edge', { ...has, edge: v, fill: 'tempera', palette: 'sand', shape: 'cloud' }, 9)))]),
      line(words.colors, [...parts.palette.filter((v) => v !== 'photo' || has.colors).map((v) => one('palette', v, dots(v))), named(pick(words.fromPhoto, icon(icons.photo), undefined, host.photo, 'text'), words.fromPhoto)]),
      line(words.letters, parts.letters.map((v) => { const b = named(pick(name('letters', v), '', now.letters === v, () => make({ letters: v }), 'text'), name('letters', v)); b.style.fontFamily = `${looks.of({ ...now, letters: v }).titleFont},system-ui,sans-serif`; return b })),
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
