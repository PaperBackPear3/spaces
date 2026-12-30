import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import { Clock, KEPT_DAYS, compact, newDoc, write, type Doc } from '../../src/core/document.ts'
import { Store } from '../../src/core/store.ts'
import type { Pace, StorageProvider } from '../../src/ports/storage.ts'
import { memory } from '../../src/storage/memory.ts'
import { drive } from '../../src/storage/drive/index.ts'
import { CONFIG, FakeBrowser, FakeDrive } from './fake-drive.ts'
import './italian.ts'

const PACE: Pace = { rest: 5_000, longest: 15_000, look: 15_000, all: 180_000 }
const settle = async () => { for (let i = 0; i < 20; i++) await new Promise((r) => setImmediate(r)) }
const texts = (d: Doc | undefined) => Object.values(d?.objects ?? {}).map((f) => f['text']?.[0]).filter(Boolean).sort()

/** A far storage that says how often it is asked, and refuses when told to. */
function far(extra: Partial<StorageProvider> = {}) {
  const m = memory(), log: string[] = [], state = { down: false }
  const count = <A extends unknown[], R>(name: string, f: (...a: A) => Promise<R>) => (...a: A): Promise<R> => { log.push(typeof a[0] === 'string' ? `${name} ${a[0]}` : name); return state.down ? Promise.reject(new Error('busy')) : f(...a) }
  const s: StorageProvider = { ...m, pace: PACE, list: count('list', m.list), read: count('read', m.read), version: count('version', m.version!), write: count('write', m.write), ...extra }
  return { s, m, log, state, take: () => log.splice(0) }
}
function time(t: TestContext) {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: Date.parse('2027-01-01T10:00:00Z') })
  return async (ms: number, step = 100) => { for (let i = 0; i < ms; i += step) { t.mock.timers.tick(step); await settle() } }
}
async function device(s: StorageProvider, author = 'a', near = memory()) {
  const d = new Store(near, new Clock(author)); d.onError = () => {}
  await d.open(); d.connect(s); await d.sync()
  return d
}
/** The clock of the app: it asks every five seconds whether it is time. */
const live = async (pass: (ms: number, step?: number) => Promise<void>, d: Store, id: string | null, ms: number) => { for (let i = 0; i < ms; i += 5_000) { await pass(5_000, 5_000); void d.pulse(id); await settle() } }

test('writing for a minute: saved here all the time, sent a few times, and soon after the last word', async (t) => {
  const pass = time(t), f = far(), near = memory(), d = await device(f.s, 'a', near); f.take()
  // a word every half second
  for (let i = 0; i < 120; i++) { d.change('s', 'n', { type: 'note', text: `parola ${i}` }); await pass(500); assert.deepEqual(texts((await near.read('s'))?.doc), [`parola ${i}`], 'on the device at once') }
  const sent = f.take().filter((l) => l === 'write').length
  assert.ok(sent >= 3 && sent <= 5, `${sent} times in a minute`)
  assert.equal(d.pending, true)
  await pass(5_500)
  assert.deepEqual(texts((await f.m.read('s'))?.doc), ['parola 119']); assert.equal(d.pending, false); assert.equal(d.aligned('s'), true)
})

test('leaving sends at once', async (t) => {
  time(t); const f = far(), d = await device(f.s)
  d.change('s', 'n', { type: 'note', text: 'ciao' }); await d.flush()
  assert.deepEqual(texts((await f.m.read('s'))?.doc), ['ciao'])
})

test('nothing is downloaded before sending, when nobody else has written', async (t) => {
  const pass = time(t), f = far(), d = await device(f.s)
  d.change('s', 'n', { type: 'note', text: 'uno' }); await pass(6_000); f.take()
  d.change('s', 'n', { text: 'due' }); await pass(6_000)
  assert.deepEqual(f.take(), ['version s', 'write'])
})

test('somebody wrote meanwhile: both changes are there, and nothing is lost', async (t) => {
  const pass = time(t), f = far(), a = await device(f.s, 'a'), b = await device(f.s, 'b')
  a.change('s', 'x', { type: 'note', text: 'di a' }); await a.flush(); await b.sync()
  b.change('s', 'y', { type: 'note', text: 'di b' }); await b.flush(); f.take()
  a.change('s', 'z', { type: 'note', text: 'ancora a' }); await pass(6_000)
  assert.ok(f.take().includes('read s'))
  assert.deepEqual(texts((await f.m.read('s'))?.doc), ['ancora a', 'di a', 'di b']); assert.deepEqual(texts(a.doc('s')), ['ancora a', 'di a', 'di b'])
})

