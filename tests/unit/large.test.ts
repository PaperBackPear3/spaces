import assert from 'node:assert/strict'
import { test } from 'node:test'
import './italian.ts'
import { exportAll } from '../../src/core/backup.ts'
import { Clock, newDoc, newId, write, type Doc } from '../../src/core/document.ts'
import { Store } from '../../src/core/store.ts'
import { NotMine, belongs, canTake, keepWith } from '../../src/map/big.ts'
import { transplant } from '../../src/map/transplant.ts'
import { drive, type DriveProvider } from '../../src/storage/drive/index.ts'
import type { StorageProvider } from '../../src/ports/storage.ts'
import { memory } from '../../src/storage/memory.ts'
import { CONFIG, FakeBrowser, FakeDrive } from './fake-drive.ts'

const MB = 1024 * 1024
const seat = async (d: FakeDrive, user: string) => { const browser = new FakeBrowser(d, user), s = drive(CONFIG, browser); await s.prepare(); await s.signIn(); return { browser, s } }
const space = (id: string): Doc => { const x = newDoc(id); write(x, new Clock('t'), id, { type: 'space', name: 'Orto' }); return x }
const video = (size = 20 * MB) => new Blob([new Uint8Array(size).map((_, i) => i >> 12)], { type: 'video/mp4' })
const fileOf = (d: FakeDrive, way: string | null) => d.files.get(way!.replace('drive.', ''))!
const big = (d: FakeDrive) => [...d.files.values()].filter((f) => f.appProperties['kind'] === 'big')
const folderOf = (d: FakeDrive, id: string) => [...d.files.values()].find((f) => f.appProperties['kind'] === 'folder' && f.appProperties['doc'] === id)!
/** Anna's shared space, with Bruno in. */
async function together(role: 'writer' | 'reader' = 'writer') {
  const d = new FakeDrive(), anna = await seat(d, 'anna'), bruno = await seat(d, 'bruno'), id = newId()
  await anna.s.write(space(id)); const { link, page } = await anna.s.sharing.invite(id, 'Orto'); d.share(page.split('/').pop()!, 'bruno', role)
  await bruno.s.sharing.accept(new URL(link).hash.replace('#invite=', '')); return { d, anna, bruno, id }
}
const large = (s: DriveProvider) => s.large!

test('big files: in pieces, by itself, and the pictures of the space do not leave again', async () => {
  const { d, anna, id } = await together(), before = d.log.length, parts: number[] = [], v = video()
  const way = await large(anna.s).send(id, v, 'mare.mp4', (p) => parts.push(Math.round(p * 100))), f = fileOf(d, way)
  assert.deepEqual(Buffer.compare(Buffer.from(f.content), Buffer.from(await v.arrayBuffer())), 0); assert.equal(f.name, 'mare.mp4'); assert.equal(f.mimeType, 'video/mp4')
  assert.deepEqual(parts, [40, 80]); assert.equal(d.log.slice(before).filter((l) => l.startsWith('PATCH')).length, 0)
  assert.deepEqual(f.parents, [folderOf(d, id).id]); assert.equal(large(anna.s).page(way!), `https://drive.google.com/file/d/${f.id}/view`)
})

test('big files: only an id becomes an address', () => {
  const l = large(drive(CONFIG, new FakeBrowser(new FakeDrive(), 'anna')))
  for (const w of ['', 'drive.', 'https://evil.example', 'drive.../../evil', 'drive.aaaaaaaaaaaa/../x', 'drive.aaaaaaaaaaaa?x=1', 'javascript:alert(1)', 'other.aaaaaaaaaaaa', `drive.${'a'.repeat(101)}`]) assert.equal(l.page(w), null, w)
})

