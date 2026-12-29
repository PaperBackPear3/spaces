import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Clock, newDoc, write, type Doc } from '../../src/core/document.ts'
import { Store } from '../../src/core/store.ts'
import { MAP, build, findThing } from '../../src/map/scene.ts'
import type { StorageProvider } from '../../src/ports/storage.ts'
import { memory } from '../../src/storage/memory.ts'

const doc = (id: string, text = 'ciao'): Doc => { const d = newDoc(id); write(d, new Clock('test', () => 1), id, { type: 'space', name: id }); write(d, new Clock('test', () => 1), `${id}-note`, { type: 'note', text, parent: id }); return d }
const map = (...ids: string[]): Doc => { const d = newDoc(MAP); for (const id of ids) write(d, new Clock('test', () => 1), id, { type: 'place', x: 0, y: 0, r: 100 }); return d }

/** A storage that counts what is read and refuses the documents in `broken`. */
function watched(s: StorageProvider, broken = new Set<string>()): StorageProvider & { reads: string[] } {
  const reads: string[] = []
  return { ...s, reads, read(id) { reads.push(id); return broken.has(id) ? Promise.reject(new Error(`broken ${id}`)) : s.read(id) } }
}
const opened = async (near: StorageProvider, author = 'a') => {
  const s = new Store(near, new Clock(author)), errors: string[] = []
  s.onError = (e) => { errors.push((e as Error).message) }
  await s.open(MAP)
  return Object.assign(s, { errors })
}
const notes = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) } }

test('opening reads only the map, and each space once, when it is needed', async () => {
  const near = watched(memory([map('a', 'b'), doc('a'), doc('b')].map((d) => ({ doc: d })))), s = await opened(near)
  assert.deepEqual(near.reads, [MAP])
  const spaces = build(s, ['#ffffff'], new Map([['a', { name: 'Kept', color: '#123456' }]])).spaces
  assert.deepEqual(spaces.map((k) => [k.name, k.color, k.ready]), [['Kept', '#123456', false], ['', '#ffffff', false]])
  await Promise.all([s.load('a'), s.load('a')]); await s.load('a')
  assert.deepEqual(near.reads, [MAP, 'a'])
  assert.deepEqual(build(s, ['#ffffff']).spaces.map((k) => [k.name, k.ready, k.things.length]), [['a', true, 1], ['', false, 0]])
})

test('a document that cannot be read stops nothing but itself', async () => {
  const s = await opened(watched(memory([map('a', 'b'), doc('a'), doc('b')].map((d) => ({ doc: d }))), new Set(['a'])))
  await assert.rejects(s.load('a'))
  assert.equal((await s.load('b'))?.id, 'b')
  assert.deepEqual((await s.loadAll()).map((d) => d.id).sort(), ['b', MAP])
  assert.deepEqual(s.errors, ['broken a'])
  assert.equal(build(s, ['#ffffff']).spaces.length, 2, 'it stays on the map')
})

test('what is put in a space not read yet joins what was there', async () => {
  const near = memory([{ doc: map('a') }, { doc: doc('a') }]), s = await opened(near)
  s.change('a', 'new', { type: 'note', text: 'nuova', parent: 'a' })
  await s.flush()
  assert.deepEqual(Object.keys((await near.read('a'))!.doc.objects).sort(), ['a', 'a-note', 'new'])
  assert.equal(build(s, ['#ffffff']).spaces[0]!.things.length, 2)
})

test('a slow network does not delay saving on the device', async () => {
  const near = memory(), s = await opened(near)
  s.connect({ ...memory(), list: () => new Promise(() => {}) })
  void s.sync()
  s.change('a', 'a', { type: 'space', name: 'subito' }); void s.flush()
  await new Promise((ok) => setTimeout(ok, 20))
  assert.equal((await near.read('a'))?.doc.objects['a']!['name']![0], 'subito')
})

test('one document the far storage refuses does not stop the others; three in a row do', async () => {
  const ids = ['a', 'b', 'c', 'd', 'e'], far = memory(ids.map((id) => ({ doc: doc(id) })))
  const one = await opened(memory())
  one.connect(watched(far, new Set(['b']))); await one.sync()
  assert.deepEqual(ids.filter((id) => one.has(id)), ['a', 'c', 'd', 'e'])
  const down = watched(far, new Set(ids)), all = await opened(memory())
  all.connect(down); await all.sync()
  assert.equal(down.reads.length, 3)
})

test('the next visit does not download again what is already here', async () => {
  const near = memory([{ doc: map() }]), far = watched(memory(['a', 'b'].map((id) => ({ doc: doc(id) })))), kept = notes()
  const visit = async () => { const s = await opened(near); s.notes = kept; s.connect(far); far.reads.length = 0; await s.sync(); return s }
  await visit()
  assert.deepEqual(far.reads.sort(), ['a', 'b', MAP])
  const again = await visit()
  assert.deepEqual(far.reads, [])
  assert.equal(again.loaded('a'), false, 'nor read it from the device')
  await far.write(doc('b', 'cambiato')); await visit()
  assert.deepEqual(far.reads, ['b'])
})

test('what was changed without a network goes up at the next visit', async () => {
  const near = memory([{ doc: map() }]), store = memory([{ doc: doc('a') }]), kept = notes()
  const first = await opened(near); first.notes = kept; first.connect(store); await first.sync()
  first.connect({ ...store, signedIn: () => false })
  first.change('a', 'new', { type: 'note', text: 'in treno' }); await first.flush()
  const next = await opened(near); next.notes = kept; next.connect(store); await next.sync()
  assert.ok((await store.read('a'))!.doc.objects['new'])
})

test('a change in one space leaves the objects of the others as they were', async () => {
  const s = await opened(memory([map('a', 'b'), doc('a'), doc('b')].map((d) => ({ doc: d }))))
  await s.loadAll()
  const before = build(s, ['#ffffff'])
  s.change('a', 'a-note', { text: 'altro' })
  const after = build(s, ['#ffffff'])
  assert.equal(findThing(after, 'a-note')!.t.o['text'], 'altro')
  assert.equal(findThing(after, 'b-note')!.t.o, findThing(before, 'b-note')!.t.o)
  await s.flush()
})
