import assert from 'node:assert/strict'
import { test } from 'node:test'
import './italian.ts'
import { Clock, newId } from '../../src/core/document.ts'
import { Store } from '../../src/core/store.ts'
import { tabs, type Tab } from '../../src/core/tabs.ts'
import type { StorageProvider } from '../../src/ports/storage.ts'
import { memory } from '../../src/storage/memory.ts'
import { drive } from '../../src/storage/drive/index.ts'
import { CONFIG, FakeBrowser, FakeDrive } from './fake-drive.ts'

/** A device with its storage, a far one, and two documents: one of them with a picture. */
async function device() {
  const near = memory(), d = new FakeDrive(), far = drive(CONFIG, new FakeBrowser(d, 'anna')), s = new Store(near, new Clock('a')), id = newId()
  s.onError = () => {}; const kept = new Map<string, string>()
  s.notes = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => void kept.set(k, v), removeItem: (k) => void kept.delete(k) }
  await far.prepare(); await far.signIn(); await s.open('map'); s.connect(far)
  s.change('map', id, { type: 'place' }); const ref = await s.putFile(id, new Blob(['mare'])); s.change(id, 'p', { type: 'photo', ref })
  return { near, d, far, s, id, ref }
}
const all = async (s: StorageProvider) => (await s.list()).map((e) => e.id).sort()
const written = (d: FakeDrive) => JSON.stringify([...d.files.values()].map((f) => [f.id, f.trashed, f.rev]))

test('leaving: what is certainly over there goes from here, and over there nothing is touched', async () => {
  const { near, d, s, id } = await device()
  assert.equal((await s.onlyHere()).size, 0); const before = written(d), asked = d.log.length
  s.close(); assert.deepEqual(await s.unsent('drive'), []); await s.empty('nobody'); assert.equal(await near.label!.read(), 'nobody')
  assert.deepEqual(await all(near), []); assert.deepEqual(await near.listFiles(id), []); assert.equal(written(d), before); assert.equal(d.log.length, asked, 'it is not even told')
  // what is still in memory does not come back
  s.change(id, 'p', { x: 3 }); s.absorb({ ...s.doc(id)! }); await s.flush(); assert.deepEqual(await all(near), []); assert.equal(written(d), before)
})

test('leaving: a document that does not arrive is named, with the reason, and nothing goes', async () => {
  const { near, d, s, id } = await device(); await s.onlyHere(); s.change(id, 'p', { x: 3 })
  for (let i = 0; i < 9; i++) d.refuse(/^PATCH \/upload/, 403, 'storageQuotaExceeded')
  const left = await s.onlyHere(); assert.deepEqual([...left.keys()], [id]); assert.match((left.get(id) as Error).message, /Lo spazio su Google Drive è finito/)
  assert.deepEqual(await s.unsent('drive'), [id]); await assert.rejects(s.empty('nobody'), 'it has to be closed first'); assert.deepEqual(await all(near), ['map', id].sort())
})

test('leaving: a picture that is no longer over there is put back first, and if it cannot the space stays', async () => {
  const { d, far, s, id, ref } = await device(); await s.onlyHere()
  const lose = () => { far.listFiles = async () => { far.listFiles = real; return [] } }, real = far.listFiles
  lose(); const put = far.putFile; let sent = ''
  far.putFile = async (_doc, r) => { sent = r }; assert.equal((await s.onlyHere()).size, 0); assert.equal(sent, ref)
  lose(); far.putFile = async () => { throw new Error('no room') }; assert.deepEqual([...(await s.onlyHere()).keys()], [id]); far.putFile = put; assert.ok(d)
})

test('leaving: without an answer from over there, what was known before is not believed', async () => {
  const { near, d, far, s, id } = await device(); assert.equal((await s.onlyHere()).size, 0)
  const no = () => { for (let i = 0; i < 40; i++) d.refuse(/./, 403, 'insufficientPermissions') }
  no(); assert.deepEqual([...(await s.onlyHere()).keys()], [id], 'its picture cannot be looked for')
  near.listFiles = async () => []; no(); await assert.rejects(s.onlyHere(), 'also when every document was the same a moment ago')
  s.connect(null); await assert.rejects(s.onlyHere()); assert.ok(far)
})

test('leaving: something changed after looking stops it', async () => {
  const { s, id } = await device(); assert.equal((await s.onlyHere()).size, 0); s.change(id, 'p', { x: 9 }); s.close(); assert.deepEqual(await s.unsent('drive'), [id])
  s.reopen(); assert.equal((await s.onlyHere()).size, 0); s.close(); assert.deepEqual(await s.unsent('drive'), [])
})