test('big files: the line drops, and it goes on from where it was', async () => {
  const { d, anna, id } = await together(), v = video()
  const PUT = /^PUT \/upload/
  d.next(PUT, () => {}); d.next(PUT, () => { throw new TypeError('Failed to fetch') }) // the second piece never arrives
  const before = d.log.length, way = await large(anna.s).send(id, v, 'mare.mp4')
  assert.equal(fileOf(d, way).content.length, v.size); assert.equal(big(d).length, 1)
  assert.equal(d.log.slice(before).filter((l) => PUT.test(l)).length, 5, 'three pieces, one lost, one question')
  // the last piece arrived, only its answer did not
  let n = 0; const real = d.fetch; Object.assign(d, { fetch: async (u: string, i: RequestInit) => { const r = await real(u, i); if (i.method === 'PUT' && ++n === 3) throw new TypeError('Failed to fetch'); return r } })
  assert.ok(await large(anna.s).send(id, v, 'sole.mp4')); assert.equal(big(d).length, 2)
})

test('big files: one that cannot get through, or is stopped, leaves nothing', async () => {
  const { d, anna, id } = await together()
  for (let i = 0; i < 5; i++) d.next(/^PUT \/upload/, () => { throw new TypeError('Failed to fetch') })
  await assert.rejects(large(anna.s).send(id, video(), 'mare.mp4'), /controlla la connessione/); assert.equal(big(d).length, 0)
  let pieces = 0; assert.equal(await large(anna.s).send(id, video(), 'mare.mp4', () => { pieces++ }, () => pieces > 0), null); assert.equal(big(d).length, 0)
  d.refuse(/^POST \/upload/, 403, 'storageQuotaExceeded'); await assert.rejects(large(anna.s).send(id, video(), 'mare.mp4'), /è finito/); assert.equal(big(d).length, 0)
})

test('big files: a guest adds one to the folder of the space, and it is theirs', async () => {
  const { d, anna, bruno, id } = await together(), way = await large(bruno.s).send(id, video(), 'mare.mp4'), f = fileOf(d, way)
  assert.equal(f.owner, 'bruno'); assert.deepEqual(f.parents, [folderOf(d, id).id])
  assert.equal(await large(bruno.s).mine(way!), true); assert.equal(await large(anna.s).mine(way!), false)
  // for the app of whoever made the space it is not there, and nothing breaks
  await large(anna.s).hold(id, [way!]); assert.equal(f.appProperties['doc'], id); assert.ok((await anna.s.list()).some((e) => e.id === id))
  // not even when Anna has picked it in Google's window, and so could
  d.grant(f.id, 'anna'); const mine = newId(); await anna.s.write(space(mine)); await large(anna.s).hold(mine, [way!]); assert.equal(f.appProperties['doc'], id); assert.deepEqual(f.parents, [folderOf(d, id).id])
})

test('big files: who may only look is told', async () => {
  const { d, bruno, id } = await together('reader')
  await assert.rejects(large(bruno.s).send(id, video(), 'mare.mp4'), /Chiedi a chi ha creato lo spazio/); assert.equal(big(d).length, 0)
})

test('big files: a space shared before there were any tells its folder at the next change', async () => {
  const { d, anna, bruno, id } = await together(), doc = [...d.files.values()].find((f) => f.appProperties['kind'] === 'doc' && f.appProperties['doc'] === id)!
  delete doc.appProperties['folder']; await anna.s.list(); await bruno.s.list()
  await assert.rejects(large(bruno.s).send(id, video(), 'mare.mp4'), /Chiedi a chi ha creato/)
  await anna.s.write(space(id)); assert.equal(doc.appProperties['folder'], folderOf(d, id).id); assert.ok(await large(bruno.s).send(id, video(), 'mare.mp4'))
  const before = d.log.length; await anna.s.write(space(id)); assert.equal(d.log.length - before, 1, 'once')
})

test('big files: added first and shared later, it gets into the folder', async () => {
  const d = new FakeDrive(), { s } = await seat(d, 'anna'), id = newId(); await s.write(space(id))
  const way = await large(s).send(id, video(), 'mare.mp4'); const own = folderOf(d, id); assert.deepEqual(fileOf(d, way).parents, [own.id]); assert.equal(own.shared.size, 0)
  await s.sharing.invite(id, 'Orto'); assert.deepEqual(fileOf(d, way).parents, [folderOf(d, id).id])
})

