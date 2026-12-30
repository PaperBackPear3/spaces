import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import { Clock, KEPT_DAYS, compact, newDoc, write, type Doc } from '../../src/core/document.ts'
import { Store } from '../../src/core/store.ts'
import type { Pace, Person, StorageProvider } from '../../src/ports/storage.ts'
import { passing, type Passing } from '../../src/core/passing.ts'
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
  assert.deepEqual(g.log.map((l) => l.split(' ')[0]), ['GET', 'PATCH'], 'without pictures there is one file only')
  await s.putFile(id, 'x', new Blob(['x'])); await d.sync()
  g.log.length = 0; d.change(id, 'n', { text: 'tre' }); await d.flush()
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
  a.typing = () => true; a.together = 's'; a.change('s', 'n', { type: 'note', text: 'ciao' }); await pass(300); assert.deepEqual(told, []); await pass(700)
  assert.deepEqual(told, ['s']); assert.deepEqual(texts(b.doc('s')), ['ciao'])
  // what b has read is not news of b: nobody answers, or it would never end
  let back = 0; b.onSent = () => { back++ }; await pass(20_000); assert.equal(back, 0); assert.equal(told.length, 1)
  // elsewhere, and with nobody there, the pace is the usual one
  f.take(); a.change('other', 'n', { type: 'note', text: 'x' }); await pass(4_000); assert.deepEqual(f.take(), []); await pass(2_000); assert.ok(f.take().includes('write'))
  a.together = null; a.change('s', 'n', { type: 'note', text: 'due' }); await pass(4_000); assert.deepEqual(f.take(), [])
})

test('together: who never stops writing is seen every few seconds, and many words in a row are few looks', async (t) => {
  const pass = time(t), f = far({ pace: { ...PACE, together: { rest: 400, longest: 4_000 } } }), a = await device(f.s, 'a'), b = await device(f.s, 'b'); a.together = 's'; a.typing = () => true; f.take()
  for (let i = 0; i < 100; i++) { a.change('s', 'n', { type: 'note', text: `p${i}` }); await pass(200) }
  const sent = f.take().filter((l) => l === 'write').length; assert.ok(sent >= 4 && sent <= 6, `${sent} times in twenty seconds`)
  await pass(2_000); f.take(); for (let i = 0; i < 50; i++) void b.heard('s'); await settle(); assert.ok(f.take().filter((l) => l === 'version s').length <= 2)
  // a storage that refuses is not asked again because of the others
  f.state.down = true; void b.heard('s'); await settle(); f.take(); for (let i = 0; i < 20; i++) void b.heard('s'); await settle(); assert.deepEqual(f.take(), [])
})

test('together: a storage that asks to slow down is left in peace, also by who has just made a move', async (t) => {
  const pass = time(t), f = far({ pace: { ...PACE, together: { rest: 400, longest: 4_000 } } }), a = await device(f.s, 'a'); a.together = 's'
  a.change('s', 'n', { type: 'note', text: 'uno' }); await pass(100); assert.ok(f.take().includes('write'), 'a move leaves at once')
  f.state.down = true; a.change('s', 'n', { type: 'note', text: 'due' }); await pass(100); f.take(); f.state.down = false
  a.change('s', 'n', { type: 'note', text: 'tre' }); await pass(4_000); assert.deepEqual(f.take(), []); await pass(1_500); assert.ok(f.take().includes('write'))
  // one round that goes well, and it is quick again
  await a.sync(); f.take(); a.change('s', 'n', { type: 'note', text: 'quattro' }); await pass(1_000); assert.ok(f.take().includes('write'))
})

test('drive: asked to slow down once, for three minutes nobody is in a hurry', async () => {
  const d = new FakeDrive(), b = new FakeBrowser(d, 'anna'), s = drive(CONFIG, b); await s.signIn(); await s.list(); assert.ok(s.pace!.together)
  d.refuse(/^GET \/drive\/v3\/files\?/, 429); await s.list(); assert.equal(s.pace!.together, undefined, 'even if at the second try it said yes'); assert.equal(s.pace!.rest, 5_000)
  d.now += 181_000; assert.ok(s.pace!.together)
})

