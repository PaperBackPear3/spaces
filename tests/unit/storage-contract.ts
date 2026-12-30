import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Clock, newDoc, newId, write, type Doc } from '../../src/core/document.ts'
import { Store } from '../../src/core/store.ts'
import type { StorageProvider } from '../../src/ports/storage.ts'
import { memory } from '../../src/storage/memory.ts'

const bytes = async (b: Blob | null): Promise<number[] | null> => b && [...new Uint8Array(await b.arrayBuffer())]
const sample = (id = newId(), text = 'ciao'): Doc => {
  const d = newDoc(id)
  write(d, new Clock('test'), 'o1', { type: 'note', text })
  return d
}

/** A store on its own device. The error handler fails the test: nothing may go wrong in silence. */
export async function device(author: string, far: StorageProvider): Promise<Store> {
  const s = new Store(memory(), new Clock(author))
  s.onError = (e) => { throw e }
  await s.open()
  s.connect(far)
  return s
}

/**
 * What the app expects from any storage. A new provider only has to pass this:
 * `storageContract('name', () => provider)`, with an empty and signed-in provider each time.
 */
export function storageContract(name: string, create: () => StorageProvider | Promise<StorageProvider>): void {
  const check = (title: string, f: (s: StorageProvider) => Promise<void>) => test(`${name}: ${title}`, async () => f(await create()))

  check('is signed in, and signing in again does nothing', async (s) => {
    await s.signIn()
    assert.equal(s.signedIn(), true)
  })

  check('starts empty and says null for what is missing', async (s) => {
    assert.deepEqual(await s.list(), [])
    assert.equal(await s.read('missing'), null)
    assert.equal(await s.getFile('missing', 'x'), null)
    assert.deepEqual(await s.listFiles('missing'), [])
  })

  check('reads what it wrote, with the version it returned', async (s) => {
    const d = sample(), version = await s.write(d)
    assert.deepEqual(await s.read(d.id), { doc: d, version })
  })

  check('changes version at every change, and only then', async (s) => {
    const d = sample(), seen = new Set([await s.write(d)])
    for (const text of ['uno', 'due', 'tre']) seen.add(await s.write(sample(d.id, text)))
    assert.equal(seen.size, 4)
    const now = (await s.read(d.id))!.version
    assert.equal((await s.list()).find((e) => e.id === d.id)?.version, now)
    assert.equal((await s.list()).find((e) => e.id === d.id)?.version, now)
  })

  check('when it can tell the version of one document, it is the one of the list', async (s) => {
    if (!s.version) return
    const d = sample()
    assert.equal(await s.version(d.id), null)
    const first = await s.write(d); await s.write(sample())
    assert.equal(await s.version(d.id), first)
    const next = await s.write(sample(d.id, 'altro'))
    assert.equal(await s.version(d.id), next); assert.notEqual(next, first)
    assert.equal((await s.list()).find((e) => e.id === d.id)?.version, next)
    await s.remove(d.id)
    assert.equal(await s.version(d.id), null)
  })

  check('replaces the whole document', async (s) => {
    const d = sample()
    await s.write(d)
    await s.write(newDoc(d.id))
    assert.deepEqual((await s.read(d.id))!.doc, newDoc(d.id))
  })

  check('lists every document once', async (s) => {
    const ids = [newId(), newId(), 'map']
    for (const id of ids) { await s.write(sample(id)); await s.write(sample(id, 'di nuovo')) }
    assert.deepEqual((await s.list()).map((e) => e.id).sort(), ids.sort())
  })

  check('removes, also twice', async (s) => {
    const d = sample(), other = sample()
    await s.write(d); await s.write(other)
    await s.remove(d.id)
    await s.remove(d.id)
    await s.remove('missing')
    assert.equal(await s.read(d.id), null)
    assert.deepEqual((await s.list()).map((e) => e.id), [other.id])
  })

  check('empties at once, when it can', async (s) => {
    if (!s.empty) return
    const d = sample(); await s.write(d); await s.putFile(d.id, 'x', new Blob(['x'])); await s.empty()
    assert.deepEqual(await s.list(), []); assert.deepEqual(await s.listFiles(d.id), []); await s.write(d); assert.equal((await s.list()).length, 1)
  })

  check('gives files back byte by byte, with their type', async (s) => {
    const d = sample(), all = Uint8Array.from({ length: 256 }, (_, i) => i)
    await s.write(d)
    await s.putFile(d.id, 'binary', new Blob([all, all], { type: 'image/webp' }))
    await s.putFile(d.id, 'empty', new Blob([]))
    await s.putFile(d.id, 'text', new Blob(['perché 🌊'], { type: 'text/plain' }))
    const b = await s.getFile(d.id, 'binary')
    assert.deepEqual(await bytes(b), [...all, ...all])
    assert.equal(b!.type, 'image/webp')
    assert.deepEqual(await bytes(await s.getFile(d.id, 'empty')), [])
    assert.equal(await (await s.getFile(d.id, 'text'))!.text(), 'perché 🌊')
    assert.equal(await s.getFile(d.id, 'missing'), null)
    assert.deepEqual((await s.listFiles(d.id)).sort(), ['binary', 'empty', 'text'])
  })

  check('takes the same file twice without harm, and many at the same time', async (s) => {
    const d = sample(), refs = Array.from({ length: 8 }, (_, i) => `f${i}`)
    await s.write(d)
    await Promise.all([...refs, ...refs].map((r) => s.putFile(d.id, r, new Blob([r]))))
    assert.deepEqual((await s.listFiles(d.id)).sort(), refs)
    for (const r of refs) assert.equal(await (await s.getFile(d.id, r))!.text(), r)
  })

  check('keeps files of different documents apart', async (s) => {
    const a = sample(), b = sample()
    await s.write(a); await s.write(b)
    await s.putFile(a.id, 'x', new Blob(['a'])); await s.putFile(b.id, 'x', new Blob(['b']))
    assert.equal(await (await s.getFile(a.id, 'x'))!.text(), 'a')
    assert.equal(await (await s.getFile(b.id, 'x'))!.text(), 'b')
  })

  check('keeps what it does not understand', async (s) => {
    const d = {
      ...newDoc(newId()), fromTheFuture: { a: [1, null, 'è'] },
      objects: { z: { type: ['hologram', '1'], depth: [{ deep: [true, 0.1, -1e21] }, '2'], __odd: [null, '3'] }, a: {} },
    } as unknown as Doc
    await s.write(d)
    assert.equal(JSON.stringify((await s.read(d.id))!.doc), JSON.stringify(d))
  })

  check('two stores on it end up equal after changes made at the same time', async (s) => {
    const a = await device('a', s), b = await device('b', s), id = newId()
    a.change(id, 'o1', { type: 'note', text: 'di a', x: 1 })
    await a.flush()
    await b.sync()
    a.change(id, 'o1', { text: 'ancora a' }); a.change(id, 'o2', { type: 'note', text: 'nuovo di a' })
    b.change(id, 'o1', { x: 2 }); b.change(id, 'o3', { type: 'note', text: 'nuovo di b' })
    await Promise.all([a.flush(), b.flush()])
    for (let i = 0; i < 3; i++) { await a.sync(); await b.sync() }
    assert.deepEqual(a.doc(id), b.doc(id))
    assert.deepEqual((await s.read(id))!.doc, a.doc(id))
    assert.equal(a.object(id, 'o1')!['text'], 'ancora a')
    assert.equal(a.object(id, 'o1')!['x'], 2)
    assert.equal(b.object(id, 'o2')!['text'], 'nuovo di a')
    assert.equal(a.object(id, 'o3')!['text'], 'nuovo di b')
  })
}
