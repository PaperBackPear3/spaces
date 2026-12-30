import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Clock, newDoc, write, type Doc } from '../../src/core/document.ts'
import { Store } from '../../src/core/store.ts'
import { memory } from '../../src/storage/memory.ts'
import './italian.ts'
const settle = async () => { for (let i = 0; i < 8; i++) await new Promise((ok) => setImmediate(ok)) }
async function world() {
  const m = memory(), log: string[] = []; let hidden = true, ahead = 0, gate: Promise<void> | null = null
  const far = { ...m, pace: { rest: 5_000, longest: 15_000, look: 15_000, all: 180_000, together: { rest: 250, longest: 2_000, fresh: 1_000 } }, photos: { hidden: () => hidden, ask: async () => true },
    read: async (id: string) => { log.push(`read ${id}`); return m.read(id) }, write: async (d: Doc) => { log.push(`write ${d.id}`); const copy = structuredClone(d); if (gate) await gate; return m.write(copy) }, version: async (id: string) => { log.push(`version ${id}`); return m.version!(id) },
    listFiles: async (id: string) => { log.push(`files ${id}`); return m.listFiles(id) }, putFile: async (d: string, r: string, b: Blob) => { log.push(`put ${d}`); return m.putFile(d, r, b) } }
  const s = new Store(memory(), new Clock('anna', () => Date.now() + ahead)); s.onError = (e) => { throw e }; await s.open(); s.connect(far as never); s.change('s', 's', { type: 'space', name: 'Orto' }); await s.flush(); await s.sync(); s.together = 's'
  return { s, m, far, log, take: () => log.splice(0), show: () => { hidden = false }, later: (ms: number) => { ahead += ms }, hold: () => { let go = () => {}; gate = new Promise((ok) => { go = () => { gate = null; ok() } }); return () => go() } }
}
const photo = async (w: Awaited<ReturnType<typeof world>>) => { const ref = await w.s.putFile('s', new Blob(['foto'])); w.s.change('s', 'p', { type: 'photo', ref }); return ref }
const bea = new Clock('bea', () => Date.now() + 10)
const told = (id: string, text: string) => { const d = newDoc('s'); write(d, bea, id, { type: 'note', text }); return d }
const there = async (w: Awaited<ReturnType<typeof world>>) => (await w.m.read('s'))!.doc.objects

test('meet: with pictures missing, looks and rounds neither read nor write', async () => {
  const w = await world(); await photo(w); await w.s.flush(); await settle(); w.take(); assert.equal(w.s.aligned('s'), false)
  for (let i = 0; i < 20; i++) { w.later(16_000); await w.s.pulse('s'); await settle(); if (i % 5 === 0) await w.s.sync() }
  const l = w.take(); assert.deepEqual(l.filter((x) => /read|write|put/.test(x)), [])
})
test('meet: opened sends the pictures, also with something only told, which is not lost', async () => {
  const w = await world(), ref = await photo(w); await w.s.flush(); await settle(); w.s.take(told('b', 'detto')); w.show(); w.s.opened('s'); await w.s.flush(); await settle()
  assert.ok((await w.m.listFiles('s')).includes(ref)); w.later(61_000); await w.s.sync(); assert.equal((await there(w))['b']?.['text']?.[0], 'detto'); await w.s.sync(); assert.equal(w.s.aligned('s'), true)
})
test('meet: opened while a save is on its way', async () => {
  const w = await world(), ref = await photo(w), go = w.hold(), f = w.s.flush(); await settle(); w.s.opened('s'); await settle(); go(); await f; await settle();
  w.show(); await w.s.flush(); w.later(16_000); await w.s.pulse('s'); await settle(); await settle(); await w.s.sync(); assert.ok((await w.m.listFiles('s')).includes(ref)); await w.s.sync(); assert.equal(w.s.aligned('s'), true)
})
test('meet: told while my save is on its way: not mine, not lost', async () => {
  const w = await world(); w.s.change('s', 'a', { type: 'note', text: 'mia' }); const go = w.hold(), f = w.s.flush(); await settle(); w.s.take(told('b', 'detto')); go(); await f; await settle()
  assert.equal((await there(w))['b'], undefined); assert.equal(w.s.pending, false); assert.equal(w.s.aligned('s'), false); w.take(); await w.s.sync(); assert.ok(!w.take().includes('write s')); w.later(61_000); await w.s.sync(); assert.equal((await there(w))['b']?.['text']?.[0], 'detto'); await w.s.sync(); assert.equal(w.s.aligned('s'), true)
})
test('meet: the same with a picture of mine that cannot leave', async () => {
  const w = await world(); await photo(w); await w.s.flush(); w.s.take(told('b', 'detto')); await w.s.sync(); assert.equal((await there(w))['b'], undefined); w.later(61_000); w.take(); await w.s.sync(); assert.equal((await there(w))['b']?.['text']?.[0], 'detto'); w.take(); await w.s.sync(); await w.s.sync(); assert.deepEqual(w.take().filter((x) => /read|write/.test(x)), [])
})
