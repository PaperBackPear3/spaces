import assert from 'node:assert/strict'
import { test } from 'node:test'
import './italian.ts'
import calendar from '../../src/content/calendar.ts'
import { after, byDay, changed, dayOfDate, fewer, GONE, isDay, isIn, join, late, linesOf, LONG, mark, marked, MOST, moved, ticked, type Line } from '../../src/content/lines.ts'
import todo from '../../src/content/todo.ts'
import { Clock, merge, newDoc, read, write, type Doc, type Json, type Obj } from '../../src/core/document.ts'
import { shorten } from '../../src/map/glimpse.ts'
import type { Env } from '../../src/ports/content.ts'

const card = (fields: Record<string, Json> = {}, type = 'todo', id = 'l'): Obj => ({ id, type, ...fields }) as Obj
const list = (...l: string[]): Obj => card(Object.assign({}, ...l.map((text, i) => changed(`l${i}`, { text, order: i + 1 }))))
const said = (o: Obj): string[] => linesOf(o).map((l) => l.text), one = (o: Obj, text: string): Line => linesOf(o).find((l) => l.text === text)!

test('lines: in order, and what is done after the rest', () => {
  const o = card({ ...changed('a', { text: 'pane', order: 2 }), ...changed('b', { text: 'latte', order: 1, done: 'anna' }), ...changed('c', { text: 'uova', order: 1 }), ...changed('d', { text: 'sale', order: 1 }) })
  assert.deepEqual(said(o), ['uova', 'sale', 'pane', 'latte'], 'two with the same number are always in the same order'); assert.equal(linesOf(o), linesOf(o), 'worked out once')
  assert.equal(after(linesOf(o)), 3); assert.equal(after([]), 1)
  // on a list it is something to do, on a calendar a note, unless it is said
  assert.equal(linesOf(card(changed('a', { text: 'x' }), 'calendar'))[0]!.todo, false); assert.equal(linesOf(card(changed('a', { text: 'x', todo: false })))[0]!.todo, false)
  assert.equal(ticked(linesOf(card(changed('a', { text: 'x', done: 'anna' }), 'calendar'))[0]!), false, 'a note is never done')
})

test('lines: taken away it is gone, and what somebody writes meanwhile brings it back whole', () => {
  const o = { ...list('pane'), ...changed('l0', { day: '2027-01-05' }) } as Obj
  assert.deepEqual(said({ ...o, ...changed('l0', GONE) } as Obj), []); assert.equal(linesOf({ ...o, ...changed('l0', GONE), ...changed('l0', { text: 'pane e latte' }) } as Obj)[0]!.day, '2027-01-05')
})

test('lines: a day that exists, and what is late', () => {
  for (const d of ['2027-01-05', '2028-02-29']) assert.equal(isDay(d), true, d)
  for (const d of ['2027-02-29', '2027-02-31', '2027-1-5', '2027-01-05T10:00', '', null, 5, {}, '9999-99-99', '<b>27-01-05']) assert.equal(isDay(d), false, String(d))
  assert.equal(dayOfDate(new Date(2027, 0, 5, 23, 59)), '2027-01-05', 'where one is, not in Greenwich'); assert.equal(dayOfDate(new Date(2027, 0, 5, 0, 1)), '2027-01-05')
  const at = (v: object, type = 'todo'): Line => linesOf(card(changed('a', { text: 'x', day: '2027-01-05', ...v }), type))[0]!
  assert.equal(late(at({}), '2027-01-06'), true); assert.equal(late(at({}), '2027-01-05'), false, 'there is still today'); assert.equal(late(at({ done: 'anna' }), '2027-01-06'), false); assert.equal(late(at({ day: null }), '2027-01-06'), false)
  assert.equal(late(at({}, 'calendar'), '2027-01-06'), false, 'what has been is not late')
})

test('lines: on the days of all the cards of a place, once each', () => {
  const l = card(changed('a', { text: 'pagare', day: '2027-01-05', order: 5 })), c = card({ ...changed('b', { text: 'cena', day: '2027-01-05', order: 1 }), ...changed('c', { text: 'treno', day: '2027-01-06' }) }, 'calendar', 'c'), n = card(changed('d', { text: 'no', day: '2027-01-05' }), 'note', 'n')
  const cards = [l, c, n].map((o) => ({ o })), m = byDay(cards)
  assert.deepEqual(m.get('2027-01-05')!.map((k) => [k.text, k.on]), [['cena', 'c'], ['pagare', 'l']], 'each says the card it is changed on'); assert.equal(m.size, 2); assert.equal(byDay(cards), m, 'worked out once')
})

