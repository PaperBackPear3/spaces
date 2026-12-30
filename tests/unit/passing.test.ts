import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import { exportAll, importAll } from '../../src/core/backup.ts'
import { Clock, newDoc, write, type Doc } from '../../src/core/document.ts'
import { close, makeKey, open } from '../../src/core/lock.ts'
import { LONGEST, passing } from '../../src/core/passing.ts'
import { Store } from '../../src/core/store.ts'
import { transplant } from '../../src/map/transplant.ts'
import type { Person } from '../../src/ports/storage.ts'
import { memory } from '../../src/storage/memory.ts'
import './italian.ts'

const settle = async () => { for (let i = 0; i < 6; i++) await new Promise((ok) => setImmediate(ok)) }
const far = () => { const m = memory(), wrote: string[] = []; return { ...m, wrote, write: async (d: Doc) => { wrote.push(d.id); return m.write(d) }, pace: { rest: 5_000, longest: 15_000, look: 15_000, all: 180_000, together: { rest: 250, longest: 2_000, fresh: 1_000 } } } }
/** Somebody in the space `s`, and what they say to the others. */
async function person(me: string, f: ReturnType<typeof far>, people = ['anna', 'bea'], near = memory()) {
  const s = new Store(near, new Clock(me)), said: string[] = []; s.onError = (e) => { throw e }; await s.open(); s.connect(f); if (!(await f.read('s'))) { s.change('s', 's', { type: 'space', name: 'Orto' }); await s.flush() } await s.sync(); await s.load('s')
  let who = people; s.people = () => who.map((id) => ({ id })) as unknown as readonly Person[]; s.together = 's'
  const p = passing({ store: s, space: 's', me, say: (x) => said.push(x) }); s.onWrote = (id, o, k) => { if (id === 's') p.wrote(o, k) }
  return { s, p, near, said, now: (l: string[]) => { who = l } }
}
const pair = async (_t: TestContext) => { const f = far(), a = await person('anna', f); a.p.start(); a.s.change('s', 'first', { type: 'note', text: 'prima' }); await a.s.flush(); await settle(); await new Promise((ok) => setTimeout(ok, 160)); const b = await person('bea', f); b.p.start(); await b.s.flush(); await b.s.sync(); await settle(); a.said.length = 0; b.said.length = 0; f.wrote.length = 0; return { f, a, b } }
const said = async (w: { said: string[] }, n = 1) => { for (let i = 0; i < 100 && w.said.length < n; i++) await new Promise((ok) => setTimeout(ok, 10)); return w.said.at(-1)! }

test('lock: it opens only with the key, in that space, from that person, and untouched', async () => {
  const k = makeKey(), x = await close(k, 's', 'anna', 'segreto'); assert.match(x, /^[\w-]+$/); assert.equal(await open(k, 's', 'anna', x), 'segreto')
  assert.equal(await open(makeKey(), 's', 'anna', x), null); assert.equal(await open(k, 'z', 'anna', x), null); assert.equal(await open(k, 's', 'bea', x), null); assert.equal(await open(k, 's', 'anna', `${x.slice(0, 20)}${x[20] === 'A' ? 'B' : 'A'}${x.slice(21)}`), null); assert.equal(await open(k, 's', 'anna', '!'), null)
  assert.notEqual(await close(k, 's', 'anna', 'segreto'), x, 'never twice the same')
})

test('passing: what one does the other sees at once, without the storage, and nothing readable is said', async (t) => {
  const { a, b, f } = await pair(t); a.s.connect(null); a.s.change('s', 'n', { type: 'note', text: 'segreto' }); const x = await said(a)
  assert.ok(!/segreto|note|Orto/.test(x) && !/segreto/.test(atob(x.replaceAll('-', '+').replaceAll('_', '/')))); await b.p.came(x, 'anna'); assert.equal(b.s.object('s', 'n')?.['text'], 'segreto')
  // who has only been told does not save it: whoever has done it is doing that
  await b.s.sync(); await b.s.heard('s'); await b.s.flush(); await settle(); assert.deepEqual(f.wrote, []); assert.equal(b.s.pending, false)
  // again, or late, it changes nothing
  a.s.change('s', 'n', { text: 'dopo' }); const y = await said(a, 2); await b.p.came(y, 'anna'); await b.p.came(x, 'anna'); await b.p.came(x, 'anna'); assert.equal(b.s.object('s', 'n')?.['text'], 'dopo')
})

test('passing: only what has just been done is said, never what was there', async (t) => {
  const { a } = await pair(t); a.s.change('s', 'v', { type: 'note', text: 'di prima' }); await said(a); a.s.change('s', 'v', { x: 4 }); const k = a.s.object('s', 'lock')!['k'] as string, d = JSON.parse((await open(k, 's', 'anna', await said(a, 2)))!) as Doc
  assert.deepEqual(Object.keys(d.objects), ['v']); assert.deepEqual(Object.keys(d.objects['v']!), ['x'])
})