/** A far storage that takes its time, a different one for every request. */
function slow(seed: number, extra: Partial<Pace['together']> = {}) {
  const m = memory(), log: string[] = []; let n = seed
  const random = () => (n = (n * 1103515245 + 12345) % 2147483648) / 2147483648
  const late = <A extends unknown[], R>(name: string, ms: number, f: (...a: A) => Promise<R>) => async (...a: A): Promise<R> => {
    log.push(name); const go = ms * (0.3 + 1.4 * random()); await new Promise((ok) => setTimeout(ok, go / 2)); const r = structuredClone(await f(...structuredClone(a) as A)); await new Promise((ok) => setTimeout(ok, go / 2)); return r
  }
  const s: StorageProvider = { ...m, pace: { ...PACE, together: { rest: 250, longest: 2_000, fresh: 1_000, ...extra } }, list: late('list', 400, m.list), read: late('read', 700, m.read), version: late('version', 400, m.version!), write: late('write', 1_000, m.write) }
  return { s, m, log, random }
}

test('together: two people writing at the same moment both keep everything, also when the word does not arrive', async (t) => {
  const pass = time(t)
  for (let seed = 1; seed <= 12; seed++) {
    const f = slow(seed), start = async (author: string) => { const d = new Store(memory(), new Clock(author)); d.onError = (e) => { throw e }; await d.open(); d.connect(f.s); void d.sync(); await pass(3_000); d.together = 's'; return d }
    const a = await start('a'), b = await start('b'), all: string[] = []
    a.onSent = (id) => { if (f.random() < 0.7) void b.heard(id) }; b.onSent = (id) => { if (f.random() < 0.7) void a.heard(id) }
    for (let i = 0; i < 25; i++) for (const [who, d] of [['a', a], ['b', b]] as const) if (f.random() < 0.6) {
      const text = `${who}${i}`; all.push(text); d.typing = () => i % 3 === 0; d.change('s', `n${text}`, { type: 'note', text }); await pass(Math.floor(f.random() * 8) * 100)
    }
    // the clock of the app
    for (let i = 0; i < 10; i++) { void a.pulse('s'); void b.pulse('s'); await pass(5_000, 500) }
    all.sort(); assert.deepEqual(texts(a.doc('s')), all, `a, ${seed}`); assert.deepEqual(texts(b.doc('s')), all, `b, ${seed}`); assert.deepEqual(texts((await f.m.read('s'))?.doc), all, `over there, ${seed}`)
    assert.equal(a.pending || b.pending, false)
  }
})