test('a refused save stays pending, and leaves by itself when the storage is well again', async (t) => {
  const pass = time(t), f = far(), d = await device(f.s)
  f.state.down = true
  d.change('s', 'n', { type: 'note', text: 'ciao' }); await pass(6_000)
  assert.equal(d.pending, true); assert.notEqual(d.syncState.error, null)
  f.state.down = false; await live(pass, d, 's', 60_000)
  assert.equal(d.pending, false); assert.equal(d.syncState.error, null); assert.deepEqual(texts((await f.m.read('s'))?.doc), ['ciao'])
})

test('a change made while sending leaves too', async (t) => {
  const pass = time(t); let slow: (() => void) | null = null
  const f = far(), write = f.s.write, d = await device({ ...f.s, write: async (x) => { const v = await write(x); await new Promise<void>((ok) => { slow = ok }); return v } })
  d.change('s', 'n', { type: 'note', text: 'uno' }); await pass(6_000)
  d.change('s', 'n', { text: 'due' }); await pass(300); slow!(); await settle(); assert.equal(d.pending, true)
  await pass(6_000); slow!(); await settle()
  assert.deepEqual(texts((await f.m.read('s'))?.doc), ['due']); assert.equal(d.pending, false)
})

test('only what one is looking at is asked for often, the rest now and then', async (t) => {
  const pass = time(t), f = far(), d = await device(f.s), other = await device(f.s, 'b')
  for (const id of ['s', 'q']) other.change(id, 'n', { type: 'note', text: id })
  await other.flush(); await d.sync(); f.take()
  await live(pass, d, 's', 170_000)
  const asked = f.take()
  assert.deepEqual([...new Set(asked)], ['version s']); assert.ok(asked.length >= 9 && asked.length <= 12, `${asked.length} times`)
  // news of what I am in arrives at the next look, of the others with the round
  other.change('s', 'n', { text: 's2' }); other.change('q', 'n', { text: 'q2' }); await other.flush()
  await live(pass, d, 'q', 5_000); assert.deepEqual(texts(d.doc('q')), ['q2'], 'entering a space looks at it soon')
  await live(pass, d, 'q', 20_000); assert.deepEqual(texts(d.doc('s')), ['s2'])
  f.take(); await live(pass, d, null, 60_000)
  assert.equal(f.take().filter((l) => l === 'list').length, 4, 'with the list of all of them in sight, all of them are asked for')
})

test('a storage in trouble is asked less and less, and it starts again by itself', async (t) => {
  const pass = time(t), f = far(), d = await device(f.s)
  f.state.down = true; f.take()
  await live(pass, d, 's', 1_200_000)
  const n = f.take().length
  assert.ok(n >= 6 && n <= 14, `${n} requests in twenty minutes`)
  f.state.down = false; await live(pass, d, 's', 185_000); assert.equal(d.syncState.error, null)
  f.take(); await live(pass, d, 's', 60_000); assert.ok(f.take().length >= 3, 'back to its own pace')
})

test('a storage that says nothing about itself works all the same', async (t) => {
  const pass = time(t), f = far({ pace: undefined, version: undefined } as unknown as Partial<StorageProvider>), a = await device(f.s, 'a'), b = await device(f.s, 'b')
  a.change('s', 'n', { type: 'note', text: 'uno' }); await pass(4_000)
  await live(pass, b, 's', 20_000); assert.deepEqual(texts(b.doc('s')), ['uno'])
  b.change('s', 'm', { type: 'note', text: 'due' }); await pass(4_000)
  await live(pass, a, 's', 20_000); assert.deepEqual(texts(a.doc('s')), ['due', 'uno'])
})

test('what it costs on Drive: a save, a look, a minute of doing nothing', async (t) => {
  const pass = time(t), g = new FakeDrive(), browser = new FakeBrowser(g, 'anna'), s = drive(CONFIG, browser)
  await s.prepare(); await s.signIn()
  const d = await device(s), id = '0123456789abcdef0123'
  d.change(id, 'n', { type: 'note', text: 'uno' }); await d.flush(); await d.sync()
  g.log.length = 0; d.change(id, 'n', { text: 'due' }); await d.flush()
  assert.deepEqual(g.log.map((l) => l.split(' ')[0]), ['GET', 'GET', 'PATCH'])
  g.log.length = 0; await live(pass, d, id, 60_000)
  assert.ok(g.log.length <= 10 && g.log.every((l) => /files\/\w+$/.test(l)), g.log.join('\n'))
})