test('passing: a photo is not told before it is there, and what is too long goes only through the storage', async (t) => {
  const { a, f } = await pair(t), write = f.write; f.write = () => new Promise(() => {}); a.s.change('s', 'p', { type: 'photo', ref: await a.s.putFile('s', new Blob(['foto'])) }); const wait = () => new Promise((ok) => setTimeout(ok, 250)); await wait(); assert.deepEqual(a.said, [], 'the photo'); a.s.change('s', 'l', { type: 'note', text: 'x'.repeat(LONGEST) }); await wait(); assert.deepEqual(a.said, [], 'the long one')
  const { a: c } = await pair(t); f.write = write; c.s.change('s', 'p', { type: 'photo', ref: await c.s.putFile('s', new Blob(['foto'])) }); await c.s.flush(); await settle(); c.said.length = 0; c.s.change('s', 'p', { x: 1 }); assert.ok(await said(c))
})

test('passing: what arrives is checked like anything written by others', async (t) => {
  const { b } = await pair(t), k = b.s.object('s', 'lock')!['k'] as string, c = new Clock('zzzz')
  const tell = async (d: unknown, person = 'anna', space = 's') => b.p.came(await close(k, space, 'anna', typeof d === 'string' ? d : JSON.stringify(d)), person), was = JSON.stringify(b.s.doc('s'))
  const doc = (id: string, o: string, v: Record<string, string>) => { const d = newDoc(id); write(d, c, o, v); return d }
  await tell('not json'); await tell({ format: 1 }); await tell(doc('altro', 'n', { type: 'note' })); await tell(doc('s', 'n', { type: 'note' }), 'carlo'); await tell(doc('s', 'n', { type: 'note' }), 'anna', 'altro')
  await tell(doc('s', 'lock', { k: makeKey() })); await tell({ format: 1, id: 's', objects: { n: { type: ['note', 'zzz'] } } }); await tell({ format: 1, id: 's', objects: Object.fromEntries(Array.from({ length: 501 }, (_, i) => [`n${i}`, { type: ['note', c.tick()] }])) })
  assert.equal(JSON.stringify(b.s.doc('s')), was)
  await tell(`{"format":1,"id":"s","objects":{"__proto__":{"bad":["1","${c.tick()}"]},"n":{"__proto__":["1","${c.tick()}"],"type":["note","${c.tick()}"]}}}`)
  assert.equal(({} as Record<string, unknown>)['bad'], undefined); assert.equal(b.s.object('s', 'n')?.type, 'note')
  // out of the space nothing comes in any more
  b.p.stop(); await tell(doc('s', 'm', { type: 'note' })); assert.equal(b.s.object('s', 'm'), undefined)
})

test('passing: when somebody is not among the people any more, the key they had opens nothing of what comes after', async (t) => {
  const f = far(), a = await person('anna', f, ['anna', 'bea', 'carlo']); a.p.start(); const touch = (): void => a.s.change('s', 'z', { type: 'note', text: 'z' }); assert.equal(a.s.object('s', 'lock'), undefined, 'nothing is written only for this'); touch(); await a.s.flush(); const had = a.s.object('s', 'lock')!['k'] as string
  a.p.stop(); a.p.start(); touch(); assert.equal(a.s.object('s', 'lock')!['k'], had, 'the same people, the same key')
  a.p.stop(); a.now(['anna', 'bea', 'carlo', 'dario']); a.p.start(); touch(); assert.equal(a.s.object('s', 'lock')!['k'], had, 'who comes in reads it from the space')
  a.p.stop(); a.now(['anna', 'bea', 'dario']); a.p.start(); touch(); const k = a.s.object('s', 'lock')!['k'] as string; assert.notEqual(k, had)
  // also while the others are at it
  await said(a); a.now(['anna', 'dario']); a.said.length = 0; a.s.change('s', 'm', { type: 'note', text: 'senza bea' }); const y = await said(a); assert.equal(await open(k, 's', 'anna', y), null)
  const last = a.s.object('s', 'lock')!['k'] as string; assert.ok(await open(last, 's', 'anna', y))
  a.said.length = 0; a.s.change('s', 'n', { type: 'note', text: 'senza carlo' }); const x = await said(a); assert.equal(await open(had, 's', 'anna', x), null); assert.ok(await open(last, 's', 'anna', x))
})

test('passing: what was told and never saved by who did it is saved by who has it, after a minute', async (t) => {
  const { a, b, f } = await pair(t); a.s.connect(null); a.s.change('s', 'n', { type: 'note', text: 'solo detto' }); const x = await said(a); assert.deepEqual(f.wrote, [])
  await b.p.came(x, 'anna'); let ahead = 0; const now = b.s.clock.now; (b.s.clock as { now: () => number }).now = () => now() + ahead
  await b.s.sync(); assert.equal((await f.read('s'))!.doc.objects['n'], undefined); ahead = 61_000; await b.s.sync(); assert.equal((await f.read('s'))!.doc.objects['n']?.['text']?.[0], 'solo detto')
})