test('together: told to each other as well, late, twice or never, two people keep everything, and one saves for both only when it has to', async (t) => {
  const pass = time(t)
  for (let seed = 1; seed <= 12; seed++) {
    const f = slow(seed), all: string[] = [], who = [{ id: 's' }, { id: 's' }].map((x, i) => ({ ...x, me: 'ab'[i]! })), d: Store[] = [], p: Passing[] = []
    for (const w of who) { const s = new Store(memory(), new Clock(w.me)); s.onError = (e) => { throw e }; await s.open(); s.connect(f.s); void s.sync(); await pass(3_000); d.push(s) }
    if (!d[0]!.has('s')) { d[0]!.change('s', 's', { type: 'space', name: 'x' }); await pass(8_000); void d[1]!.sync(); await pass(3_000) }
    d.forEach((s, i) => {
      s.together = 's'; const other = 1 - i
      p.push(passing({ store: s, space: 's', me: who[i]!.me, say: (x) => { for (let n = f.random() < 0.2 ? 0 : f.random() < 0.2 ? 2 : 1; n > 0; n--) setTimeout(() => void p[other]!.came(x, who[i]!.me), f.random() * 900) } }))
      s.onWrote = (_id, o, k) => p[i]!.wrote(o, k); s.onSent = (id) => { if (f.random() < 0.7) void d[other]!.heard(id) }; s.people = () => [{ id: 'a' }, { id: 'b' }] as unknown as readonly Person[]
    })
    p[0]!.start(); d[0]!.change('s', 's', { name: 'y' }); await pass(6_000); void d[1]!.heard('s'); await pass(4_000); p[1]!.start(); await pass(4_000)
    for (let i = 0; i < 20; i++) for (const k of [0, 1]) if (f.random() < 0.6) { const text = `${who[k]!.me}${i}`; all.push(text); d[k]!.typing = () => i % 3 === 0; d[k]!.change('s', `n${text}`, { type: 'note', text }); await pass(Math.floor(f.random() * 6) * 100) }
    for (let i = 0; i < 18; i++) { d.forEach((s) => void s.pulse('s')); await pass(5_000, 500) }
    all.sort(); for (const [i, s] of d.entries()) { assert.deepEqual(texts(s.doc('s')), all, `${who[i]!.me}, ${seed}`); assert.equal(s.pending, false, `${who[i]!.me} has something left, ${seed}`) }
    assert.deepEqual(texts((await f.m.read('s'))?.doc), all, `over there, ${seed}`)
  }
})

test('together: whether somebody else has written is asked while one is still writing, and is not asked again', async (t) => {
  const pass = time(t), f = slow(1), d = new Store(memory(), new Clock('a')); await d.open(); d.connect(f.s); void d.sync(); await pass(2_000); d.together = 's'; d.typing = () => true
  d.change('s', 'n', { type: 'note', text: 'uno' }); await pass(4_000); f.log.length = 0
  d.change('s', 'n', { type: 'note', text: 'due' }); await pass(300); assert.deepEqual(f.log, ['version']); await pass(3_000); assert.deepEqual(f.log, ['version', 'write'])
  // who writes again at once does not ask at all
  f.log.length = 0; d.change('s', 'n', { type: 'note', text: 'tre' }); await pass(400); d.typing = () => false; d.change('s', 'n', { type: 'note', text: 'quattro' }); await pass(4_000); assert.equal(f.log.filter((l) => l === 'write').length <= 2, true)
  // somebody has written meanwhile: what was known is not good any more
  void d.heard('s'); await pass(3_000); f.log.length = 0; const other = structuredClone(d.doc('s')!); write(other, new Clock('b'), 'm', { type: 'note', text: 'altro' }); await f.m.write(other)
  void d.heard('s'); d.change('s', 'n', { type: 'note', text: 'cinque' }); await pass(6_000); assert.deepEqual(texts((await f.m.read('s'))?.doc), ['altro', 'cinque'])
})

test('drive: what is inside comes down while asking which version it is, and only when they are the same it is believed', async () => {
  const d = new FakeDrive(), b = new FakeBrowser(d, 'anna'), s = drive(CONFIG, b); await s.signIn(); await s.list()
  const doc = newDoc('s'); write(doc, new Clock('a'), 'n', { type: 'note', text: 'uno' }); await s.write(doc); await s.putFile('s', 'r', new Blob(['x'])); await s.read('s')
  const media = () => d.log.slice(from).filter((l) => /^GET \/drive\/v3\/files\/[^/]+$/.test(l)).length; let from = d.log.length
  assert.deepEqual(texts((await s.read('s'))!.doc), ['uno']); assert.equal(media(), 3, 'the two files and what is inside, once')
  // what is inside leaves Drive, then somebody writes, and only then Drive says which version it is
  const real = b.fetch.bind(b); let first = true, go: () => void = () => {}; const wrote = new Promise<void>((ok) => { go = ok })
  b.fetch = async (url, init) => {
    if (new URL(url).searchParams.get('alt') === 'media' && first) { first = false; const r = await real(url, init); write(doc, new Clock('b'), 'n', { text: 'due' }); const file = [...d.files.values()].find((f) => f.appProperties['kind'] === 'doc')!; await real(`https://www.googleapis.com/upload/drive/v3/files/${file.id}?uploadType=media`, { ...init, method: 'PATCH', body: new Blob([JSON.stringify(doc)]) }); go(); return r }
    if (new URL(url).searchParams.get('alt') !== 'media') await wrote
    return real(url, init)
  }
  const r = (await s.read('s'))!; assert.deepEqual(texts(r.doc), ['due'], 'never the old one with the name of the new one'); assert.equal(await s.version!('s'), r.version)
})

