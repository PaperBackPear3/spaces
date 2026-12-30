import { after, byDay, changed, dayName, dayOfDate, GONE, isIn, join, late, linesOf, LONG, mark, marked, MOST, moved, ticked, type Card, type Line, type Values } from '../content/lines.ts'
import { newId, type Json, type Obj } from '../core/document.ts'
import { language, words } from '../core/words.ts'
import type { Face } from '../ports/content.ts'
import { button } from './dom.ts'
import { icons } from './icons.ts'
import { pick } from './pick.ts'

/** What the sheet needs from the map. */
export interface LinesHost {
  thing(id: string): Obj | undefined
  beside(id: string): readonly Card[]
  mine(id: string): readonly [string, ...string[]]
  face(id: string, who: string): Face | undefined
  /** Everybody who is where that card is, me first, as the storage calls them. Nobody, when one is alone. */
  people(id: string): readonly string[]
  /** One can only look. */
  sealed(id: string): boolean
  /** While one is writing: it is saved, and there is nothing to undo yet. */
  put(id: string, fields: Record<string, Json>): void
  /** Something one has asked for: it can be undone. */
  revise(id: string, fields: Record<string, Json>): void
  /** The same on several cards, and one thing to undo. */
  together(all: ReadonlyMap<string, Record<string, Json>>): void
  /** One has finished writing: from how it was `before` to those fields, it is one thing to undo. */
  written(id: string, fields: Record<string, Json>, before: Obj): void
  /** One more line would not be seen. */
  full(): void
  /** Of what is mine it has to be known who I am: just after opening it may take a moment. */
  known(f: () => void): void
  /** It has opened, closed, or it is as tall as it was not. */
  moved(): void
}
export interface Lines {
  /** The card it is about, and the day: an empty word is all of them. */
  readonly on: { readonly id: string; readonly day: string } | null
  /** `now`: with the keyboard already open. */
  open(id: string, day: string, now: boolean): void
  close(): void
  /** What it shows may have changed. */
  paint(): void
  /** One step back. */
  escape(): void
  /** To write, from a key pressed anywhere. */
  write(): void
}