test('lines: people, each a field of their own', () => {
  let o = list('pane'); const l = (): Line => linesOf(o)[0]!, put = (f: Record<string, Json>): void => { o = { ...o, ...f } as Obj }
  assert.deepEqual(join(l(), ['p-anna', 'old']), { 'with_l0_p-anna': true }); put(join(l(), ['p-anna', 'old'])); put(join(l(), ['p_bea_2']))
  assert.deepEqual(l().who, ['p-anna', 'p_bea_2'], 'an id may have any sign in it'); assert.equal(isIn(l(), ['p-anna']), true); assert.equal(isIn(l(), ['carlo']), false)
  put(join(l(), ['p-anna', 'old'])); assert.deepEqual(l().who, ['p_bea_2'])
  // put there when I had another name: asked again I am out, not in twice
  put({ with_l0_old: true }); assert.deepEqual(join(l(), ['p-anna', 'old']), { with_l0_old: false })
})

test('lines: to another place only that one changes, and when there is no number between, all of them', () => {
  const go = (o: Obj, from: number, to: number): Obj => ({ ...o, ...moved(linesOf(o), from, to).get('l') }) as Obj, o = list('a', 'b', 'c', 'd')
  for (let from = 0; from < 4; from++) for (let to = 0; to < 4; to++) {
    const want = ['a', 'b', 'c', 'd'], [k] = want.splice(from, 1); want.splice(to, 0, k!)
    assert.deepEqual(said(go(o, from, to)), want, `${from} ${to}`); assert.equal(Object.keys(moved(linesOf(o), from, to).get('l') ?? {}).length, from === to ? 0 : 1)
  }
  const same = card(Object.assign({}, ...['a', 'b', 'c'].map((t) => changed(t, { text: t, order: 1 })))); assert.deepEqual(said(go(same, 2, 1)), ['a', 'c', 'b']); assert.deepEqual(said(go(same, 0, 1)), ['b', 'a', 'c'])
  // so many times in the same place that the numbers end
  let k = o; for (let i = 0; i < 200; i++) { const was = said(k); k = go(k, 2, 1); assert.deepEqual(said(k), [was[0], was[2], was[1], was[3]], String(i)) }
  // on a day the lines may be on more than one card
  const two = byDay([card(changed('a', { text: 'a', day: '2027-01-05', order: 1 })), card(changed('b', { text: 'b', day: '2027-01-05', order: 1 }), 'calendar', 'c')].map((o) => ({ o }))).get('2027-01-05')!
  assert.deepEqual([...moved(two, 1, 0).keys()], [two[1]!.on]); assert.deepEqual([...moved([...two, { ...two[0]!, id: 'z' }], 2, 1).keys()].sort(), ['c', 'l'])
})

test('lines: two people at once lose nothing', () => {
  // all in the same moment; a device writes after all that it has read, as the store does
  const clock = (by: string, d: Doc): Clock => { const c = new Clock(by, () => 1e12); for (const f of Object.values(d.objects)) for (const [, stamp] of Object.values(f)) c.seen(stamp); return c }
  const start = newDoc('d'); write(start, clock('anna', start), 'l', { type: 'todo', ...changed('a', { text: 'pane', order: 1 }), ...changed('b', { text: 'latte', order: 2 }), ...changed('c', { text: 'uova', order: 3 }) })
  const both = (anna: (o: Obj) => Record<string, Json>, bea: (o: Obj) => Record<string, Json>): Obj => {
    const a: Doc = structuredClone(start), b: Doc = structuredClone(start)
    write(a, clock('anna', a), 'l', anna(read(a, 'l')!)); write(b, clock('bea', b), 'l', bea(read(b, 'l')!))
    const one = structuredClone(a), two = structuredClone(b); merge(one, b); merge(two, a); assert.deepEqual(linesOf(read(one, 'l')!), linesOf(read(two, 'l')!), 'both see the same')
    return read(one, 'l')!
  }
  assert.deepEqual(one(both((o) => join(one(o, 'pane'), ['anna']), (o) => join(one(o, 'pane'), ['bea'])), 'pane').who, ['anna', 'bea'], 'they join the same one')
  { const l = one(both((o) => join(one(o, 'pane'), ['bea']), () => changed('a', { done: 'bea' })), 'pane'); assert.deepEqual([l.who, l.done], [['bea'], 'bea'], 'one gives it while the other ticks it') }
  { const l = linesOf(both(() => changed('a', { day: '2027-01-05' }), () => changed('a', { text: 'pane nero' }))).find((l) => l.id === 'a')!; assert.deepEqual([l.text, l.day], ['pane nero', '2027-01-05'], 'one changes the day while the other writes') }
  assert.deepEqual(said(both((o) => moved(linesOf(o), 2, 0).get('l')!, () => changed('z', { text: 'sale', order: 4 }))), ['uova', 'pane', 'latte', 'sale'], 'one moves while the other adds')
  assert.deepEqual(said(both((o) => moved(linesOf(o), 2, 0).get('l')!, (o) => moved(linesOf(o), 0, 1).get('l')!)), ['uova', 'latte', 'pane'], 'they move two different ones')
  assert.equal(linesOf(both(() => changed('y', { text: 'riso', order: 4 }), () => changed('z', { text: 'sale', order: 4 }))).length, 5, 'they write at the same moment')
})