const DAY = 86_400_000, NOW = Date.parse('2027-03-01T10:00:00Z')
const at = (ms: number, author = 'a') => new Clock(author, () => ms)
/** A note of a hundred days ago, deleted `days` ago. */
const gone = (days: number): Doc => { const d = newDoc('s'); write(d, at(NOW - 100 * DAY), 'n', { type: 'note', text: 'lunga', x: 1 }); write(d, at(NOW - days * DAY), 'n', { _deleted: true }); return d }

test('thirty days after deleting, only the sign that it was deleted is left', () => {
  const old = gone(KEPT_DAYS + 1), fresh = gone(KEPT_DAYS - 1); compact(old, NOW); compact(fresh, NOW)
  assert.deepEqual(Object.keys(old.objects['n']!).sort(), ['_deleted', 'type']); assert.deepEqual(texts(fresh), ['lunga'])
  const kept = gone(-1); write(kept, at(NOW - 100 * DAY), 'm', { type: 'note', text: 'viva' }); compact(kept, NOW); assert.ok(texts(kept).includes('viva'))
})

test('thirty days: a space only looked at is still known as such, and what was written after deleting stays', () => {
  const d = newDoc('map'); write(d, at(NOW - 90 * DAY), 'p', { type: 'place', watch: 'link', x: 1 }); write(d, at(NOW - 80 * DAY), 'p', { _deleted: true }); write(d, at(NOW - 70 * DAY), 'p', { look: 'later' })
  compact(d, NOW); assert.deepEqual(Object.keys(d.objects['p']!).sort(), ['_deleted', 'look', 'type', 'watch'])
})

test('thirty days: a device left behind does not bring it back, and nobody writes for this alone', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: NOW })
  const behind = newDoc('s'); write(behind, at(NOW - 100 * DAY), 'n', { type: 'note', text: 'lunga', x: 1 })
  const f = far(); await f.m.write(gone(50))
  const d = await device(f.s, 'a', memory([{ doc: behind }]))
  assert.deepEqual(texts(d.doc('s')), []); assert.equal(d.object('s', 'n'), undefined)
  assert.equal(f.take().filter((l) => l === 'write').length, 0, 'it would go back and forth with older versions of the app')
})

test('thirty days: undone on another device, it comes back whole', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: NOW })
  const undone = gone(50); write(undone, at(NOW - 49 * DAY, 'b'), 'n', { _deleted: false })
  const f = far(); await f.m.write(undone)
  const d = await device(f.s, 'a', memory([{ doc: gone(50) }]))
  assert.equal(d.object('s', 'n')?.['text'], 'lunga')
})

const notes = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) } }

test('closed before it was sent, with the storage refusing or never answering: it leaves at the next visit', async (t) => {
  const pass = time(t)
  for (const trouble of ['refusing', 'silent', 'closed at once']) {
    const f = far(), near = memory(), kept = notes()
    const visit = async (s: StorageProvider) => { const d = new Store(near, new Clock('a')); d.onError = () => {}; d.notes = kept; await d.open(); d.connect(s); void d.sync(); await settle(); return d }
    const first = await visit({ ...f.s, ...(trouble === 'silent' && { version: () => new Promise<never>(() => {}), write: () => new Promise<never>(() => {}) }) })
    first.change('s', 'n', { type: 'note', text: 'prima' }); await pass(300); if (trouble !== 'silent') await first.flush()
    if (trouble === 'refusing') f.state.down = true
    first.change('s', 'n', { text: 'ultima' }); await pass(300)
    // what the page does when it closes; it does not wait for an answer
    if (trouble !== 'closed at once') { void first.flush(); await settle() }
    assert.notDeepEqual(texts((await f.m.read('s'))?.doc), ['ultima'], trouble)
    first.connect(null); f.state.down = false
    await visit(f.s); assert.deepEqual(texts((await f.m.read('s'))?.doc), ['ultima'], trouble)
  }
})

test('thirty days: a clock wrong by more than that, either way, does not take away what is about to be brought back', async () => {
  for (const wrong of [40, -40]) {
    const f = far(), store = async (author: string, days: number) => { const d = new Store(memory(), new Clock(author, () => NOW + days * DAY)); d.onError = (e) => { throw e }; await d.open(); d.connect(f.s); return d }
    const right = await store('right', 0), off = await store('off', wrong)
    right.change('s', 'n', { type: 'note', text: 'torna' }); await right.flush(); await off.sync()
    right.remove('s', 'n'); await right.flush(); await off.sync()
    // the one with the wrong clock writes the whole document meanwhile
    off.change('s', 'm', { type: 'note', text: 'altra' }); await off.flush(); await right.sync()
    right.remove('s', 'n', false); await right.flush()
    for (let i = 0; i < 3; i++) { await off.sync(); await right.sync() }
    for (const d of [right.doc('s'), off.doc('s'), (await f.m.read('s'))!.doc]) assert.deepEqual(texts(d), ['altra', 'torna'], `${wrong} days`)
    // and the other way round: deleted and brought back by the one with the wrong clock
    off.remove('s', 'm'); await off.flush(); await right.sync(); right.change('s', 'k', { x: 1 }); await right.flush(); off.remove('s', 'm', false); await off.flush()
    for (let i = 0; i < 3; i++) { await right.sync(); await off.sync() }
    for (const d of [right.doc('s'), off.doc('s')]) assert.deepEqual(texts(d), ['altra', 'torna'], `${wrong} days, the other way round`)
  }
})