/** A space with a big file, in the store of the app. */
const app = (near: StorageProvider, d: FakeDrive) => { const s = new Store(near, new Clock('anna', () => d.now)); s.belongs = (doc, way) => belongs(s, doc, way); return s }
async function inStore() {
  const { d, anna, id } = await together(), s = app(memory(), d); await s.open(); s.connect(anna.s); await s.sync()
  const way = (await large(anna.s).send(id, video(), 'mare.mp4'))!; s.change(id, 'v', { type: 'file', name: 'mare.mp4', big: way, parent: id }); keepWith(s, way, id); await s.flush()
  return { d, s, id, way, f: fileOf(d, way) }
}

test('big files: they follow their document, and come back with it', async () => {
  const { d, s, id, way, f } = await inStore(), to = newId()
  s.change(to, to, { type: 'space', name: 'Altrove' }); s.change(to, 'v', { type: 'file', name: 'mare.mp4', big: way, parent: to }); s.remove(id, 'v'); keepWith(s, way, to); await s.flush()
  assert.equal(f.appProperties['doc'], to); assert.deepEqual(f.parents, [folderOf(d, to).id]); assert.equal(folderOf(d, to).shared.size, 0, 'who is in the other space does not see it any more')
  s.remove(to, 'v'); s.remove(id, 'v', false); keepWith(s, way, id); await s.flush(); assert.equal(f.appProperties['doc'], id); assert.deepEqual(f.parents, [folderOf(d, id).id])
  const before = d.log.length; s.change(id, 'n', { type: 'note', text: 'x' }); await s.flush(); assert.equal(d.log.slice(before).some((l) => l.includes(f.id)), false, 'nothing to ask when nothing moved')
})

test('big files: the space it came from is thrown away, and it stays', async () => {
  for (const first of ['the old one goes first', 'the new one is saved first']) {
    const { d, s, id, way, f } = await inStore(), to = newId(), fill = () => { s.change(to, to, { type: 'space', name: 'Altrove' }); s.change(to, 'v', { type: 'file', name: 'mare.mp4', big: way, parent: to }); keepWith(s, way, to) }
    if (first.startsWith('the new')) { fill(); await s.flush() }
    s.trashed = new Set([id]); s.people = () => []; await s.far!.remove(id); if (first.startsWith('the old')) { assert.equal(f.trashed, true); fill(); await s.flush() }
    assert.equal(f.trashed, false, first); assert.equal(f.appProperties['doc'], to); assert.equal([...d.files.values()].filter((x) => x.appProperties['doc'] === id && !x.trashed && x.appProperties['kind'] !== 'folder').length, 0)
  }
})

/** Anna in the app, with two spaces she shares with Bruno. What he writes in one of them arrives at the next round. */
async function twoSpaces() {
  const a = await inStore(), { d, s } = a, other = newId(); s.change(other, other, { type: 'space', name: 'Altrove' }); await s.flush()
  const anna = s.far as DriveProvider, bruno = await seat(d, 'bruno'), { link, page } = await anna.sharing.invite(other, 'Altrove'); d.share(page.split('/').pop()!, 'bruno'); await bruno.s.sharing.accept(new URL(link).hash.replace('#invite=', ''))
  let n = 0; const writes = async (way: string) => { const { doc } = (await bruno.s.read(other))!; write(doc, new Clock('bruno', () => d.now), `card${++n}`, { type: 'file', name: 'gatto.mp4', big: way, parent: other }); await bruno.s.write(doc); await s.sync(); assert.equal(s.object(other, `card${n}`)?.['big'], way, 'the card has arrived') }
  return { ...a, other, writes }
}
const as = (f: { appProperties: object; parents: string[]; trashed: boolean }) => structuredClone({ labels: f.appProperties, parents: f.parents, trashed: f.trashed })

test('big files: a card from somebody else cannot take the file of another space of mine', async () => {
  const { d, s, id, other, writes } = await twoSpaces(), own = [...d.files.values()].filter((f) => f.appProperties['doc'] === id && f.appProperties['kind'] !== 'big'), were = own.map(as)
  assert.equal(own.length, 3, 'the space, its pictures and its folder')
  for (const f of own) { await writes(`drive.${f.id}`); await large(s.far as DriveProvider).hold(other, [`drive.${f.id}`]) }
  assert.deepEqual(own.map(as), were); for (const f of own) assert.equal(await large(s.far as DriveProvider).mine(`drive.${f.id}`), false, 'nor taken along with the card')
  assert.ok((await s.far!.list()).some((e) => e.id === id))
})

