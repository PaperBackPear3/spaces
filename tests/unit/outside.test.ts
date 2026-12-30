import assert from 'node:assert/strict'
import { test } from 'node:test'
import './italian.ts'
import calendar from '../../src/content/calendar.ts'
import { gameCard } from '../../src/content/game-card.ts'
import { changed, dayOfDate } from '../../src/content/lines.ts'
import todo from '../../src/content/todo.ts'
import { Clock, newDoc, write, type Doc, type Json, type Obj } from '../../src/core/document.ts'
import { Registry } from '../../src/core/registry.ts'
import { Store } from '../../src/core/store.ts'
import tictactoe from '../../src/games/tictactoe.ts'
import { all, build, MAP } from '../../src/map/scene.ts'
import { collect, forMe, Kept, LONG, MOST, pressing, sections, whenIs, type Noted, type Row } from '../../src/map/outside.ts'
import type { Content, Env, Outside } from '../../src/ports/content.ts'
import type { Game } from '../../src/ports/game.ts'
import { memory } from '../../src/storage/memory.ts'

type Fields = Record<string, Json>
const env = { mine: () => ['me', 'old'] } as unknown as Env, T = '2027-01-05', card = (type: string, f: Fields): Obj => ({ id: 'l', type, ...f }) as Obj
const games = new Registry<Game>('games').add({ id: 'tictactoe', load: async () => tictactoe as Game }), game = gameCard(games, () => {}, () => 2)
const KINDS: Record<string, Content> = { todo, calendar, game }
const of = async (type: string): Promise<Content | undefined> => KINDS[type], say = (c: Content, o: Obj) => c.outside!(o, env)
const noted = (it: Partial<Outside>, more: Partial<Row> = {}): Row => ({ card: 'c', in: 's', name: 'Uno', color: '#b3def5', doc: 's', mine: true, counts: true, locked: false, it: { id: 'a', text: 'x', ...it }, ...more })
/** The spaces as the map builds them from their documents. */
async function scene(...docs: Record<string, Fields>[]) {
  const map = newDoc(MAP), clock = new Clock('test'), l: Doc[] = docs.map((objects, i) => { const d = newDoc(`s${i}`); write(d, clock, d.id, { type: 'space', name: `Spazio ${i}`, color: '#b3def5' }); for (const [id, f] of Object.entries(objects)) write(d, clock, id, f); write(map, clock, d.id, { type: 'place', x: i, y: 0, r: 100 }); return d })
  const store = new Store(memory([map, ...l].map((doc) => ({ doc, people: [] }))), new Clock('here')); await store.open(MAP); await store.loadAll()
  return build(store, ['#b3def5'])
}

test('outside: a list and a calendar say what is still to do or to come', async () => {
  const l = { ...changed('a', { text: 'pane', day: '2027-01-05' }), with_a_bea: true, ...changed('b', { text: 'latte', done: 'me' }), ...changed('c', { text: 'sale' }), ...changed('d', { text: '   ' }) }
  assert.deepEqual(await todo.outside(card('todo', l)), [{ id: 'c', text: 'sale', todo: true }, { id: 'a', text: 'pane', todo: true, day: '2027-01-05', who: ['bea'] }].sort((a, b) => (a.id < b.id ? -1 : 1)))
  assert.deepEqual(await calendar.outside(card('calendar', changed('a', { text: 'treno', day: '2027-01-05' }))), [{ id: 'a', text: 'treno', day: '2027-01-05' }], 'on a day it is a note: there is nothing to tick')
  const o = card('todo', l); assert.deepEqual(todo.settle(o, 'a', env), changed('a', { done: 'me' })); assert.deepEqual(todo.settle(o, 'b', env), changed('b', { done: null }), 'and back'); assert.equal(todo.settle(o, 'nothing', env), undefined)
  assert.equal(calendar.settle(card('calendar', changed('a', { text: 'treno', day: '2027-01-05' })), 'a', env), undefined)
})