test('passing: the key is not in a copy of everything, and a copy does not bring one', async (t) => {
  const { a } = await pair(t), k = a.s.object('s', 'lock')!['k'] as string, text = await (await exportAll(a.s)).text(); assert.ok(text.includes('Orto')); assert.ok(!text.includes(k) && !text.includes('"lock"'))
  const b = JSON.parse(text) as { docs: Doc[] }; write(b.docs.find((d) => d.id === 's')!, new Clock('zzzz', () => Date.now() + 1e6), 'lock', { type: 'lock', k: makeKey() }); await importAll(a.s, new Blob([JSON.stringify(b)])); assert.equal(a.s.object('s', 'lock')!['k'], k)
})

test('passing: before going away nobody is waited for, and what was only told is saved', async (t) => {
  const { a, b, f } = await pair(t); a.s.connect(null); a.s.change('s', 'n', { type: 'note', text: 'solo detto' }); await b.p.came(await said(a), 'anna')
  assert.deepEqual([...await b.s.onlyHere()], []); assert.equal((await f.read('s'))!.doc.objects['n']?.['text']?.[0], 'solo detto')
})

test('passing: what I do next to something only told is saved at once, with that as well', async (t) => {
  const { a, b, f } = await pair(t); a.s.connect(null); a.s.change('s', 'n', { type: 'note', text: 'solo detto' }); await b.p.came(await said(a), 'anna'); await b.s.sync()
  b.s.change('s', 'm', { type: 'note', text: 'mia' }); await b.s.flush(); const there = (await f.read('s'))!.doc.objects; assert.equal(there['m']?.['text']?.[0], 'mia'); assert.equal(there['n']?.['text']?.[0], 'solo detto'); assert.equal(b.s.pending, false)
})

test('passing: who has received it and closes the page at once still has it, and saves it at the next opening', async (t) => {
  const { a, b, f } = await pair(t); a.s.connect(null); a.s.change('s', 'n', { type: 'note', text: 'solo detto' }); await b.p.came(await said(a), 'anna'); await b.s.flush()
  assert.equal((await b.near.read('s'))!.doc.objects['n']?.['text']?.[0], 'solo detto'); assert.deepEqual(f.wrote, [])
  const again = await person('bea', f, undefined, b.near); await again.s.sync(); assert.equal((await f.read('s'))!.doc.objects['n']?.['text']?.[0], 'solo detto')
})

test('passing: who made it and comes back with an older copy puts nothing back, and misses nothing', async (t) => {
  const { a, b, f } = await pair(t); a.s.connect(null); a.s.change('s', 'n', { type: 'note', text: 'solo detto' }); await b.p.came(await said(a), 'anna'); await a.s.flush()
  // the other one goes on from there
  b.s.change('s', 'n', { text: 'cambiata' }); b.s.change('s', 'first', { _deleted: true }); await b.s.flush()
  const back = await person('anna', f, undefined, a.near); await back.s.flush(); await back.s.sync(); assert.equal(back.s.object('s', 'n')?.['text'], 'cambiata'); assert.equal(back.s.object('s', 'first'), undefined); assert.equal(back.s.pending, false)
  const there = (await f.read('s'))!.doc.objects; assert.equal(there['n']?.['text']?.[0], 'cambiata'); assert.equal(there['first']?.['_deleted']?.[0], true)
})

test('passing: who has been taken out is not listened to, even while the server still lets them in', async (t) => {
  const { a, b } = await pair(t); a.s.connect(null); a.s.change('s', 'n', { type: 'note', text: 'da fuori' }); const x = await said(a); b.now(['bea', 'carlo']); await b.p.came(x, 'anna'); assert.equal(b.s.object('s', 'n'), undefined)
  b.now(['anna', 'bea']); await b.p.came(x, 'anna'); assert.equal(b.s.object('s', 'n')?.['text'], 'da fuori')
})

test('passing: whatever the names are, what has arrived on the storage is not waited for any more', async (t) => {
  const { a, b, f } = await pair(t), odd = 'a b", c'; a.s.change('s', odd, { type: 'note', 'x y': 1 }); await b.p.came(await said(a), 'anna'); assert.equal(b.s.object('s', odd)?.type, 'note'); await a.s.flush(); await b.s.sync(); f.wrote.length = 0
  let ahead = 0; const now = b.s.clock.now; (b.s.clock as { now: () => number }).now = () => now() + ahead; ahead = 61_000; await b.s.sync(); await b.s.flush(); assert.deepEqual(f.wrote, []); assert.equal(b.s.aligned('s'), true, 'or it would come down again at every look, for ever')
})

test('passing: a copy of a space does not carry the key', async (t) => {
  const { a } = await pair(t), k = a.s.object('s', 'lock')!['k'] as string; a.s.change('s', 'in', { type: 'note', parent: 's', text: 'dentro' }); const id = await transplant(a.s, 's', 's', null, { x: 0, y: 0, r: 100 })
  const copy = JSON.stringify(a.s.doc(id)); assert.ok(copy.includes('dentro')); assert.ok(!copy.includes(k) && !copy.includes('"lock"'))
})