test('big files: a card from somebody else cannot pull here one that is in another space of mine', async () => {
  const { d, s, f, way, id, writes } = await twoSpaces(), was = as(f); folderOf(d, id).shared.delete('bruno')
  await writes(way); assert.deepEqual(as(f), was)
  // not even once its card is gone, or its space: it was never taken there by me
  s.remove(id, 'v'); await s.flush(); await writes(way); assert.deepEqual(as(f), was)
  await s.far!.remove(id); assert.equal(f.trashed, true); s.trashed = new Set([id]); await writes(way); assert.equal(f.trashed, true); assert.deepEqual(f.parents, was.parents)
})

test('big files: moving a card of somebody else takes nothing of mine along', async () => {
  const { d, s, f, way, other, writes } = await twoSpaces(), was = as(f), to = newId(); await writes(way)
  assert.ok(s.people(other).length > 1); await assert.rejects(canTake(s, other, way), NotMine)
  // even where I am alone, where a card goes without its file
  const alone = newId(); s.change(alone, alone, { type: 'space', name: 'Mio' }); s.change(alone, 'x', { type: 'file', name: 'gatto.mp4', big: way, parent: alone }); s.change(to, to, { type: 'space', name: 'Altro' }); assert.equal(await canTake(s, alone, way), false)
  await transplant(s, alone, alone, { id: to, doc: to }, { x: 0, y: 0, r: 1 }); await s.flush(); await s.sync(); assert.deepEqual(as(f), was)
})

test('big files: one I threw away by hand stays in the bin', async () => {
  const { d, s, id, f, way } = await inStore(); f.trashed = true
  s.change(id, 'n', { type: 'note', text: 'x' }); keepWith(s, way, id); await s.flush(); await s.sync(); assert.equal(f.trashed, true)
  const again = app(s.near, d), { s: far } = await seat(d, 'anna'); await again.open(); await again.load('map'); again.connect(far); await again.sync(); assert.equal(f.trashed, true)
})

test('big files: a whole space moved takes them along, back again when undone, and after opening the app again', async () => {
  const { d, s, id, f, way } = await inStore(), was = f.parents, to = newId(), taken: string[] = []; s.people = () => []
  s.change(to, to, { type: 'space', name: 'Altrove' }); await transplant(s, id, id, { id: to, doc: to }, { x: 0, y: 0, r: 1 }, taken); assert.deepEqual(taken, [way]); await s.flush(); assert.equal(f.appProperties['doc'], to); assert.deepEqual(f.parents, [folderOf(d, to).id]); assert.equal(folderOf(d, to).shared.size, 0)
  // undone: nothing has changed in the space it came from, and yet it goes back
  keepWith(s, way, id); await s.flush(); assert.equal(f.appProperties['doc'], id); assert.deepEqual(f.parents, was)
  // moved, and closed before Drive knew: the next visit ends it
  s.connect(null); keepWith(s, way, to); await s.flush(); assert.equal(f.appProperties['doc'], id)
  const again = app(s.near, d), { s: far } = await seat(d, 'anna'); await again.open(); await again.load('map'); again.connect(far); await again.sync(); assert.equal(f.appProperties['doc'], to)
})

test('big files: the backup names them, and nothing of them is on the device', async () => {
  const { d, s, id, way } = await inStore(); assert.deepEqual(await s.near.listFiles(id), [])
  const before = d.log.filter((l) => l.startsWith('GET')).length, b = JSON.parse(await (await exportAll(s)).text()) as { docs: Doc[]; files: unknown[] }
  const v = b.docs.find((x) => x.id === id)!.objects['v']!; assert.equal(v['name']![0], 'mare.mp4'); assert.equal(v['big']![0], way); assert.deepEqual(b.files, []); assert.equal(d.log.filter((l) => l.startsWith('GET')).length, before)
})