test('together: who writes without stopping is seen every couple of seconds', async (t) => {
  const pass = time(t), f = slow(3), d = new Store(memory(), new Clock('a')); await d.open(); d.connect(f.s); void d.sync(); await pass(2_000); d.together = 's'; d.typing = () => true; f.log.length = 0
  for (let i = 0; i < 100; i++) { d.change('s', 'n', { type: 'note', text: 'x'.repeat(i + 1) }); await pass(100) }
  const n = f.log.filter((l) => l === 'write').length; assert.ok(n >= 3 && n <= 6, `${n} times in ten seconds`)
  d.together = null; await pass(20_000); f.log.length = 0; for (let i = 0; i < 40; i++) { d.change('s', 'n', { type: 'note', text: 'y'.repeat(i + 1) }); await pass(100) } assert.deepEqual(f.log, [], 'with nobody there it is as always')
})

test('together: in a space entered over a copy of mine it is always read before saving, however quick one is', async (t) => {
  const pass = time(t), f = slow(5), d = new Store(memory(), new Clock('a')); await d.open(); d.connect(f.s); void d.sync(); await pass(2_000); d.together = 's'
  for (let i = 0; i < 3; i++) { d.change('s', 'n', { type: 'note', text: `${i}` }); await pass(2_500) }
  d.since = () => new Clock('a').tick(); f.log.length = 0
  for (let i = 0; i < 12; i++) { d.typing = () => i % 2 === 0; d.change('s', 'n', { type: 'note', text: `dopo ${i}` }); await pass(300 + i * 100) }
  await pass(4_000)
  const l = f.log.filter((x) => x === 'read' || x === 'write'); assert.ok(l.filter((x) => x === 'write').length > 2, l.join()); assert.equal(f.log.includes('version'), false)
  l.forEach((x, i) => { if (x === 'write') assert.equal(l[i - 1], 'read', l.join()) })
})

test('together: what is done while the last thing is still leaving goes right after it, without reading everything again nor looking at the photos again', async (t) => {
  const pass = time(t), f = slow(2), files: string[] = [], list = f.m.listFiles, d = new Store(memory(), new Clock('a')); f.s.listFiles = async (id) => { files.push(id); return list(id) }
  await d.open(); d.connect(f.s); void d.sync(); await pass(2_000); d.together = 's'
  d.change('s', 'p', { type: 'photo', ref: await d.putFile('s', new Blob(['foto'])) }); await pass(6_000); assert.equal(files.length, 1)
  f.log.length = 0; files.length = 0; d.change('s', 'p', { x: 1 }); while (!f.log.includes('write')) await pass(100)
  d.change('s', 'p', { x: 2 }); await pass(6_000)
  assert.deepEqual(f.log.filter((l) => l !== 'version'), ['write', 'write']); assert.ok(f.log.filter((l) => l === 'version').length <= 1, f.log.join()); assert.deepEqual(files, [])
  assert.equal((await f.m.read('s'))?.doc.objects['p']!['x']![0], 2); assert.equal(d.pending, false)
  // after a minute, or when somebody else has written, they are looked at again
  await pass(61_000, 500); d.change('s', 'p', { x: 3 }); await pass(6_000); assert.equal(files.length, 1)
  const other = structuredClone(d.doc('s')!); write(other, new Clock('b'), 'm', { type: 'note', text: 'altro' }); await f.m.write(other); void d.heard('s'); await pass(3_000); files.length = 0
  await pass(1_500); const again = structuredClone(d.doc('s')!); write(again, new Clock('b'), 'm', { text: 'altro 2' }); await f.m.write(again); d.change('s', 'p', { x: 4 }); await pass(6_000); assert.equal(files.length, 1)
  assert.deepEqual(texts((await f.m.read('s'))?.doc), ['altro 2'])
})