test('outside: a game only when somebody has moved and it waits for me', async () => {
  const g = (f: Fields) => game.outside!(card('game', { game: 'tictactoe', ...f }), env), mine = [{ id: 'turn', text: 'Tocca a te: Gioco', who: ['me'] }]
  const is = async (f: Fields): Promise<boolean> => { const l = await g(f); if (l.length) assert.deepEqual([l[0]!.id, l[0]!.who], [mine[0]!.id, mine[0]!.who]); return l.length === 1 }
  assert.equal(await is({}), false, 'nobody has begun'); assert.equal(await is({ m0_0: 0, s0_0: 'bea' }), true); assert.equal(await is({ m0_0: 0, s0_0: 'me' }), false, 'I have moved'); assert.equal(await is({ m0_0: 0, s0_0: 'bea', m0_1: 4, s0_1: 'old' }), false)
  assert.equal(await is({ m0_0: 0, s0_0: 'bea', m0_1: 4, s0_1: 'old', m0_2: 1 }), true, 'known by another name'); assert.equal(await is({ m0_0: 0, s0_0: 'bea', m0_1: 3, s0_1: 'me', m0_2: 1, m0_3: 4, m0_4: 2 }), false, 'it is over')
  assert.equal(await is({ m0_0: 0, s0_0: 'bea', m0_1: 4, s0_1: 'carlo', m0_2: 1 }), false, 'between two others'); assert.equal(await is({ game: 'nothing', m0_0: 0, s0_0: 'bea' }), false)
})

test('outside: from every place, with what is inside it, and never the key of a space', async () => {
  const line = (text: string) => changed('a', { text }), root = await scene({
    list: { type: 'todo', parent: 's0', ...line('fuori') }, inner: { type: 'space', parent: 's0', name: 'Dentro', color: '#ffe59a' }, deep: { type: 'todo', parent: 'inner', ...line('dentro') }, note: { type: 'note', parent: 's0', text: 'una nota' }, odd: { type: 'from a newer app', parent: 's0', ...line('no') },
    // things that are not on the map have no parent: nobody draws them, and nobody tells them here
    lock: { type: 'todo', key: 'a-very-secret-key', ...line('a-very-secret-key') }, person_bea: { name: 'Bea', ...line('no') }, lost: { type: 'todo', parent: 'gone', ...line('no') }, bin: { type: 'todo', parent: 's0', _deleted: true, ...line('no') },
  }), l = await collect(all(root.spaces[0]!), of, say, T)
  assert.deepEqual(l.map((n) => [n.it.text, n.card, n.in, n.name, n.color]), [['fuori', 'list', 's0', 'Spazio 0', '#b3def5'], ['dentro', 'deep', 'inner', 'Dentro', '#ffe59a']])
  const k = new Kept(); k.set('s0', l, '1'); assert.ok(!k.save().includes('secret'))
})

test('outside: whatever is written by others stops nothing', async () => {
  const root = await scene({ bad: { type: 'odd', parent: 's0' }, worse: { type: 'broken', parent: 's0' }, good: { type: 'todo', parent: 's0', ...changed('a', { text: 'pane' }) } }), long = 'x'.repeat(1e6), was = console.error, said: unknown[] = []
  const odd = { outside: () => [null, 7, { id: 'a' }, { id: 5, text: 'a' }, { id: 'a', text: '' }, { id: 'b', text: `<b>${long}`, day: 'tomorrow', who: 'bea', todo: 'yes' }, { id: 'c', text: 'riga\n\n  sola', day: '2027-01-05', who: ['bea', 7, null], todo: true }] } as unknown as Content, broken = { outside: () => { throw new Error('no') } } as unknown as Content
  console.error = (...a) => said.push(a); let l: Noted[]
  try { l = await collect(all(root.spaces[0]!), async (t) => (t === 'odd' ? odd : t === 'broken' ? broken : KINDS[t]), say, T) } finally { console.error = was }
  assert.deepEqual(l.map((n) => ({ ...n.it, text: n.it.text.slice(0, 5) })), [{ id: 'b', text: '<b>xx' }, { id: 'c', text: 'riga ', day: '2027-01-05', todo: true, who: ['bea'] }, { id: 'a', text: 'pane', todo: true }]); assert.equal(l[0]!.it.text.length, LONG); assert.equal(said.length, 1)
  const many = await scene(Object.fromEntries(Array.from({ length: 30 }, (_, i) => [`t${i}`, { type: 'todo', parent: 's0', ...Object.assign({}, ...Array.from({ length: 200 }, (_, j) => changed(`k${j}`, { text: `riga ${j}`, order: j, ...(i === 29 && { day: '2027-01-05' }) }))) }]))), t = performance.now(), m = await collect(all(many.spaces[0]!), of, say, T)
  assert.equal(m.length, MOST); assert.equal(m.filter((n) => n.it.day).length, 200, 'those with a day come before'); assert.ok(performance.now() - t < 1000)
})