/** The sheet where one writes on a day or in a list: above the keyboard with a finger, at the side with a mouse. */
export function linesSheet(box: HTMLElement, host: LinesHost): Lines {
  const title = document.createElement('h2'), name = document.createElement('input'), who = document.createElement('span'), free = button(words.imIn, () => host.known(() => { const o = card(); if (o && on?.day) host.revise(o.id, mark(o, on.day, host.mine(o.id))) }), 'free'), top = document.createElement('header')
  const list = document.createElement('ul'), form = document.createElement('div'), kind = button('', () => { dayTodo = !dayTodo; if (fresh) host.put(fresh.on, changed(fresh.id, { todo: dayTodo })); paint(true); field.focus() }, 'kind'), field = document.createElement('input'), done = button(words.done, () => close(), 'hot')
  let on: { id: string; day: string } | null = null, dayTodo = false, shown = ''
  /** The new line one is writing: it is there from its first letter. */
  let fresh: { readonly id: string; readonly on: string; readonly before: Obj } | null = null
  /** The one that is open: its words, its day and its people can be changed. */
  let line: { readonly id: string; readonly on: string } | null = null
  /** Its words, while one is writing them. */
  let old: { readonly l: Line; readonly before: Obj; readonly field: HTMLInputElement } | null = null
  /** The month one is choosing a day from, `2027-01`. */
  let month: string | null = null
  let carrying = false
  who.className = 'who'; form.className = 'row'; field.maxLength = name.maxLength = LONG; name.maxLength = 60; field.enterKeyHint = 'enter'; field.autocomplete = name.autocomplete = 'off'
  top.append(title, name, who, free); form.append(kind, field, done); box.append(top, list, form)
  // touching the sheet around the words must not close the keyboard
  box.addEventListener('mousedown', (e) => { if (!(e.target as Element).closest('input')) e.preventDefault() })

  /** In a list there are only things to do; on a day one chooses, and it stays chosen for the next. */
  const asTodo = (): boolean => !on?.day || dayTodo
  const card = (): Obj | undefined => (on ? host.thing(on.id) : undefined)
  const all = (): readonly Line[] => { const o = card(); return !o || !on ? [] : on.day ? byDay(host.beside(o.id)).get(on.day) ?? [] : linesOf(o) }
  const change = (l: Line, v: Values): void => host.revise(l.on, changed(l.id, v))

  /** Where the keyboard is, and how much of the screen is left. */
  const place = (): void => {
    if (!on) return
    const v = window.visualViewport, H = document.documentElement.clientHeight, low = v ? Math.max(0, H - v.offsetTop - v.height) : 0
    box.style.setProperty('--kb', `${low}px`); box.style.setProperty('--free', `${v?.height ?? H}px`)
    const b = box.getBoundingClientRect(); document.documentElement.style.setProperty('--over', b.left < 90 ? `${H - b.top + 12}px` : '14px')
    host.moved()
  }
  window.visualViewport?.addEventListener('resize', place); window.visualViewport?.addEventListener('scroll', place)

  /** A line that has been written is one thing to undo; left without words it was never there. */
  function settle(): void {
    if (fresh) {
      const f = fresh, o = host.thing(f.on), text = field.value.trim(); fresh = null; field.value = ''
      if (!o) return
      const now = linesOf(o).find((l) => l.id === f.id)
      if (!now) return
      if (!text) return host.put(f.on, changed(f.id, GONE))
      host.written(f.on, changed(f.id, { text, todo: now.todo, order: now.order, ...(now.day && { day: now.day }) }), f.before)
    }
    if (old) {
      const { l, before, field: f } = old, text = f.value.trim(); old = null
      if (host.thing(l.on)) host.written(l.on, changed(l.id, text ? { text } : GONE), before)
    }
  }
  field.oninput = () => {
    const o = card()
    if (!o || !on) return
    if (!fresh) {
      if (!field.value.trim()) return
      if (linesOf(o).length >= MOST) { field.value = ''; return host.full() }
      const id = newId().slice(0, 12)
      fresh = { id, on: o.id, before: o }
      host.put(o.id, changed(id, { text: field.value, todo: asTodo(), order: after(all()), ...(on.day && { day: on.day }) }))
    } else host.put(fresh.on, changed(fresh.id, { text: field.value }))
  }
  field.onfocus = () => { if (line) { shut(); paint(true) } }
  field.onblur = () => { settle(); paint() }
  field.onkeydown = (e) => {
    if (e.key !== 'Enter' || e.isComposing) return
    e.preventDefault()
    // with nothing more to write, it is the way to put the keyboard down
    if (!field.value.trim()) return field.blur()
    settle(); paint(); reveal()
  }
  /** The last that has been written is in sight, and not what is already done. */
  const reveal = (): void => { const l = [...list.children].filter((k) => !k.classList.contains('done')).at(-1); l?.scrollIntoView({ block: 'nearest' }) }
  name.oninput = () => { const o = card(); if (o) host.put(o.id, { title: name.value }) }
  { let was: Obj | undefined; name.onfocus = () => { was = card(); name.select() }; name.onblur = () => { const o = card(); if (o && was && o.id === was.id) host.written(o.id, { title: name.value.trim() || null }, was); was = undefined }; name.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); field.focus() } } }

  const shut = (): void => { settle(); line = month = null }
  function open(l: Line): void {
    shut(); line = { id: l.id, on: l.on }; paint(true)
    const li = list.querySelector<HTMLElement>('.open')
    li?.scrollIntoView({ block: 'nearest' })
    // with a finger the keyboard waits: one may be here only for the day, or for who does it
    if (!matchMedia('(pointer: coarse)').matches) li?.querySelector('input')?.focus({ preventScroll: true })
  }
  const svg = (inner: string): string => `<svg viewBox="0 0 24 24" aria-hidden="true">${inner}</svg>`
  const sign = (inner: string, label: string, act: () => void, cls = ''): HTMLButtonElement => { const b = button('', act, cls); b.innerHTML = svg(inner); b.setAttribute('aria-label', label); b.title = label; return b }

  function rowOf(l: Line, locked: boolean): HTMLElement {
    const li = document.createElement('li'), row = document.createElement('div'), done = ticked(l), me = host.mine(l.on)
    const b = button('', () => host.known(() => change(l, { done: l.done === null ? host.mine(l.on)[0] : null })), 'tick'), text = button(l.text, () => open(l), 'words')
    li.dataset['id'] = l.id; row.className = 'one'; li.classList.toggle('done', done); li.classList.toggle('mine', !done && isIn(l, me) && !!host.face(l.on, me[0]))
    if (l.todo) { b.setAttribute('role', 'checkbox'); b.setAttribute('aria-checked', String(done)); b.setAttribute('aria-label', l.text); b.innerHTML = TICK; if (done) b.style.setProperty('--by', color(host.face(l.on, l.done!)?.color)) } else { b.innerHTML = DOT; b.disabled = true; b.setAttribute('aria-hidden', 'true') }
    if (locked) b.disabled = text.disabled = true
    row.append(b, text); li.append(row)
    if (!done && l.day && (!on!.day || late(l))) { const s = document.createElement('small'); s.textContent = dayName(l.day); s.classList.toggle('late', late(l)); if (!on!.day || late(l)) row.append(s) }
    const face = (id: string): Face[] => { const f = host.face(l.on, id); return f ? [f] : [] }
    if (done) { const f = face(l.done!); if (f.length) row.append(faces(f)); return li }
    const others = l.who.filter((id) => !me.includes(id)).flatMap(face), mine = face(me[0])[0]
    if (others.length) row.append(faces(others))
    // one tap on my own circle, and I am on it
    if (mine && !locked) {
      const b = button('', () => host.known(() => host.revise(l.on, join(l, host.mine(l.on)))), 'me'), i = circle(mine); b.append(i)
      b.setAttribute('aria-label', `${l.todo ? words.illDoIt : words.imIn}: ${l.text}`); b.title = l.todo ? words.illDoIt : words.imIn; b.setAttribute('aria-pressed', String(isIn(l, me))); row.append(b)
    } else if (mine && isIn(l, me)) row.append(faces([mine]))
    if (!locked) order(li, text, l)
    return li
  }

  /** Its words in a field, and under them its day and its people. The field stays the same while the rest changes: replaced, it would lose the keyboard. */
  function openRow(l: Line, was: HTMLElement | null): HTMLElement {
    const li = was ?? document.createElement('li'), row = rowOf(l, false), tick = row.querySelector('.tick')!
    if (was) {
      const f = was.querySelector('input')!
      was.querySelector('.tick')!.replaceWith(tick); was.querySelectorAll('.more').forEach((e) => e.remove()); if (!old) f.value = l.text
    } else {
      const f = document.createElement('input'), one = document.createElement('div')
      li.className = 'open'; one.className = 'one'; li.dataset['id'] = l.id
      f.value = l.text; f.maxLength = LONG; f.autocomplete = 'off'; f.enterKeyHint = 'done'
      f.onfocus = () => { const o = host.thing(l.on), now = o && linesOf(o).find((k) => k.id === l.id); if (o && now && !old) old = { l: now, before: o, field: f } }
      f.oninput = () => host.put(l.on, changed(l.id, { text: f.value }))
      f.onblur = () => { if (old?.field === f) { settle(); paint() } }
      f.onkeydown = (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); shut(); paint(true) } }
      one.append(tick, f, sign(icons.remove, words.remove, () => { shut(); change(l, GONE); paint(true) }, 'danger')); li.append(one)
    }
    li.querySelector('input')!.setAttribute('aria-label', words.lineWords)
    li.classList.toggle('done', ticked(l))
    const more = (cls: string, label: string, ...l: HTMLElement[]): void => { const d = document.createElement('div'); d.className = `more ${cls}`; d.setAttribute('role', 'group'); d.setAttribute('aria-label', label); d.append(...l); li.append(d) }
    if (month) { more('month', words.dueDay, ...monthOf(l, month)); return li }
    const now = new Date(), today = dayOfDate(now), next = dayOfDate(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)), give = (day: string | null): void => change(l, { day })
    const other = l.day && l.day !== today && l.day !== next ? l.day : null, home = host.thing(l.on)?.type
    const choose = other ? button(dayName(other), () => { month = other.slice(0, 7); paint(true) }, late(l) ? 'late' : '', true) : sign(icons.today, words.otherDay, () => { month = (l.day ?? today).slice(0, 7); paint(true) })
    if (other) choose.setAttribute('aria-label', `${words.otherDay}: ${dayName(other, true)}`)
    more('days', words.dueDay,
      ...(home === 'calendar' ? [(() => { const b = button('', () => change(l, { todo: !l.todo }), 'kind', l.todo); b.innerHTML = TICK; b.setAttribute('aria-label', words.todo); b.title = words.todo; return b })()] : []),
      button(words.today, () => give(today), '', l.day === today), button(words.tomorrow, () => give(next), '', l.day === next), choose,
      // one written on a calendar would not be anywhere without a day
      ...(l.day && home !== 'calendar' ? [sign(icons.close, words.noDay, () => give(null))] : []))
    const all = [...new Set([...host.people(l.on), ...l.who])], me = host.mine(l.on)
    if (host.people(l.on).length) more('people', words.whoIsOn, ...all.flatMap((id) => {
      const f = host.face(l.on, id), mine = me.includes(id)
      if (!f || (mine && id !== me[0])) return []
      const b = button('', () => host.known(() => host.revise(l.on, join(l, mine ? host.mine(l.on) : [id]))), '', mine ? isIn(l, me) : l.who.includes(id)), n = document.createElement('span')
      n.textContent = f.name || f.letter; b.append(circle(f), n); b.style.setProperty('--by', color(f.color))
      return [b]
    }))
    return li
  }

  /** A small month, in the same sheet: one tap and it has that day. */
  function monthOf(l: Line, m: string): HTMLElement[] {
    const y = +m.slice(0, 4), n = +m.slice(5) - 1, first = new Date(Date.UTC(y, n)), head = document.createElement('div'), grid = document.createElement('div'), name = document.createElement('b'), today = dayOfDate()
    const turn = (d: number) => () => { month = new Date(Date.UTC(y, n + d)).toISOString().slice(0, 7); paint(true) }
    const said = new Intl.DateTimeFormat(language.id, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(first), week = new Intl.DateTimeFormat(language.id, { weekday: 'narrow', timeZone: 'UTC' })
    name.textContent = said[0]!.toUpperCase() + said.slice(1); head.className = 'one'; grid.className = 'grid'
    const next = sign(icons.back, words.nextMonth, turn(1)); next.classList.add('next')
    head.append(sign(icons.back, words.monthBefore, turn(-1)), name, next, sign(icons.close, words.done, () => { month = null; paint(true) }))
    // 1 January 2024 was a Monday
    for (let i = 0; i < 7; i++) { const w = document.createElement('span'); w.textContent = week.format(Date.UTC(2024, 0, 1 + i)); w.setAttribute('aria-hidden', 'true'); grid.append(w) }
    for (let d = 1, days = new Date(Date.UTC(y, n + 1, 0)).getUTCDate(); d <= days; d++) {
      const day = `${m}-${String(d).padStart(2, '0')}`, b = button(String(d), () => { month = null; change(l, { day }); paint(true) }, day === today ? 'today' : '', l.day === day)
      b.setAttribute('aria-label', dayName(day, true)); if (d === 1) b.style.gridColumnStart = String((first.getUTCDay() + 6) % 7 + 1)
      grid.append(b)
    }
    return [head, grid]
  }

  /** Carried up or down: at once with a mouse, after holding it with a finger. With the keyboard, Alt and the arrows. What is done stays at the bottom. */
  function order(li: HTMLElement, b: HTMLElement, l: Line): void {
    const those = (): readonly Line[] => all().filter((k) => !ticked(k)), put = (to: number): void => { const k = those(), from = k.findIndex((k) => k.id === l.id); if (from >= 0 && to >= 0 && to < k.length) { const m = moved(k, from, to); if (m.size) host.together(m) } }
    b.addEventListener('keydown', (e) => {
      if (!e.altKey || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return
      e.preventDefault(); e.stopPropagation(); put(those().findIndex((k) => k.id === l.id) + (e.key === 'ArrowUp' ? -1 : 1)); paint(true)
    })
    pick(b, () => { li.classList.add('held') }, (_, y0) => {
      settle(); carrying = true; li.classList.add('held')
      const rows = [...list.children].filter((k): k is HTMLElement => k instanceof HTMLElement && !k.classList.contains('done')), from = rows.indexOf(li), at = rows.map((r) => r.offsetTop + r.offsetHeight / 2), tall = li.offsetHeight + 2, top = list.scrollTop
      let to = from
      const end = (): void => { carrying = false; for (const r of rows) { r.style.transform = ''; r.classList.remove('held') } }
      return {
        move(_, y) {
          const r = list.getBoundingClientRect()
          if (y < r.top + 24) list.scrollTop -= 8; else if (y > r.bottom - 24) list.scrollTop += 8
          const dy = y - y0 + list.scrollTop - top, mid = at[from]! + dy, half = li.offsetHeight / 2
          // it takes the place of another as soon as its edge is past the middle of it
          to = at.filter((m, i) => (i < from ? m < mid - half : i > from && m < mid + half)).length
          li.style.transform = `translateY(${dy}px)`
          rows.forEach((r, i) => { if (i !== from) r.style.transform = i > from && i <= to ? `translateY(${-tall}px)` : i < from && i >= to ? `translateY(${tall}px)` : '' })
        },
        drop() { end(); put(to); paint(true) },
        cancel() { end(); paint(true) },
      }
    })
    b.addEventListener('pointerup', () => { if (!carrying) li.classList.remove('held') }); b.addEventListener('pointercancel', () => { if (!carrying) li.classList.remove('held') })
  }
  const circle = (f: Face): HTMLElement => { const i = document.createElement('i'); i.textContent = f.letter; i.style.background = color(f.color); i.setAttribute('aria-hidden', 'true'); return i }
  function faces(l: readonly Face[]): HTMLElement {
    const s = document.createElement('span'); s.className = 'who'; s.setAttribute('role', 'img'); s.setAttribute('aria-label', l.map((f) => f.name || f.letter).join(', '))
    s.append(...l.slice(0, 4).map(circle)); if (l.length > 4) { const n = document.createElement('small'); n.textContent = `+${l.length - 4}`; s.append(n) }
    return s
  }

  function paint(anyway = false): void {
    if (!on || carrying) return
    const o = card()
    if (!o) return close()
    const l = all().filter((k) => k.id !== fresh?.id), locked = host.sealed(o.id), there = on.day ? marked(o, on.day) : [], mine = host.mine(o.id), day = on.day
    const them = there.flatMap((id) => host.face(o.id, id) ?? [])
    const opened = line && !locked ? l.find((k) => k.id === line!.id) : undefined, now = JSON.stringify([on, l, locked, there, them, dayTodo, o['title'], line, month, host.people(o.id).map((id) => host.face(o.id, id)), l.map((k) => [k.done, ...k.who].map((id) => id && host.face(k.on, id))), dayOfDate()])
    // buttons replaced under a finger lose the tap, and a field the keyboard
    if (!anyway && now === shown) return
    shown = now
    title.hidden = !day; name.hidden = !!day; free.hidden = !day || locked; form.hidden = false; field.hidden = locked; kind.hidden = locked || !day
    if (day) title.textContent = dayName(day, true); else if (document.activeElement !== name) name.value = typeof o['title'] === 'string' ? o['title'].slice(0, 60) : ''
    name.placeholder = words.todo; name.setAttribute('aria-label', words.listName); name.readOnly = locked
    free.textContent = words.imIn; free.setAttribute('aria-pressed', String(mine.some((id) => there.includes(id))))
    who.replaceChildren(...(them.length ? faces(them).children : [])); who.hidden = !them.length
    field.placeholder = words.write; field.setAttribute('aria-label', words.write); done.textContent = words.done
    kind.innerHTML = TICK; kind.setAttribute('aria-label', words.todo); kind.title = words.todo; kind.setAttribute('aria-pressed', String(asTodo()))
    box.setAttribute('aria-label', day ? dayName(day, true) : words.todo)
    box.style.setProperty('--me', color(host.face(o.id, mine[0])?.color)); box.classList.toggle('picking', !!opened && !!month)
    if (line && !opened) { old = null; line = month = null }
    // the one that is open stays where it is, with what one is writing in it: the others are put around it
    const at = list.scrollTop, had = document.activeElement?.closest('li')?.dataset['id'], part = document.activeElement?.classList[0], still = opened ? [...list.children].find((k): k is HTMLElement => k instanceof HTMLElement && k.classList.contains('open') && k.dataset['id'] === opened.id) ?? null : null
    for (const k of [...list.children]) if (k !== still) k.remove()
    const where = opened ? l.indexOf(opened) : l.length, before = l.slice(0, where).map((k) => rowOf(k, locked)), rest = l.slice(where + 1).map((k) => rowOf(k, locked))
    if (opened) { const li = openRow(opened, still); if (!still) list.append(li); li.before(...before); li.after(...rest) } else list.append(...before)
    list.hidden = !l.length; list.scrollTop = at
    // with the keyboard one goes on from where one was
    if (had && part && !box.contains(document.activeElement)) list.querySelector<HTMLElement>(`li[data-id="${CSS.escape(had)}"] .${CSS.escape(part)}`)?.focus({ preventScroll: true })
    place()
  }
  function close(): void {
    if (!on) return
    shut(); on = null; shown = ''; box.hidden = true
    if (box.contains(document.activeElement)) (document.activeElement as HTMLElement).blur()
    host.moved()
  }
  return {
    get on() { return on },
    open(id, day, now) {
      shut()
      on = { id, day }; box.hidden = false; field.value = ''; paint(true); list.scrollTop = 0
      if (now || !matchMedia('(pointer: coarse)').matches) field.focus({ preventScroll: true })
    },
    close, paint,
    escape() { if (month) { month = null; paint(true) } else if (line) { shut(); paint(true) } else close() },
    write() { field.focus() },
  }
}
const color = (c: string | undefined): string => (c && /^#[0-9a-f]{6}$/i.test(c) ? c : 'var(--hot)')
const TICK = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M8 12.200l2.800 2.900 5.200-6"/></svg>', DOT = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 12h6"/></svg>'