test('together: whoever writes while I am saving is heard before I save again', async (t) => {
  const pass = time(t), f = slow(4), d = new Store(memory(), new Clock('a')); await d.open(); d.connect(f.s); void d.sync(); await pass(2_000); d.together = 's'
  d.change('s', 'n', { type: 'note', text: 'mio' }); await pass(4_000); d.change('s', 'n', { x: 1 }); f.log.length = 0; while (!f.log.includes('write')) await pass(100)
  d.change('s', 'n', { x: 2 }); void d.flush(); void d.heard('s'); f.log.length = 0; await pass(8_000)
  const i = f.log.indexOf('write'); assert.ok(i > 0 && /version|read/.test(f.log[i - 1]!), f.log.join())
})

test('together: when somebody is here again, what they did meanwhile is looked for at once', async (t) => {
  const pass = time(t), f = slow(6), d = new Store(memory(), new Clock('a')); await d.open(); d.connect(f.s); d.change('s', 'n', { type: 'note', text: 'uno' }); await d.save(); void d.sync(); await pass(6_000)
  const other = structuredClone(d.doc('s')!); write(other, new Clock('b'), 'm', { type: 'note', text: 'due' }); await f.m.write(other); assert.deepEqual(texts(d.doc('s')), ['uno'])
  d.together = 's'; void d.meanwhile('s'); await pass(3_000); assert.deepEqual(texts(d.doc('s')), ['due', 'uno'].sort())
})

test('together: when the storage says that somebody has written, it is read, however little time has passed', async () => {
  const m = memory(), far: StorageProvider = { ...m, pace: { ...PACE, together: { rest: 250, longest: 2_000, fresh: 60_000 } } }, one = await device(far), two = await device(far, 'b')
  one.change('s', 'n', { type: 'note', text: 'uno' }); await one.flush(); await one.sync(); one.together = 's'
  one.change('s', 'n', { text: 'due' }); await one.flush(); await two.sync(); two.change('s', 'm', { type: 'note', text: 'da un altro' }); await two.flush()
  await one.sync(); assert.equal(one.object('s', 'm')?.['text'], 'da un altro')
})

test('together: the space where somebody is goes before my map, also with what is done meanwhile, and my map leaves all the same', async (t) => {
  const pass = time(t), f = slow(7), d = new Store(memory(), new Clock('a')), order: string[] = [], put = f.s.write; f.s.write = (doc) => { order.push(doc.id); return put(doc) }
  await d.open(); d.connect(f.s); void d.sync(); await pass(3_000); order.length = 0; d.together = 's'
  // what has changed first was the map
  d.change('map', 'pin', { type: 'pin', x: 1 }); d.change('other', 'n', { type: 'note', text: 'altrove' }); d.change('s', 'n', { type: 'note', text: 'uno' }); while (!order.length) await pass(50)
  d.change('s', 'n', { text: 'due' }); await pass(12_000)
  assert.deepEqual(order.slice(0, 2), ['s', 's'], order.join()); assert.deepEqual([...order.slice(2)].sort(), ['map', 'other']); assert.equal(d.pending, false)
  // who never stops there does not keep the others waiting for ever
  order.length = 0; d.change('map', 'pin', { x: 2 }); for (let i = 0; i < 60; i++) { d.change('s', 'n', { text: `${i}` }); await pass(150) }
  assert.ok(order.includes('map'), order.join())
})