test('leaving: with nobody to ask, only what has a note of having arrived counts as over there', async () => {
  const { near, far, s, id } = await device(); assert.deepEqual([...await s.unsent('drive')].sort(), ['map', id].sort(), 'never sent'); assert.equal(s.sent(), false)
  await s.onlyHere(); s.connect(null); assert.deepEqual(await s.unsent('drive'), []); assert.deepEqual(await s.unsent(), []); assert.equal(s.sent(), true)
  assert.deepEqual([...await s.unsent('another')].sort(), ['map', id].sort(), 'a note of another storage says nothing')
  // changed here with nobody to send it to, by this tab or by another one
  s.change(id, 'p', { x: 9 }); assert.deepEqual(await s.unsent('drive'), [id]); await s.flush(); assert.deepEqual(await s.unsent('drive'), [id])
  const more = newId(); await near.write({ ...s.doc(id)!, id: more }); assert.deepEqual([...await s.unsent('drive')].sort(), [id, more].sort())
  s.notes = null; assert.equal((await s.unsent('drive')).length, 3, 'without the notes nothing is certain'); assert.ok(far)
})

test('leaving: what is still on its way over there is not waited for', async () => {
  const { near, far, s, id } = await device(); await s.onlyHere(); s.change(id, 'p', { x: 5 }); far.write = () => new Promise(() => {}); void s.flush(); await new Promise((ok) => setImmediate(ok))
  s.close(); await s.empty('nobody'); assert.deepEqual(await all(near), [])
})

test('leaving: what arrives over there after the emptying leaves no note here', async () => {
  const { far, s, id } = await device(); await s.onlyHere(); let arrived = (): void => {}; const real = far.write; far.write = async (d) => { await new Promise<void>((ok) => { arrived = ok }); return real(d) }
  const kept = new Map<string, string>(); s.change(id, 'p', { x: 5 }); const sent = s.flush(); for (let i = 0; i < 50; i++) await new Promise((ok) => setImmediate(ok))
  s.close(); s.notes = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => void kept.set(k, v), removeItem: (k) => void kept.delete(k) }; arrived(); await sent; assert.deepEqual([...kept], [])
})

test('leaving: if the device refuses, everything is still here and goes on working', async () => {
  const { near, s, id } = await device(); await s.onlyHere(); s.close(); near.empty = async () => { throw new Error('busy') }
  await assert.rejects(s.empty('nobody'), /busy/); s.reopen(); s.change(id, 'p', { x: 4 }); await s.flush()
  assert.equal((await near.read(id))!.doc.objects['p']!['x']![0], 4); assert.equal(s.aligned(id), true)
})

test('leaving: a tab that did not hear writes nothing more on the device', async () => {
  const { near, far, s, id } = await device(); await s.onlyHere(); await near.empty!(); s.over = () => true
  s.change(id, 'p', { x: 5 }); await s.flush(); await s.sync(); await s.getFile(id, 'none'); assert.deepEqual(await all(near), []); assert.ok(far)
})

test('leaving: only a storage on the device can be emptied', async () => {
  assert.equal(drive(CONFIG, new FakeBrowser(new FakeDrive(), 'anna')).signOut !== undefined, true)
  assert.equal(drive(CONFIG, new FakeBrowser(new FakeDrive(), 'anna')).empty, undefined)
  const { pretend } = await import('../../src/storage/pretend.ts'); assert.equal(pretend(memory()).empty, undefined)
})

/** So many steps, and not so many milliseconds: a busy computer changes nothing. */
const steps = async (ms: number): Promise<void> => { for (let i = 0; i < ms / 10; i++) await new Promise((ok) => setImmediate(ok)) }
/** Tabs that hear each other, one step later, as in a browser. */
function room() {
  const all: { onmessage: ((e: MessageEvent) => void) | null }[] = []
  return (t: Partial<Tab>) => {
    const c = { onmessage: null as ((e: MessageEvent) => void) | null, postMessage(data: unknown) { for (const o of all) if (o !== c) setImmediate(() => o.onmessage?.({ data: structuredClone(data) } as MessageEvent)) } }
    all.push(c); return tabs({ onSaved() {}, settle: async () => [], onLeft() {}, ...t }, c, steps)
  }
}

test('tabs: alone there is nobody to wait for; with others they save first and say what is on its way', async () => {
  const join = room(), a = join({}); assert.deepEqual(await a.settle(), [])
  const saved: string[] = []; join({ settle: async () => { saved.push('b'); return ['mare.webm'] } }); join({ settle: async () => { saved.push('c'); return [] } })
  assert.deepEqual(await a.settle(), ['mare.webm']); assert.deepEqual(saved.sort(), ['b', 'c'])
})

test('tabs: one that does not manage to save is not taken for ready', async () => {
  const join = room(), a = join({}); join({ settle: () => Promise.reject(new Error('full')) }); assert.equal(await a.settle(), null)
})

test('tabs: they hear what was saved, and that somebody has left', async () => {
  const join = room(), a = join({ onSaved: () => assert.fail('not to oneself') }), heard: string[] = []; join({ onSaved: (id) => heard.push(id), onLeft: () => heard.push('left') })
  a.saved('map'); a.left(); await steps(100); assert.deepEqual(heard, ['map', 'left'])
})