test('together: what I save leaves almost at once, the others are told when it is all there, and they fetch it then', async (t) => {
  const pass = time(t), f = far({ pace: { ...PACE, together: { rest: 400, longest: 4_000 } } }), a = await device(f.s, 'a'), b = await device(f.s, 'b'); f.take()
  const told: string[] = []; a.onSent = (id) => { told.push(id); void b.heard(id) }
  a.together = 's'; a.change('s', 'n', { type: 'note', text: 'ciao' }); await pass(300); assert.deepEqual(told, []); await pass(700)
  assert.deepEqual(told, ['s']); assert.deepEqual(texts(b.doc('s')), ['ciao'])
  // what b has read is not news of b: nobody answers, or it would never end
  let back = 0; b.onSent = () => { back++ }; await pass(20_000); assert.equal(back, 0); assert.equal(told.length, 1)
  // elsewhere, and with nobody there, the pace is the usual one
  f.take(); a.change('other', 'n', { type: 'note', text: 'x' }); await pass(4_000); assert.deepEqual(f.take(), []); await pass(2_000); assert.ok(f.take().includes('write'))
  a.together = null; a.change('s', 'n', { type: 'note', text: 'due' }); await pass(4_000); assert.deepEqual(f.take(), [])
})

test('together: who never stops writing is seen every few seconds, and many words in a row are few looks', async (t) => {
  const pass = time(t), f = far({ pace: { ...PACE, together: { rest: 400, longest: 4_000 } } }), a = await device(f.s, 'a'), b = await device(f.s, 'b'); a.together = 's'; f.take()
  for (let i = 0; i < 100; i++) { a.change('s', 'n', { type: 'note', text: `p${i}` }); await pass(200) }
  const sent = f.take().filter((l) => l === 'write').length; assert.ok(sent >= 4 && sent <= 6, `${sent} times in twenty seconds`)
  await pass(2_000); f.take(); for (let i = 0; i < 50; i++) void b.heard('s'); await settle(); assert.ok(f.take().filter((l) => l === 'version s').length <= 2)
  // a storage that refuses is not asked again because of the others
  f.state.down = true; void b.heard('s'); await settle(); f.take(); for (let i = 0; i < 20; i++) void b.heard('s'); await settle(); assert.deepEqual(f.take(), [])
})

test('together: a storage that asks to slow down is left in peace, also by who has just made a move', async (t) => {
  const pass = time(t), f = far({ pace: { ...PACE, together: { rest: 400, longest: 4_000 } } }), a = await device(f.s, 'a'); a.together = 's'
  a.change('s', 'n', { type: 'note', text: 'uno' }); a.hurry('s'); await settle(); assert.ok(f.take().includes('write'), 'a move leaves at once')
  f.state.down = true; a.change('s', 'n', { type: 'note', text: 'due' }); a.hurry('s'); await settle(); f.take(); f.state.down = false
  a.change('s', 'n', { type: 'note', text: 'tre' }); a.hurry('s'); await pass(4_000); assert.deepEqual(f.take(), []); await pass(1_500); assert.ok(f.take().includes('write'))
  // one round that goes well, and it is quick again
  await a.sync(); f.take(); a.change('s', 'n', { type: 'note', text: 'quattro' }); await pass(1_000); assert.ok(f.take().includes('write'))
})

test('drive: asked to slow down once, for three minutes nobody is in a hurry', async () => {
  const d = new FakeDrive(), b = new FakeBrowser(d, 'anna'), s = drive(CONFIG, b); await s.signIn(); await s.list(); assert.ok(s.pace!.together)
  d.refuse(/^GET \/drive\/v3\/files\?/, 429); await s.list(); assert.equal(s.pace!.together, undefined, 'even if at the second try it said yes'); assert.equal(s.pace!.rest, 5_000)
  d.now += 181_000; assert.ok(s.pace!.together)
})
