import type { Example } from '../ports/language.ts'
import type { StorageProvider } from '../ports/storage.ts'
import { Clock, newDoc, write, type Doc, type Json } from '../core/document.ts'
import { dayOfDate } from '../content/lines.ts'
import { DUMP, MAP } from '../map/scene.ts'
import { memory } from './memory.ts'

type Values = Record<string, Json>
const note = (x: number, y: number, w: number, text: string, bg = 0): Values => ({ type: 'note', x, y, w, text, bg })
const link = (x: number, y: number, w: number, text: string): Values => ({ type: 'link', x, y, w, text, url: 'https://example.com' })

/** An invented map, to try the app and to test it, written in the language in use when it opens. Nothing here is saved. */
export function demo(e: Example): StorageProvider {
  const clock = new Clock('demo', () => 1), map = newDoc(MAP), docs: { doc: Doc; people: { id: string; name: string; me?: boolean }[] }[] = []
  let n = 0
  const id = () => `demo${++n}`
  const fill = (doc: Doc, parent: string, things: Values[]) => { for (const t of things) write(doc, clock, id(), { ...t, parent }) }
  const space = (name: string, x: number, y: number, r: number, color: string, others: number, things: Values[], inner: [string, number, number, number, string, Values[]][] = []) => {
    const me = id(), doc = newDoc(me)
    write(doc, clock, me, { type: 'space', name, color })
    write(map, clock, me, { type: 'place', x, y, r })
    fill(doc, me, things)
    for (const [name, x, y, r, color, t] of inner) { const k = id(); write(doc, clock, k, { type: 'space', parent: me, name, x, y, r, color }); fill(doc, k, t) }
    docs.push({ doc, people: [e.you, 'Marco', 'Giulia', 'Luca'].slice(0, others + 1).map((name, i) => ({ id: `p${i}`, name, ...(!i && { me: true }) })) })
  }
  const { withMarco: m, christmas, holiday: h, recipes, city, mess, dump } = e
  space(m.name, -215, -175, 175, '#ffb9b0', 1, [
    { type: 'game', game: 'tictactoe', x: 0.02, y: 0.26, w: 0.3 }, note(0.42, 0.18, 0.28, m.joke, 1),
  ], [
    [m.music, -0.4, -0.24, 0.22, '#bccbf7', [note(-0.3, -0.1, 0.34, m.records), link(0.25, -0.15, 0.4, m.playlist)]],
    [m.films, 0.42, -0.26, 0.23, '#b4e6d0', [note(-0.1, 0, 0.4, m.rule, 1)]],
  ])
  space(christmas.name, 165, -215, 165, '#b3def5', 0, [note(-0.36, 0.16, 0.3, christmas.handmade, 1), link(0.1, -0.1, 0.32, christmas.paper)])
  space(h.name, -30, 110, 170, '#ffe59a', 3, [
    note(0.02, 0.24, 0.27, h.beach, 2), note(0.4, 0.18, 0.27, h.cream), { type: 'calendar', x: -0.36, y: 0.22, w: 0.34 },
  ], [
    [h.sleep, -0.33, -0.3, 0.24, '#ffcfae', [link(-0.24, -0.12, 0.4, h.house), note(0.2, 0.2, 0.34, h.vote, 1)]],
    [h.route, 0.34, -0.27, 0.24, '#b4e6d0', [note(-0.3, -0.08, 0.32, h.day1), note(0.12, 0.12, 0.32, h.day2, 2)]],
  ])
  space(recipes.name, 300, 95, 150, '#d3e8ae', 1, [note(-0.3, 0.1, 0.34, recipes.pasta), link(0.3, 0.06, 0.34, recipes.bread)], [[recipes.sweets, 0, -0.4, 0.24, '#fbc2dc', [note(0, 0, 0.4, recipes.tiramisu, 1)]]])
  space(city.name, -350, 170, 140, '#d6c6f6', 0, [note(-0.2, -0.1, 0.4, city.lamp)])
  space(mess.name, -170, 420, 130, '#fbc2dc', 1, [note(-0.3, -0.14, 0.32, mess.lol, 1), note(0.3, 0.14, 0.32, mess.bulbs)])
  // what has a day is always around today. With names of their own: the others keep theirs, and so their shapes
  const day = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return dayOfDate(d) }
  const lines = (l: readonly (readonly [text: string, day?: number, todo?: boolean, ...who: string[]])[]): Values => Object.fromEntries(l.flatMap(([text, n, todo, ...who], i): [string, Json][] => [[`line_l${i}`, text], [`order_l${i}`, i + 1], ...(n === undefined ? [] : [[`day_l${i}`, day(n)] as [string, Json]]), ...(todo === undefined ? [] : [[`todo_l${i}`, todo] as [string, Json]]), ...who.map((p): [string, Json] => [`with_l${i}_${p}`, true])]))
  const more = (name: string, i: number, v: Values) => { const { doc } = docs.find((d) => d.doc.objects[d.doc.id]!['name']![0] === name)!; write(doc, clock, `more${i}`, { parent: doc.id, ...v }) }
  const calendar = docs.flatMap(({ doc }) => Object.keys(doc.objects).filter((k) => doc.objects[k]!['type']![0] === 'calendar').map((k) => [doc, k] as const))[0]!
  write(calendar[0], clock, calendar[1], lines([[h.deposit, 0, true, 'p0'], [h.ferry, 4, false, 'p0', 'p1', 'p2', 'p3'], [h.dinner, 6, false]]))
  more(recipes.name, 1, { type: 'todo', x: -0.12, y: 0.52, w: 0.36, title: recipes.shopping, ...lines([[recipes.flour, 1, true, 'p0'], [recipes.cheese, 2, true, 'p1']]) })
  more(city.name, 2, { type: 'todo', x: 0.3, y: 0.24, w: 0.4, title: city.book, ...lines([[city.reread, -1], [city.title, 0], [city.reader]]) })
  more(mess.name, 3, { type: 'game', game: 'connect4', x: -0.16, y: 0.5, w: 0.32, m0_0: 3, s0_0: 'p1' })
  fill(map, DUMP, [note(0, 0, 1, dump.rain), note(0, 0, 1, dump.dentist, 2)])
  return memory([{ doc: map, people: [{ id: 'p0', name: e.you, me: true }] }, ...docs])
}
