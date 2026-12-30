import { dayName, dayOfDate } from '../content/lines.ts'
import { language, words } from '../core/words.ts'
import { pressing, sections, type Row, type When } from '../map/outside.ts'
import type { Face } from '../ports/content.ts'
import { button } from './dom.ts'
import { icons } from './icons.ts'

/** What the panel needs from the map. */
export interface AgendaHost {
  rows(): readonly Row[]
  face(card: string, who: string): Face | undefined
  /** The map goes there. */
  go(r: Row): void
  /** Ticks it, or takes the tick away. Over when the list knows. */
  settle(r: Row): Promise<void>
  /** Those it shows are about to be looked at: what was kept aside of them is read again. */
  opened(): void
}
export interface Agenda {
  readonly open: boolean
  close(back?: boolean): void
  /** What it shows may have changed. */
  paint(): void
}

/** So many at the start: the others are one tap away, and hardly anybody goes that far. */
const FIRST = 60
const keyOf = (r: Row): string => `${r.card} ${r.it.id}`

/** What to do and what is coming, from every space: a number on a small button that is always there, and a panel under it. */
export function agenda(knob: HTMLButtonElement, box: HTMLElement, host: AgendaHost): Agenda {
  const title = document.createElement('h2'), all = button('', () => { everybody = !everybody; paint(true) }, 'all'), out = button('', () => close(true), 'ico'), top = document.createElement('header'), list = document.createElement('div'), more = button('', () => { whole = true; paint(true) }, 'more')
  let open = false, everybody = false, whole = false, shown = '', count = ''
  /** Ticked here: they stay where they were until it closes, or what one has just touched would run away. */
  const ticked = new Map<string, Row>(), places = new Map<string, number>()
  out.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${icons.close}</svg>`; box.tabIndex = -1
  top.append(title, all, out); box.append(top, list, more)

  function paint(anyway = false): void {
    const today = dayOfDate(), rows = host.rows(), any = sections(rows, today).length > 0, n = pressing(rows, today)
    const now = `${language.id} ${any} ${n} ${open}`
    if (now !== count) {
      count = now; knob.hidden = !any && !open
      const said = words.agendaSaid(n); knob.setAttribute('aria-label', said); knob.title = words.agenda; knob.setAttribute('aria-expanded', String(open))
      const b = knob.querySelector('b')!; b.textContent = n > 99 ? '99+' : String(n); b.hidden = !n
    }
    if (!open) return
    const there = new Set(rows.map(keyOf)), l = [...rows, ...[...ticked].filter(([k]) => !there.has(k)).map(([, r]) => r)]
    for (const r of l) if (!places.has(keyOf(r))) places.set(keyOf(r), places.size)
    l.sort((a, b) => places.get(keyOf(a))! - places.get(keyOf(b))!)
    const mine = l.filter((r) => r.mine), some = mine.length < l.length && sections(mine, today).length > 0
    // nothing is for me: then what there is belongs to everybody
    const seen = sections(everybody || !some ? l : mine, today), total = seen.reduce((t, [, k]) => t + k.length, 0)
    const what = JSON.stringify([seen, everybody, whole, some, [...there].length, seen.flatMap(([, k]) => k.slice(0, FIRST).map((r) => [there.has(keyOf(r)), faces(r)]))])
    // buttons replaced under a finger lose the tap
    if (!anyway && what === shown) return
    shown = what
    title.textContent = words.agenda; box.setAttribute('aria-label', words.agenda); out.setAttribute('aria-label', words.closeAgenda)
    all.textContent = words.everybodys; all.hidden = !some; all.setAttribute('aria-pressed', String(everybody))
    const had = (document.activeElement as HTMLElement | null)?.closest<HTMLElement>('#agendaList li')?.dataset['key'], on = document.activeElement?.className, at = box.scrollTop
    let left = whole ? Infinity : FIRST
    list.replaceChildren(...seen.flatMap(([w, k]) => {
      const some = k.slice(0, left); left -= some.length
      if (!some.length) return []
      const h = document.createElement('h3'), u = document.createElement('ul'); h.textContent = NAMES[w](); u.append(...some.map((r) => rowOf(r, w, !there.has(keyOf(r))))); u.setAttribute('aria-label', h.textContent)
      return [h, u]
    }))
    if (!total) { const p = document.createElement('p'); p.textContent = words.nothingToDo; list.append(p) }
    more.hidden = total <= FIRST || whole; more.textContent = words.showAll(total); box.scrollTop = at
    // the keyboard stays where it was
    if (had) for (const li of list.querySelectorAll<HTMLElement>('li')) if (li.dataset['key'] === had) li.querySelector<HTMLElement>(`.${on || 'go'}`)?.focus()
  }
  const faces = (r: Row): Face[] => (r.it.who ?? []).flatMap((id) => host.face(r.card, id) ?? [])

  function rowOf(r: Row, w: When, done: boolean): HTMLElement {
    const li = document.createElement('li'), go = button('', () => { close(); host.go(r) }, 'go'), text = document.createElement('span'), where = document.createElement('small'), dot = document.createElement('i'), who = faces(r)
    li.dataset['key'] = keyOf(r); li.classList.toggle('done', done)
    if (r.it.todo) {
      const b = button('', () => { if (!done) ticked.set(keyOf(r), r); void host.settle(r).then(() => paint(true)) }, 'tick')
      b.setAttribute('role', 'checkbox'); b.setAttribute('aria-checked', String(done)); b.setAttribute('aria-label', r.it.text); b.innerHTML = TICK; b.disabled = r.locked; li.append(b)
    } else { const s = document.createElement('span'); s.className = 'tick'; s.innerHTML = DOT; li.append(s) }
    text.textContent = r.it.text; dot.style.background = r.color
    where.append(...(r.it.day && w !== 'today' ? [`${dayName(r.it.day)} · `] : []), dot, r.name || words.unnamed)
    go.append(text, where); li.append(go)
    if (who.length) {
      const s = document.createElement('span'); s.className = 'who'; s.setAttribute('role', 'img'); s.setAttribute('aria-label', who.map((f) => f.name || f.letter).join(', '))
      s.append(...who.slice(0, 3).map((f) => { const i = document.createElement('i'); i.textContent = f.letter; i.style.background = /^#[0-9a-f]{6}$/i.test(f.color) ? f.color : 'var(--hot)'; return i })); li.append(s)
    }
    return li
  }
  /** `back`: the keyboard returns to the button. */
  function close(back = false): void {
    if (!open) return
    open = whole = false; shown = ''; ticked.clear(); places.clear(); box.hidden = true; paint()
    if (back) knob.focus({ preventScroll: true })
  }
  knob.onclick = () => {
    if (open) return close(true)
    open = true; box.hidden = false; paint(true); box.scrollTop = 0; box.focus({ preventScroll: true }); host.opened()
  }
  // the map is there behind: touching it is going back to it, and what is touched does what it always does
  addEventListener('pointerdown', (e) => { if (open && !(e.target as Element).closest?.('#agenda, #agendaList, #undo, #toast')) close() }, true)
  return { get open() { return open }, close, paint }
}
const NAMES: { readonly [W in When]: () => string } = { late: () => words.late, today: () => words.today, soon: () => words.nextDays, someday: () => words.someday }
const TICK = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M8 12.200l2.800 2.900 5.200-6"/></svg>', DOT = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 12h6"/></svg>'