test('lines: whatever is written by others stops nothing', () => {
  const o = card({ line_a: 'x'.repeat(1e6), day_a: '2027-02-31', order_a: 'first', todo_a: 'yes', done_a: { by: 'anna' }, line_b: 7, line_c: null, 'line_a_b': 'no', 'line_<b>': 'no', line_: 'no', ['line_' + 'z'.repeat(99)]: 'no', with_a: true, with_a_: true, 'with_a_with space': true, with_a_bea: 'yes', with_a_carlo: true, order_c: Infinity } as unknown as Record<string, Json>), l = linesOf(o)
  assert.equal(l.length, 1); assert.equal(l[0]!.text.length, LONG); assert.deepEqual({ ...l[0], text: '' }, { id: 'a', on: 'l', text: '', todo: true, done: null, day: null, order: 0, who: ['carlo'] })
  const many = card(Object.assign({}, ...Array.from({ length: 5000 }, (_, i) => ({ ...changed(`k${i}`, { text: `riga ${i}`, order: i, day: '2027-01-05' }), ...Object.fromEntries(Array.from({ length: i ? 0 : 3000 }, (_, j) => [`with_k0_p${j}`, true])) })))), t = performance.now()
  assert.equal(linesOf(many).length, MOST); assert.ok(linesOf(many)[0]!.who.length <= 50); assert.equal(byDay([{ o: many }]).get('2027-01-05')!.length, MOST); assert.ok(performance.now() - t < 500, `${performance.now() - t} ms`)
})

test('lines: my mark on the whole day is another thing', () => {
  const o = card({ ...changed('a', { text: 'cena', day: '2027-01-05' }), with_a_anna: true }, 'calendar')
  assert.deepEqual(marked(o, '2027-01-05'), []); assert.deepEqual(mark(o, '2027-01-05', ['anna']), { 'd_2027-01-05_anna': true }); assert.deepEqual(linesOf({ ...o, 'd_2027-01-05_bea': true } as Obj)[0]!.who, ['anna'])
})

test('lines: from outside, a few of them and never a long wait', () => {
  const full = card({ title: 'Spesa', x: 1, y: 2, w: 3, ...Object.assign({}, ...Array.from({ length: MOST }, (_, i) => ({ ...changed(`k${i}`, { text: `una riga con qualche parola ${i}`, order: i, day: '2027-01-05' }), [`with_k${i}_p-anna`]: true }))) })
  const t = performance.now(), l = shorten(todo.brief(full)), spent = performance.now() - t
  assert.deepEqual(said(l).slice(0, 3), said(full).slice(0, 3)); assert.ok(JSON.stringify(l).length < 2400); assert.equal(l['title'], 'Spesa'); assert.ok(spent < 500, `${spent} ms: it takes 5, and seconds when all of them are cut one by one`)
  assert.deepEqual(linesOf(l)[0]!.who, ['p-anna'])
  const c = calendar.brief({ ...full, type: 'calendar', month: '2027-01', 'd_2027-01-09_bea': true, 'd_2027-02-09_bea': true } as Obj)
  assert.equal(linesOf(c).length, 1, 'one for each day is enough'); assert.equal(c['d_2027-01-09_bea'], true); assert.equal('d_2027-02-09_bea' in c, false)
  assert.deepEqual(fewer(full, () => [], 9)['title'], 'Spesa')
})

