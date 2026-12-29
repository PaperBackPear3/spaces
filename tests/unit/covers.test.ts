import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Clock, newDoc, write } from '../../src/core/document.ts'
import { Store } from '../../src/core/store.ts'
import { transplant } from '../../src/map/transplant.ts'
import { memory } from '../../src/storage/memory.ts'

const space = () => { const d = newDoc('orto'); write(d, new Clock('a', () => 1), 'orto', { type: 'space', name: 'Orto' }); return d }
const withFile = async () => {
  const s = new Store(memory([{ doc: space() }]), new Clock('anna'))
  await s.open(); await s.load('orto')
  const ref = await s.putFile('orto', new Blob(['the file'])), cover = await s.putFile('orto', new Blob(['its picture']))
  s.change('orto', 'f', { type: 'file', name: 'semi.txt', ref, cover, parent: 'orto' })
  return { s, ref, cover }
}

test('covers: they travel with the file, and are seen without it', async () => {
  const { s, ref, cover } = await withFile(), far = memory(), asked: string[] = []
  s.connect(far); await s.flush(); await s.sync()
  assert.deepEqual((await far.listFiles('orto')).sort(), [ref, cover].sort())
  const other = new Store(memory(), new Clock('marco'))
  await other.open(); other.connect({ ...far, getFile: (d, r) => { asked.push(r); return far.getFile(d, r) } }); await other.sync()
  assert.equal(await (await other.getFile('orto', String(other.object('orto', 'f')?.['cover'])))?.text(), 'its picture')
  assert.deepEqual(asked, [cover])
})

test('files: one only looked at is not kept, and one that is here is not asked for again', async () => {
  const { s, ref } = await withFile(), far = memory(), asked: string[] = []
  s.connect(far); await s.flush(); await s.sync()
  const near = memory(), other = new Store(near, new Clock('marco'))
  await other.open(); other.connect({ ...far, getFile: (d, r) => { asked.push(r); return far.getFile(d, r) } }); await other.sync()
  assert.equal(await (await other.getFile('orto', ref, false))?.text(), 'the file'); assert.equal(await near.getFile('orto', ref), null)
  assert.equal(await (await other.getFile('orto', ref))?.text(), 'the file'); assert.equal(await (await near.getFile('orto', ref))?.text(), 'the file')
  assert.equal(await (await other.getFile('orto', ref, false))?.text(), 'the file'); assert.deepEqual(asked, [ref, ref])
})

test('covers: a space taken elsewhere has them, and one missing does not stop it', async () => {
  const { s } = await withFile()
  s.change('orto', 'g', { type: 'file', name: 'altro.txt', ref: await s.putFile('orto', new Blob(['x'])), cover: 'lost', parent: 'orto' })
  const to = await transplant(s, 'orto', 'orto', null, { x: 0, y: 0, r: 1 }), all = Object.keys(s.doc(to)!.objects).map((id) => s.object(to, id)!)
  const f = all.find((o) => o['name'] === 'semi.txt')!, g = all.find((o) => o['name'] === 'altro.txt')!
  assert.equal(await (await s.getFile(to, String(f['cover'])))?.text(), 'its picture'); assert.equal(await (await s.getFile(to, String(f['ref'])))?.text(), 'the file')
  assert.equal(g['cover'], undefined); assert.ok(await s.getFile(to, String(g['ref'])))
})