test('outside: in the order in which it matters', () => {
  const rows = [noted({ id: 'a' }), noted({ id: 'b', day: '2027-01-09' }), noted({ id: 'c', day: '2027-01-03', todo: true }), noted({ id: 'd', day: '2027-01-01', todo: true }), noted({ id: 'e', day: T }), noted({ id: 'f', day: '2027-01-06', todo: true }), noted({ id: 'g', day: '2027-01-02' })]
  assert.deepEqual(sections(rows, T).map(([w, l]) => [w, l.map((r) => r.it.id).join('')]), [['late', 'dc'], ['today', 'e'], ['soon', 'fb'], ['someday', 'a']]); assert.equal(whenIs(rows[6]!, T), null, 'a day that has gone, with nothing to do, is over'); assert.deepEqual(sections([], T), [])
  const n = [noted({ day: T, todo: true }), noted({ day: '2027-01-01', todo: true }), noted({ day: T }), noted({ todo: true }), noted({ day: T, todo: true }, { counts: false }), noted({ day: '2027-01-06', todo: true })]; assert.equal(pressing(n, T), 2)
  const is = (who: string[] | undefined, alone: boolean, locked = false) => { const f = forMe({ id: 'a', text: 'x', ...(who && { who }) }, [undefined, 'me', 'old'], alone, locked); return [f.mine, f.counts] }
  assert.deepEqual(is(undefined, true), [true, true]); assert.deepEqual(is(undefined, false), [true, false], 'of nobody, among others: to be seen, but it does not wait for me'); assert.deepEqual(is(['old'], false), [true, true]); assert.deepEqual(is(['bea'], true), [false, false])
  assert.deepEqual(is(undefined, true, true), [false, false], 'only looked at'); assert.deepEqual(is(['me'], false, true), [true, false])
})

test('outside: what is over is not kept, however long a calendar has been there', async () => {
  const root = await scene({ c: { type: 'calendar', parent: 's0', ...Object.assign({}, ...Array.from({ length: 900 }, (_, i) => changed(`k${i}`, { text: `giorno ${i}`, day: dayOfDate(new Date(2027, 0, 5 - i)) })), changed('next', { text: 'treno', day: '2027-01-09' }), changed('late', { text: 'bollette', day: '2026-01-09', todo: true })) } })
  assert.deepEqual((await collect(all(root.spaces[0]!), of, say, T)).map((n) => n.it.text).sort(), ['bollette', 'giorno 0', 'treno'])
})

test('outside: on a calendar one gets to the day, on its month', () => {
  const o = card('calendar', { month: '2026-03', ...changed('a', { text: 'treno', day: '2027-01-05' }) }), opened: unknown[] = [], here = { open: (...a: unknown[]) => opened.push(a) } as unknown as Env
  calendar.reveal(o, 'gone', here); assert.deepEqual(opened, []); assert.match(calendar.describe(o), /Marzo 2026/)
  calendar.reveal(o, 'a', here); assert.deepEqual(opened, [['l', '2027-01-05']]); assert.match(calendar.describe(o), /Gennaio 2027/); assert.equal(o['month'], '2026-03', 'nothing is written'); assert.match(calendar.describe({ ...o, month: '2026-04' } as Obj), /Aprile 2026/, 'until somebody turns the page')
})

test('outside: kept aside, and good again at the next opening', () => {
  const k = new Kept(), n: Noted = { card: 'c', in: 's', name: 'Uno', color: '#b3def5', it: { id: 'a', text: 'pane', todo: true } }
  assert.equal(k.has('s'), false); assert.equal(k.set('s', [n], '1'), true); assert.equal(k.set('s', [n], '2'), false, 'nothing new to write'); assert.equal(k.from('s'), '2'); assert.equal(k.set('empty', [], '1'), true, 'one with nothing to say is not read again either')
  const next = new Kept(); next.load(k.save()); assert.deepEqual(next.of('s'), [n]); assert.equal(next.has('empty'), true); assert.notEqual(next.from('s'), '2', 'when it is read it is asked again')
  assert.equal(next.only(new Set(['empty'])), true); assert.deepEqual(next.of('s'), []); assert.equal(next.only(new Set(['empty'])), false)
  const bad = new Kept(); bad.load(JSON.stringify({ s: [null, 5, { it: null }, { ...n, color: 'red;}' }], t: 'no' })); assert.deepEqual(bad.of('s'), [{ ...n, color: '#ffffff' }]); assert.equal(bad.has('t'), false); assert.throws(() => bad.load('{'))
})