/** A fake canvas that says what was written on it, and in which colours. */
function draw(o: Obj, w: number, env: Partial<Env> = {}, small = false) {
  const texts: string[] = [], fills: string[] = [], c = { fillStyle: '', strokeStyle: '', font: '', globalAlpha: 1, beginPath() {}, moveTo() {}, lineTo() {}, closePath() {}, arc(...n: number[]) { assert.ok(n.every(Number.isFinite)) }, roundRect(...n: number[]) { assert.ok(n.every(Number.isFinite)) }, stroke() {}, fill() { fills.push(this.fillStyle) }, fillText(s: string) { texts.push(s) }, measureText: (s: string) => ({ width: s.length * parseFloat(/([\d.]+)px/.exec(c.font)![1]!) * .5 }) }
  const e = { mine: () => ['anna'], face: () => undefined, beside: () => [{ o }], opened: () => null, theme: { palette: { ink: 'ink', muted: 'muted', paper: 'paper', line: 'line', players: ['late', 'second'], highlight: 'highlight', chosen: 'chosen' }, titleFont: 'a', textFont: `b${Object.keys(env).length}`, card: { round: .06, shadow: 'shadow' } }, ...env } as unknown as Env
  const K = o.type === 'todo' ? todo : calendar; if (small) todo.glimpse(c as unknown as CanvasRenderingContext2D, o, w, e); else K.draw(c as unknown as CanvasRenderingContext2D, o, w, e)
  return { texts, fills }
}
const FACES: Partial<Env> = { face: (_, who) => ({ anna: { letter: 'A', color: 'of anna', name: 'Anna' }, bea: { letter: 'B', color: 'of bea', name: 'Bea' } })[who] ?? { letter: '?', color: 'grey', name: '' } }

test('to do: the card says who, by when, what is late and what is mine', () => {
  const o = { ...list('pane', 'latte', 'uova'), ...changed('l0', { day: '2020-01-05' }), with_l1_anna: true, with_l1_bea: true, ...changed('l2', { done: 'bea' }) } as Obj
  const alone = draw(o, 300); assert.ok(alone.texts.includes('5 gen')); assert.ok(alone.fills.includes('late')); assert.equal(alone.texts.some((t) => t === 'A' || t === 'B'), false, 'where one is alone nobody is told'); assert.equal(alone.fills.includes('of anna'), false)
  const { texts, fills } = draw(o, 300, FACES); assert.equal(texts.filter((t) => t === 'A').length, 1); assert.equal(texts.filter((t) => t === 'B').length, 2, 'on the one they do, and on the one they have done'); assert.equal(fills.filter((f) => f === 'of anna').length, 2, 'my face, and my colour behind the line')
  assert.equal(draw({ ...o, ...changed('l0', { done: 'bea' }) } as Obj, 300).fills.filter((f) => f === 'late').length, 2, 'only the ticks: done, it is not late')
  for (const w of [8, 30, 45, 120, 900]) { draw(o, w, FACES); draw(o, w, FACES, true) }
  assert.ok(draw(o, 60, FACES, true).texts[0]!.startsWith('pane')); draw(list(), 60, FACES, true); draw(list(), 300)
  assert.ok(draw(list(...Array.from({ length: 40 }, (_, i) => `r${i}`)), 300).texts.includes('+27'))
})

test('days: the month says what is on each day, and from close the first words', () => {
  const o = card({ month: '2020-01', ...changed('a', { text: 'treno', day: '2020-01-05', todo: false }), ...changed('b', { text: 'biglietti per tutti quanti', day: '2020-01-05', todo: true, order: 1 }), ...changed('c', { text: 'fatto', day: '2020-01-07', todo: true, done: 'anna' }), ...changed('d', { text: 'altro mese', day: '2020-02-07' }) }, 'calendar', 'c')
  const far = draw(o, 300); assert.equal(far.texts.includes('treno'), false); assert.equal(far.fills.filter((f) => f === 'late').length, 1); assert.equal(far.fills.filter((f) => f === 'line').length, 1, 'all done: pale')
  const close = draw(o, 700); assert.ok(close.texts.includes('treno')); assert.ok(close.texts.some((t) => /^bigl.*…$/.test(t))); assert.equal(close.texts.includes('altro mese'), false)
  const busy = draw(card({ month: '2020-01', ...Object.assign({}, ...Array.from({ length: 9 }, (_, i) => changed(`k${i}`, { text: `r${i}`, day: '2020-01-05', order: i }))) }, 'calendar', 'c'), 700); assert.ok(busy.texts.includes('r1')); assert.ok(busy.texts.includes('+7')); assert.equal(busy.texts.includes('r2'), false)
  const mine = { ...o, with_a_anna: true } as Obj; assert.ok(draw(mine, 700, FACES).fills.includes('of anna')); assert.equal(draw(o, 700, FACES).fills.includes('of anna'), false)
  assert.equal(calendar.describe(o), 'Calendario, Gennaio 2020: nessun giorno segnato. 5 gen: treno, 5 gen: biglietti per tutti quanti, 7 gen: fatto')
})
