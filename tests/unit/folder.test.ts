// One folder with everything in it: what is new goes there, and what was there before is moved in. `old` makes a Drive as 0.8.0 left it.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import './italian.ts'
import { Clock, newDoc, newId, write, type Doc } from '../../src/core/document.ts'
import { Store } from '../../src/core/store.ts'
import { ties } from '../../src/map/ties.ts'
import { NotShown, transplant } from '../../src/map/transplant.ts'
import { memory } from '../../src/storage/memory.ts'
import { pretend } from '../../src/storage/pretend.ts'
import { drive, type DriveProvider } from '../../src/storage/drive/index.ts'
import { add, build, readIndex, type Index } from '../../src/storage/drive/pack.ts'
import { MAP_WAITS, SHARED_MOVES } from '../../src/storage/drive/places.ts'
import { CONFIG, FakeBrowser, FakeDrive } from './fake-drive.ts'

const FOLDER = 'application/vnd.google-apps.folder', JSON_TYPE = 'application/json', PACK = 'application/x-spaces-pack'
type File = FakeDrive['files'] extends Map<string, infer F> ? F : never
/** With `on`, what others can open is moved in too: one day it will be (`SHARED_MOVES`), so it is tried both ways. */
const seat = async (d: FakeDrive, user: string, on?: boolean): Promise<DriveProvider> => { const s = drive(CONFIG, new FakeBrowser(d, user), on); await s.prepare(); await s.signIn(); return s }
const say = (id: string, name: string, text = 'ciao'): Doc => { const x = newDoc(id); write(x, new Clock('t'), id, { type: 'space', name }); write(x, new Clock('t'), 'n', { type: 'note', text }); return x }
const all = (d: FakeDrive) => [...d.files.values()].filter((f) => !f.trashed)
const homes = (d: FakeDrive, user = 'anna') => all(d).filter((f) => f.owner === user && f.appProperties['kind'] === 'spaces')
const of = (d: FakeDrive, id: string, kind: string) => all(d).filter((f) => f.appProperties['doc'] === id && f.appProperties['kind'] === kind)
const texts = (f: File) => Object.values((JSON.parse(new TextDecoder().decode(f.content)) as Doc).objects).map((o) => o['text']?.[0]).filter(Boolean)
/** Where it is, from the top. */
const path = (d: FakeDrive, f: File): string => { const p = d.files.get(f.parents[0]!); return p ? `${path(d, p)}/${f.name}` : f.name }
const paths = (d: FakeDrive) => all(d).map((f) => path(d, f)).sort()
const sees = (d: FakeDrive, user: string) => all(d).filter((f) => { for (let x: File | undefined = f; x; x = d.files.get(x.parents[0]!)) if (x.shared.has(user)) return true; return false }).map((f) => f.name).sort()

let n = 0
function put(d: FakeDrive, f: Partial<File> & Pick<File, 'name' | 'mimeType'>, user = 'anna'): File {
  const x: File = { id: `oldfile${String(++n).padStart(6, '0')}`, owner: user, createdTime: new Date(d.now).toISOString(), rev: n, content: new Uint8Array(), trashed: false, parents: [`root-${user}`], appProperties: {}, shared: new Map(), granted: new Set([user]), ...f }
  d.now += 1000; d.files.set(x.id, x); return x
}
/** A space as 0.8.0 left it: two loose files, or in a folder of its own when it was shared. */
async function old(d: FakeDrive, id: string, name: string, withIt: readonly string[] = [], user = 'anna') {
  const to = withIt.length ? put(d, { name, mimeType: FOLDER, appProperties: { doc: id, kind: 'folder' }, shared: new Map(withIt.map((u) => [u, 'writer'])) }, user) : undefined, at = to ? { parents: [to.id] } : {}
  const pack = put(d, { name: `${name} – immagini.pack`, mimeType: PACK, appProperties: { doc: id, kind: 'pack' }, content: new Uint8Array(await build(id, [], []).arrayBuffer()), ...at }, user)
  const doc = put(d, { name: id === 'map' ? 'Mappa.json' : `${name}.json`, mimeType: JSON_TYPE, appProperties: { doc: id, kind: 'doc' }, content: new TextEncoder().encode(JSON.stringify(say(id, name, `testo di ${name}`))), ...at }, user)
  if (to) for (const u of withIt) for (const f of [doc, pack]) f.granted.add(u)
  return { doc, pack, folder: to }
}
/** One device: the store of the app, with my map. */
async function device(d: FakeDrive, user: string, name = user, on?: boolean) {
  const kept = new Map<string, string>(), s = new Store(memory(), new Clock(name, () => d.now)), far = await seat(d, user, on), errors: string[] = []; s.onError = (e) => { errors.push((e as Error).message) }
  Object.assign(s, { notes: { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) } })
  await s.open('map'); far.ties!.use(ties(s, () => undefined, (id) => { const o = s.object(id, id)?.['name']; return typeof o === 'string' ? o : undefined })); s.connect(far)
  return { s, far, errors, async round() { await s.sync(); await s.flush(); await far.tidy() } }
}

test('who starts finds one new thing: the folder, with everything in it', async () => {
  const d = new FakeDrive(), a = await device(d, 'anna'), id = newId()
  a.s.change('map', id, { type: 'place' }); a.s.change(id, id, { type: 'space', name: 'Vacanza' }); await a.round()
  assert.deepEqual(paths(d), ['spaces', 'spaces/Mappa', 'spaces/Vacanza', 'spaces/Vacanza/Vacanza'], 'and no file for the photos: there are none')
  a.s.change(id, 'p', { type: 'photo', ref: await a.s.putFile(id, new Blob(['mare'])) }); await a.round()
  assert.deepEqual(paths(d).slice(-2), ['spaces/Vacanza/Vacanza', 'spaces/Vacanza/Vacanza – foto']); assert.equal(all(d).filter((f) => f.parents[0] === 'root-anna').length, 1)
  const again = await device(d, 'anna', 'b'); await again.round(); assert.equal(again.s.object(id, id)?.['name'], 'Vacanza'); assert.equal(await (await again.far.getFile(id, String(again.s.object(id, 'p')!['ref'])))!.text(), 'mare'); assert.deepEqual([...a.errors, ...again.errors], [])
})

test('what was there moves in: nothing lost, nothing twice, and nothing written again', async () => {
  const d = new FakeDrive(), ids = [newId(), newId(), newId()]; await old(d, 'map', 'x'); for (const [i, id] of ids.entries()) await old(d, id, `S${i}`)
  const before = all(d).map((f) => [f.id, f.rev, f.content] as const), a = await device(d, 'anna'); await a.round()
  assert.deepEqual(paths(d), ['Mappa.json', 'spaces', 'spaces/S0', 'spaces/S0/S0', 'spaces/S0/S0 – foto', 'spaces/S1', 'spaces/S1/S1', 'spaces/S1/S1 – foto', 'spaces/S2', 'spaces/S2/S2', 'spaces/S2/S2 – foto', 'x – immagini.pack'])
  // my map only gets what is learnt of the files: the others are the same files, with the same things inside
  for (const [id, rev, content] of before) if (d.files.get(id)!.appProperties['doc'] !== 'map') { assert.equal(d.files.get(id)!.rev, rev); assert.equal(d.files.get(id)!.content, content) }
  assert.equal(d.log.some((l) => l.startsWith('DELETE')), false); assert.equal([...d.files.values()].some((f) => f.trashed), false)
  // the folders are written on my map as well, once; then only the list is asked for, as before
  await a.round(); const from = d.log.length; await a.round(); assert.ok(d.log.slice(from).every((l) => l === 'GET /drive/v3/files'), d.log.slice(from).join('\n'))
  assert.deepEqual(a.errors, [])
})

for (const on of [false, true]) for (const lost of [false, true]) test(`it can stop at any request, ${lost ? 'also when only the answer is lost' : 'before it arrives'}, and the next time it ends${on ? ', shared ones too' : ''}`, async () => {
  for (let stop = 0, more = true; more; stop++) {
    assert.ok(stop < 60, 'it never ends')
    const d = new FakeDrive(), one = newId(), two = newId(); await old(d, 'map', 'x'); await old(d, one, 'Uno'); await old(d, two, 'Due', ['bruno'])
    const a = await seat(d, 'anna', on); await a.list(); const real = d.fetch; let left = stop, cut = false
    Object.assign(d, { fetch: async (u: string, i: RequestInit) => { if (!cut && left-- > 0) return real(u, i); if (!cut && lost) await real(u, i); cut = true; throw new TypeError('Failed to fetch') } })
    await a.tidy(); Object.assign(d, { fetch: real }); more = cut
    // another device finds everything, wherever it had got to, and Bruno what he had and nothing else
    const b = await device(d, 'anna', 'b', on); await b.s.sync(); assert.deepEqual([one, two].map((id) => b.s.object(id, 'n')?.['text']), ['testo di Uno', 'testo di Due'], `stopped after ${stop}`)
    assert.deepEqual(sees(d, 'bruno'), ['Due', 'Due – immagini.pack', 'Due.json'])
    await b.round(); await b.round(); assert.deepEqual(b.errors, []); assert.equal(homes(d).length, 1, `one folder, stopped after ${stop}`)
    for (const id of [one, two]) for (const kind of ['doc', 'pack', 'folder']) { const l = of(d, id, kind); assert.equal(l.length, 1, `${kind}, stopped after ${stop}`); assert.match(path(d, l[0]!), on || id === one ? /^spaces\// : /^Due/) }
    if (!more) assert.ok(stop > 6, 'it has really gone through all of them')
  }
})

test('two devices together make one folder, and move everything once', async () => {
  const d = new FakeDrive(), ids = [newId(), newId(), newId(), newId()]; for (const [i, id] of ids.entries()) await old(d, id, `S${i}`)
  const a = await device(d, 'anna', 'a'), b = await device(d, 'anna', 'b'); await Promise.all([a.s.sync(), b.s.sync()]); await Promise.all([a.far.tidy(), b.far.tidy()])
  for (let i = 0; i < 2; i++) { await a.round(); await b.round() }
  assert.equal(homes(d).length, 1); for (const [i, id] of ids.entries()) { assert.equal(of(d, id, 'doc').length, 1); assert.equal(path(d, of(d, id, 'doc')[0]!), `spaces/S${i}/S${i}`) }
  a.s.change(ids[0]!, 'a', { type: 'note', text: 'da a' }); await a.round(); await b.round(); assert.equal(b.s.object(ids[0]!, 'a')?.['text'], 'da a'); assert.deepEqual([...a.errors, ...b.errors], [])
})

test('two devices make the same folders at the very same moment: one of each is left, and it is the one with the things in it', async () => {
  const d = new FakeDrive(), ids = [newId(), newId(), newId()]; for (const [i, id] of ids.entries()) await old(d, id, `S${i}`)
  await (await seat(d, 'anna')).tidy() // nothing is known yet: nothing to do
  const a = await seat(d, 'anna'), b = await seat(d, 'anna'); await a.list(); await b.list()
  // each waits for the other before making a folder, so both make it
  const real = d.fetch; let waiting: (() => void)[] = []; Object.assign(d, { fetch: async (u: string, i: RequestInit) => { if (i.method === 'POST' && String(i.body).includes(FOLDER)) await new Promise<void>((ok) => { waiting.push(ok); if (waiting.length === 2) { for (const go of waiting) go(); waiting = [] } else setTimeout(ok, 40) }); return real(u, i) } })
  await Promise.all([a.tidy(), b.tidy()]); Object.assign(d, { fetch: real }); for (const s of [a, b]) { await s.list(); await s.tidy() }
  assert.equal(homes(d).length, 1); for (const [i, id] of ids.entries()) { assert.equal(of(d, id, 'folder').length, 1, `S${i}`); for (const k of ['doc', 'pack']) assert.deepEqual(of(d, id, k)[0]!.parents, [of(d, id, 'folder')[0]!.id]) }
  assert.ok([...d.files.values()].some((f) => f.trashed && f.appProperties['doc']), 'it has really happened'); for (const f of d.files.values()) if (f.trashed) assert.equal(f.mimeType, FOLDER)
})

test('the folder of everything is never shared, nor the map: who is let into a space sees only that one', async () => {
  const d = new FakeDrive(), a = await device(d, 'anna'), one = newId(), two = newId(); a.s.change('map', one, { type: 'place' }); for (const [id, name] of [[one, 'Uno'], [two, 'Due']] as const) a.s.change(id, id, { type: 'space', name }); await a.round()
  await a.far.sharing.add(one, 'Uno', 'bruno@example.com', (l) => l); assert.deepEqual(sees(d, 'bruno'), ['Uno', 'Uno', 'Uno – foto']); await a.far.sharing.open(two, 'Due'); assert.equal(homes(d)[0]!.shared.size, 0); assert.deepEqual(sees(d, 'anyone'), ['Due', 'Due', 'Due – foto'])
  await assert.rejects(a.far.sharing.invite('map', 'x'), /solo tua/)
})

test('one shared before stays open to the same people, with the same invite', async () => {
  const d = new FakeDrive(), id = newId(), { doc, pack, folder } = await old(d, id, 'Orto', ['bruno', 'carla']), before = sees(d, 'bruno').length, a = await device(d, 'anna', 'anna', true); await a.round()
  assert.deepEqual([...folder!.shared], [['bruno', 'writer'], ['carla', 'writer']]); assert.equal(path(d, doc), 'spaces/Orto/Orto.json'); assert.equal(sees(d, 'bruno').length, before); assert.equal(sees(d, 'dario').length, 0)
  const b = await device(d, 'bruno'); await b.round(); assert.equal(b.far.photos!.hidden(id), false, 'who had both files chooses nothing'); b.s.change(id, 'b', { type: 'note', text: 'da bruno' }); await b.round(); await a.round(); assert.equal(a.s.object(id, 'b')?.['text'], 'da bruno')
  // the same invite, for somebody who had not come in yet
  folder!.shared.set('dario', 'writer'); const c = await seat(d, 'dario'); assert.deepEqual(await c.sharing.accept(`drive.${doc.id}.${pack.id}`), { id }); assert.equal(homes(d, 'bruno').length, 1, 'only for his own map'); assert.deepEqual(b.errors, [])
})

test('something shared is not moved when it would change who can open it', async () => {
  const d = new FakeDrive(), id = newId(), other = newId(), { folder } = await old(d, id, 'Orto', ['bruno']), loose = await old(d, other, 'Casa')
  // Anna has put one in a folder she shares with her family, and has opened one file of the other to somebody
  const family = put(d, { name: 'Famiglia', mimeType: FOLDER, shared: new Map([['zia', 'reader']]), granted: new Set() }); folder!.parents = [family.id]; loose.doc.shared.set('dario', 'reader')
  const a = await device(d, 'anna', 'anna', true); await a.round(); assert.deepEqual(folder!.parents, [family.id]); assert.equal(sees(d, 'zia').length, 4); assert.deepEqual(loose.doc.parents, ['root-anna']); assert.deepEqual(sees(d, 'dario'), ['Casa.json'])
  a.s.change(id, 'a', { type: 'note', text: 'ancora' }); await a.round(); assert.ok(texts(of(d, id, 'doc')[0]!).includes('ancora')); assert.deepEqual(a.errors, [])
})

test('a private file is not put in a folder that others can open, not even for a moment', async () => {
  const d = new FakeDrive(), id = newId(), { pack, folder } = await old(d, id, 'Orto', ['bruno']); pack.parents = ['root-anna']; const seen = sees(d, 'bruno').length, a = await device(d, 'anna', 'anna', true); let tried = false
  const real = d.fetch; Object.assign(d, { fetch: (u: string, i: RequestInit) => { if (i.method === 'PATCH' && u.includes(pack.id) && u.includes('addParents')) tried = true; return real(u, i) } })
  await a.round(); assert.match(path(d, folder!), /^spaces\//); assert.equal(tried, false); assert.deepEqual(pack.parents, ['root-anna']); assert.equal(sees(d, 'bruno').length, seen)
})

test('if after moving it others can open it, or somebody no longer can, it goes back', async () => {
  const d = new FakeDrive(), id = newId(), { folder } = await old(d, id, 'Orto', ['bruno']), a = await device(d, 'anna', 'anna', true); await a.s.sync()
  const real = d.fetch; Object.assign(d, { fetch: async (u: string, i: RequestInit) => { const r = await real(u, i); if (i.method !== 'PATCH' || !u.includes(folder!.id) || !u.includes('addParents')) return r; const f = await r.json() as { permissions: unknown[] }; return Response.json({ ...f, permissions: f.permissions.slice(0, 1) }) } })
  await a.far.tidy(); assert.deepEqual(folder!.parents, ['root-anna']); assert.equal(folder!.appProperties['home'], undefined); const from = d.log.length; await a.far.tidy(); assert.equal(d.log.length, from, 'and is left alone')
})

test('the folder of everything shared by hand while things are going in: they come back out', async () => {
  const d = new FakeDrive(), id = newId(), { doc } = await old(d, 'map', 'x'); await old(d, id, 'Casa'); const a = await device(d, 'anna'); await a.round(); d.now += MAP_WAITS + 60_000
  const b = await seat(d, 'anna'); await b.list(); await b.tidy(); const late = await old(d, newId(), 'Tardi'), c = await seat(d, 'anna'); doc.parents = ['root-anna']
  const real = d.fetch; let shared = false; Object.assign(d, { fetch: async (u: string, i: RequestInit) => { if (i.method === 'PATCH' && u.includes('addParents') && !shared) { shared = true; homes(d)[0]!.shared.set('bruno', 'writer') } return real(u, i) } })
  await c.list(); await c.tidy(); assert.ok(shared); assert.deepEqual(doc.parents, ['root-anna'], 'my map is mine'); assert.equal(doc.shared.size, 0); assert.ok(late)
})

test('the folder of everything shared by hand: nothing private goes in any more, and the map comes out, the same file', async () => {
  const d = new FakeDrive(), a = await device(d, 'anna'), one = newId(), two = newId(); a.s.change('map', one, { type: 'place' }); a.s.change('map', 'p', { type: 'photo', ref: await a.s.putFile('map', new Blob(['faccia'])) }); a.s.change(one, one, { type: 'space', name: 'Uno' }); await a.round()
  const map = of(d, 'map', 'doc')[0]!, was = homes(d)[0]!; was.shared.set('bruno', 'writer'); assert.ok(sees(d, 'bruno').includes('Mappa'))
  // a device of hers that has never been here: it must not find an empty map, nor make another
  const b = await device(d, 'anna', 'b'); await b.s.sync(); assert.ok(b.s.object('map', one)); await b.far.tidy()
  await a.round(); a.s.change(two, two, { type: 'space', name: 'Due' }); a.s.change('map', two, { type: 'place' }); await a.round(); await b.round()
  assert.deepEqual(of(d, 'map', 'doc').map((f) => f.id), [map.id]); assert.deepEqual(sees(d, 'bruno'), ['Uno', 'Uno', 'spaces'], 'what was in there, less the map'); assert.equal(homes(d).length, 2); assert.ok(b.s.object('map', two)); assert.equal(await (await b.far.getFile('map', String(b.s.object('map', 'p')!['ref'])))!.text(), 'faccia')
  // and it stays there, whatever is done to the first one
  const at = [...map.parents]; assert.notDeepEqual(at, [was.id]); for (const again of [false, true, false]) { if (again) was.shared.set('bruno', 'writer'); else was.shared.clear(); await a.round(); await b.round(); assert.deepEqual(map.parents, at) }
  assert.deepEqual([...a.errors, ...b.errors], [])
})

test('shared by hand before the map is out, and it stops at any request: the map is one, and is found', async () => {
  for (let stop = 0, more = true; more; stop++) {
    assert.ok(stop < 40); const d = new FakeDrive(), a = await device(d, 'anna'), one = newId(); a.s.change('map', one, { type: 'place' }); await a.round(); homes(d)[0]!.shared.set('bruno', 'writer')
    const b = await seat(d, 'anna'); await b.list(); const real = d.fetch; let left = stop, cut = false; Object.assign(d, { fetch: async (u: string, i: RequestInit) => { if (!cut && left-- > 0) return real(u, i); if (!cut) await real(u, i); cut = true; throw new TypeError('Failed to fetch') } })
    await b.tidy(); Object.assign(d, { fetch: real }); more = cut; const c = await device(d, 'anna', 'c'); await c.s.sync(); assert.ok(c.s.object('map', one), `stopped after ${stop}`); await c.round(); await c.round(); assert.equal(of(d, 'map', 'doc').length, 1); assert.ok(!sees(d, 'bruno').includes('Mappa'), `stopped after ${stop}`)
  }
})

/* ---------- what others can open, for now, stays where it is ---------- */

test('what others can already open is not touched: same places, same people, and nothing is asked to change it', async () => {
  assert.equal(SHARED_MOVES, false, 'to turn it on, first the trial with two real accounts: tests/real')
  const d = new FakeDrive(), mine = newId(), names = ['cartella', 'link', 'file', 'dentro', 'sciolto'], ids = names.map(() => newId()); await old(d, 'map', 'x'); await old(d, mine, 'Mio')
  const [folder, link, file, within, loose] = [await old(d, ids[0]!, 'A', ['bruno']), await old(d, ids[1]!, 'B', ['bruno']), await old(d, ids[2]!, 'C'), await old(d, ids[3]!, 'D', ['x']), await old(d, ids[4]!, 'E')]
  link.folder!.shared = new Map([['anyone', 'reader']]); file.doc.shared.set('bruno', 'writer'); within.folder!.shared.clear(); within.doc.shared.set('bruno', 'reader'); loose.pack.shared.set('bruno', 'reader')
  const theirs = [folder, link, file, within, loose].flatMap((x) => [x.doc, x.pack, ...(x.folder ? [x.folder] : [])]), look = () => JSON.stringify(theirs.map((f) => [f.id, f.name, f.parents, [...f.shared], f.appProperties, f.rev])), before = look(), changed: string[] = [], real = d.fetch
  Object.assign(d, { fetch: (u: string, i: RequestInit) => { if (i.method !== 'GET') changed.push(u); return real(u, i) } })
  const s = await seat(d, 'anna'); for (let i = 0; i < 3; i++) { await s.list(); await s.tidy() }
  assert.equal(look(), before); for (const f of theirs) assert.ok(!changed.some((u) => u.includes(f.id)), f.name); assert.match(path(d, of(d, mine, 'doc')[0]!), /^spaces\//, 'the others do go in')
  // with a name of its own now, and used as always
  const a = await device(d, 'anna'); await a.round(); a.s.change(ids[0]!, ids[0]!, { name: 'A nuovo' }); await a.round(); await a.round(); assert.equal(folder.folder!.name, 'A'); assert.deepEqual(folder.folder!.parents, ['root-anna']); assert.deepEqual(a.errors, [])
  // one made inside and shared later is already in its place
  const next = newId(); a.s.change(next, next, { type: 'space', name: 'Nuovo' }); await a.round(); await a.far.sharing.add(next, 'Nuovo', 'bruno@example.com', (l) => l); await a.round(); assert.equal(path(d, of(d, next, 'doc')[0]!), 'spaces/Nuovo/Nuovo'); assert.ok(sees(d, 'bruno').includes('Nuovo'))
})

test('who can open it is not known: it is not moved, and a folder like that is not used', async () => {
  const d = new FakeDrive(), one = newId(), two = newId(), blind = new Set<string>(), real = d.fetch; let everyHome = false
  Object.assign(d, { fetch: async (u: string, i: RequestInit) => { const r = await real(u, i); if (!r.headers.get('Content-Type')?.includes('json') || u.includes('alt=media')) return r; const x = await r.json() as { files?: { id: string }[]; id?: string }; for (const f of [x, ...x.files ?? []]) if (f.id && (blind.has(f.id) || (everyHome && d.files.get(f.id)?.appProperties['kind'] === 'spaces'))) delete (f as { permissions?: unknown }).permissions; return Response.json(x, { status: r.status }) } })
  const map = await old(d, 'map', 'x'), a = await old(d, one, 'Uno'), b = await old(d, two, 'Due'); for (const x of [map, a]) blind.add(x.doc.id)
  let s = await device(d, 'anna'); await s.round(); assert.equal(s.s.object('map', 'n')?.['text'], 'testo di x', 'it is still my map'); d.now += MAP_WAITS + 60_000; s = await device(d, 'anna', 'b'); await s.round()
  assert.deepEqual([map.doc.parents, a.doc.parents, a.pack.parents], [['root-anna'], ['root-anna'], ['root-anna']]); assert.match(path(d, b.doc), /^spaces\/Due\//); assert.equal(of(d, 'map', 'doc').length, 1)
  const first = homes(d)[0]!; everyHome = true; const c = await device(d, 'anna', 'c'), three = newId(), four = newId(); await c.round(); for (const [id, name] of [[three, 'Tre'], [four, 'Quattro']] as const) { c.s.change(id, id, { type: 'space', name }); await c.round() }
  assert.equal(homes(d).length, 2, 'one other, not one each time'); for (const id of [three, four]) assert.notDeepEqual(of(d, id, 'folder')[0]!.parents, [first.id]); assert.deepEqual([...s.errors, ...c.errors], [])
})

test('somebody is let into a file by hand while things are going in: that file is not moved', async () => {
  const d = new FakeDrive(), id = newId(), { doc, pack } = await old(d, id, 'Orto'), s = await seat(d, 'anna'); await s.list(); doc.shared.set('bruno', 'writer'); await s.tidy(); assert.deepEqual(doc.parents, ['root-anna']); await s.list(); await s.tidy()
  assert.deepEqual(doc.parents, ['root-anna']); assert.deepEqual([...doc.shared], [['bruno', 'writer']]); assert.deepEqual(sees(d, 'bruno'), ['Orto.json']); assert.equal(pack.shared.size, 0)
})

test('somebody who had it is missing only later: seen at the next look, it goes back', async () => {
  const d = new FakeDrive(), id = newId(), { folder } = await old(d, id, 'Orto', ['bruno', 'carla']), s = await seat(d, 'anna', true); await s.list(); await s.tidy(); assert.match(path(d, folder!), /^spaces\//)
  folder!.shared.delete('bruno'); await s.tidy(); assert.match(path(d, folder!), /^spaces\//, 'nothing new is known'); await s.list(); await s.tidy(); assert.deepEqual(folder!.parents, ['root-anna']); await s.list(); await s.tidy(); assert.deepEqual(folder!.parents, ['root-anna'], 'and stays')
  // also when it was only one file in it that had been opened to them
  const third = newId(), f = await old(d, third, 'Conti', ['bruno']); f.doc.shared.set('dario', 'reader'); const e = await seat(d, 'anna', true); await e.list(); await e.tidy(); assert.match(path(d, f.doc), /^spaces\//); f.doc.shared.clear(); await e.list(); await e.tidy(); assert.deepEqual(f.folder!.parents, ['root-anna'])
  // let in is not missing
  const other = newId(), two = await old(d, other, 'Casa', ['bruno']), b = await seat(d, 'anna', true); await b.list(); await b.tidy(); two.folder!.shared.set('carla', 'writer'); await b.list(); await b.tidy(); assert.match(path(d, two.folder!), /^spaces\//)
})

test('Drive asks to slow down, with a 403: it is not a refusal of that space, and the next look goes on', async () => {
  for (const reason of ['userRateLimitExceeded', 'rateLimitExceeded', 'dailyLimitExceeded']) {
    const d = new FakeDrive(), ids = [newId(), newId(), newId()]; for (const [i, id] of ids.entries()) await old(d, id, `S${i}`)
    const s = await seat(d, 'anna'); await s.list(); const real = d.fetch; let asked = 0; Object.assign(d, { fetch: async (u: string, i: RequestInit) => { if (i.method !== 'PATCH' || !u.includes('addParents')) return real(u, i); asked++; return Response.json({ error: { errors: [{ reason }] } }, { status: 403 }) } })
    await s.tidy(); assert.ok(asked > 0 && asked < 8, `${reason}: one is tried, not all of them (${asked})`); Object.assign(d, { fetch: real }); await s.list(); await s.tidy(); for (const id of ids) for (const k of ['doc', 'pack']) assert.match(path(d, of(d, id, k)[0]!), /^spaces\//, reason)
  }
  // this one is about one space only: the others go on
  const d = new FakeDrive(), ids = [newId(), newId()], first = await old(d, ids[0]!, 'A'); await old(d, ids[1]!, 'B'); const s = await seat(d, 'anna'); await s.list(); const real = d.fetch
  Object.assign(d, { fetch: async (u: string, i: RequestInit) => (i.method === 'PATCH' && u.includes(first.doc.id) ? Response.json({ error: { errors: [{ reason: 'insufficientFilePermissions' }] } }, { status: 403 }) : real(u, i)) }); await s.tidy(); assert.match(path(d, of(d, ids[1]!, 'doc')[0]!), /^spaces\//)
})

test('moved or renamed by hand, everything is still found, and stays where it was put', async () => {
  const d = new FakeDrive(), a = await device(d, 'anna'), id = newId(), next = newId(); a.s.change('map', id, { type: 'place' }); a.s.change(id, id, { type: 'space', name: 'Uno' }); await a.round()
  const home = homes(d)[0]!, folder = of(d, id, 'folder')[0]!, mine = put(d, { name: 'Documenti', mimeType: FOLDER, granted: new Set() }); home.name = 'Le mie cose'; home.parents = [mine.id]; folder.name = 'Casa al mare'; folder.parents = ['root-anna']
  const b = await device(d, 'anna', 'b'); await b.round(); b.s.change(id, 'n', { type: 'note', text: 'ancora' }); b.s.change(next, next, { type: 'space', name: 'Due' }); b.s.change(id, id, { name: 'Uno nuovo' }); await b.round(); await b.round()
  assert.deepEqual(paths(d), ['Casa al mare', 'Casa al mare/Uno nuovo', 'Documenti', 'Documenti/Le mie cose', 'Documenti/Le mie cose/Due', 'Documenti/Le mie cose/Due/Due', 'Documenti/Le mie cose/Mappa']); await a.round(); assert.equal(a.s.object(id, 'n')?.['text'], 'ancora'); assert.deepEqual([...a.errors, ...b.errors], [])
})

test('a space renamed in the app has the new name there too, at the next look', async () => {
  const d = new FakeDrive(), a = await device(d, 'anna'), id = newId(); a.s.change(id, 'n', { type: 'note', text: 'x' }); await a.round(); assert.ok(paths(d).some((p) => /^spaces\/Spazio \w+$/.test(p)))
  a.s.change(id, id, { type: 'space', name: 'Vacanza' }); await a.round(); await a.round(); assert.deepEqual(paths(d), ['spaces', 'spaces/Vacanza', 'spaces/Vacanza/Vacanza'].concat(paths(d).filter((p) => p.endsWith('Mappa'))).sort())
  const from = d.log.length; a.s.change(id, 'n', { text: 'y' }); await a.s.flush(); assert.deepEqual(d.log.slice(from).map((l) => l.split(' ')[0]), ['GET', 'PATCH'], 'a save costs what it did')
})

test('a space thrown away takes its folder along, but not one where others have been', async () => {
  const d = new FakeDrive(), a = await seat(d, 'anna'), one = newId(), two = newId(); await a.write(say(one, 'Uno')); await a.write(say(two, 'Due')); await a.sharing.invite(two, 'Due')
  for (const id of [one, two]) await a.remove(id); assert.deepEqual(paths(d), ['spaces', 'spaces/Due']); await a.write(say(one, 'Uno')); assert.deepEqual(paths(d), ['spaces', 'spaces/Due', 'spaces/Uno', 'spaces/Uno/Uno'])
})

/* ---------- my map, and an app of before still open somewhere ---------- */

test('the map goes in after the other devices have had the time to be opened again', async () => {
  const d = new FakeDrive(); await old(d, 'map', 'x'); await old(d, newId(), 'Uno'); const a = await device(d, 'anna'); await a.round(); assert.ok(paths(d).includes('Mappa.json'))
  d.now += MAP_WAITS - 60_000; const b = await device(d, 'anna', 'b'); await b.round(); assert.ok(paths(d).includes('Mappa.json')); d.now += 120_000
  const c = await device(d, 'anna', 'c'); await c.round(); assert.deepEqual(paths(d).filter((p) => /Mappa|x –/.test(p)), ['spaces/Mappa.json', 'spaces/x – immagini.pack']); await c.round(); assert.equal(c.s.object('map', 'n')?.['text'], 'testo di x'); assert.deepEqual(c.errors, [])
})

test('a second map made by an app of before is read together with mine, and never written', async () => {
  const d = new FakeDrive(), a = await device(d, 'anna'); a.s.change('map', 'p1', { type: 'place', x: 1 }); a.s.change('map', 'gone', { type: 'place', x: 1 }); a.s.change('map', 'p0', { type: 'photo', ref: await a.s.putFile('map', new Blob(['mia'])) }); await a.round(); a.s.change('map', 'gone', { deleted: true }); a.s.change('map', 'p1', { x: 5 }); await a.round()
  // it does not look in the folder, so it writes all it has, some of it old, in another one
  const theirs = newDoc('map'), empty = build('map', [], []); for (const id of ['p1', 'gone']) write(theirs, new Clock('old', () => d.now - 1e6), id, { type: 'place', x: 1 }); d.now += 10_000; write(theirs, new Clock('old', () => d.now), 'p2', { type: 'photo', ref: 'r2' })
  const doc = put(d, { name: 'Mappa.json', mimeType: JSON_TYPE, appProperties: { doc: 'map', kind: 'doc' }, content: new TextEncoder().encode(JSON.stringify(theirs)) }); put(d, { name: 'Mappa – immagini.pack', mimeType: PACK, appProperties: { doc: 'map', kind: 'pack' }, content: new Uint8Array(await add(empty, readIndex(new Uint8Array(await empty.arrayBuffer())) as Index, 'r2', new Blob(['faccia'])).arrayBuffer()) })
  const was = doc.rev, first = of(d, 'map', 'doc').find((f) => f !== doc)!, has = () => Object.keys((JSON.parse(new TextDecoder().decode(first.content)) as Doc).objects)
  await a.round(); assert.equal(a.s.object('map', 'p2')?.['ref'], 'r2'); assert.equal(a.s.object('map', 'p1')?.['x'], 5); assert.equal(a.s.object('map', 'gone')?.['deleted'], true)
  // a device that starts from nothing sees it too, before and after it is in the first one
  const see = async (name: string) => { const c = await device(d, 'anna', name); await c.round(); assert.deepEqual([c.s.object('map', 'p2')?.['ref'], c.s.object('map', 'p1')?.['x'], c.s.object('map', 'gone')?.['deleted'], await (await c.far.getFile('map', 'r2'))?.text()], ['r2', 5, true, 'faccia'], name); assert.deepEqual(c.errors, []) }
  await see('b'); a.s.change('map', 'p3', { type: 'place' }); await a.round(); assert.ok(has().includes('p2')); await see('c')
  // it comes down once, also when the first one is read again, and a save asks nothing more
  const z = await device(d, 'anna', 'z'); await z.round(); z.s.change('map', 'p5', { type: 'place' }); await z.round(); const again = d.log.length; await a.round(); assert.ok(a.s.object('map', 'p5')); assert.ok(!d.log.slice(again).some((l) => l.includes(doc.id)))
  const from = d.log.length; a.s.change('map', 'p4', { type: 'place' }); await a.s.flush(); assert.ok(!d.log.slice(from).some((l) => l.includes(doc.id)), d.log.slice(from).join('\n')); assert.ok(has().includes('p4'), 'it has really left')
  // much later, when what was deleted is only a note; and thrown away by hand, nothing is missed
  d.now += 40 * 86_400_000; await see('d'); assert.equal(doc.rev, was); assert.equal(path(d, doc), 'Mappa.json'); assert.equal(of(d, 'map', 'doc').length, 2); doc.trashed = true; await see('e'); assert.deepEqual(a.errors, [])
})

/* ---------- the photos of a space of somebody else, before asking for them ---------- */

/** Anna's space with a photo, and Bruno who has come in and has not asked for the photos. */
async function guest(photos = 1) {
  const d = new FakeDrive(), anna = await device(d, 'anna'), id = newId(); anna.s.change(id, id, { type: 'space', name: 'Vacanza' }); const refs: string[] = []
  for (let i = 0; i < photos; i++) { const ref = await anna.s.putFile(id, new Blob([`foto ${i}`])); refs.push(ref); anna.s.change(id, `p${i}`, { type: 'photo', ref }) }
  await anna.round(); const { link, page } = await anna.far.sharing.invite(id, 'Vacanza'); d.share(page.split('/').pop()!, 'bruno')
  const bruno = await device(d, 'bruno'); await bruno.far.sharing.accept(new URL(link).hash.replace('#invite=', '')); await bruno.round(); await anna.round()
  return { d, anna, bruno, id, refs, pack: () => of(d, id, 'pack').find((f) => f.owner === 'anna')! }
}
const inPack = (f: File, ref: string) => new TextDecoder().decode(f.content).includes(ref)

test('without the photos: each still sees what the other writes', async () => {
  const { anna, bruno, id } = await guest(0)
  bruno.s.change(id, 'b', { type: 'note', text: 'da bruno' }); await bruno.round(); await anna.round(); assert.equal(anna.s.object(id, 'b')?.['text'], 'da bruno')
  anna.s.change(id, 'a', { type: 'note', text: 'da anna' }); await anna.round(); await bruno.round(); assert.equal(bruno.s.object(id, 'a')?.['text'], 'da anna'); assert.deepEqual([...anna.errors, ...bruno.errors], [])
})

test('without the photos: writing in the space does not touch them, and they are all there for who asks', async () => {
  const { d, anna, bruno, id, refs, pack } = await guest(2), was = { rev: pack().rev, content: pack().content }
  assert.equal(bruno.far.photos!.hidden(id), true); assert.equal(await bruno.s.getFile(id, refs[0]!), null)
  // whatever he does: writing, moving a photo, throwing one away
  bruno.s.change(id, 'b', { type: 'note', text: 'da bruno' }); bruno.s.change(id, 'p0', { x: 0.4 }); await bruno.round(); await anna.round()
  assert.equal(anna.s.object(id, 'p0')?.['ref'], refs[0]); assert.equal(anna.s.object(id, 'p0')?.['x'], 0.4); assert.deepEqual({ rev: pack().rev, content: pack().content }, was); assert.equal(of(d, id, 'pack').length, 1, 'nor has he made another file for them')
  assert.equal(await bruno.far.photos!.ask(id), true); bruno.s.opened(id); await bruno.round(); for (const [i, r] of refs.entries()) assert.equal(await (await bruno.s.getFile(id, r))!.text(), `foto ${i}`)
  // once for ever: also on another device of his, and for the photos that come later
  const again = await device(d, 'bruno', 'b2'); await again.round(); assert.equal(again.far.photos!.hidden(id), false); const more = await anna.s.putFile(id, new Blob(['altra'])); anna.s.change(id, 'p9', { type: 'photo', ref: more }); await anna.round(); await again.round(); assert.equal(await (await again.s.getFile(id, more))!.text(), 'altra')
  assert.deepEqual([...anna.errors, ...bruno.errors, ...again.errors], [])
})

test('without the photos: one that is only on his device is never said to be safe, and leaves when he asks', async () => {
  const { anna, bruno, id, refs, pack } = await guest(1), mine = await bruno.s.putFile(id, new Blob(['di bruno'])), rev = pack().rev
  bruno.s.change(id, 'b', { type: 'photo', ref: mine }); bruno.s.change(id, 't', { type: 'note', text: 'le parole vanno' }); await bruno.round(); await anna.round()
  assert.equal(anna.s.object(id, 't')?.['text'], 'le parole vanno'); assert.equal(pack().rev, rev); assert.deepEqual([...(await bruno.s.onlyHere()).keys()], [id]); assert.ok((await bruno.s.unsent()).includes(id)); assert.equal(bruno.s.pending, false, 'and it does not try again and again')
  await bruno.far.photos!.ask(id); bruno.s.opened(id); await bruno.round(); await anna.round()
  for (const r of [refs[0]!, mine]) assert.ok(inPack(pack(), r)); assert.equal(await (await anna.s.getFile(id, mine))!.text(), 'di bruno'); assert.equal((await bruno.s.onlyHere()).size, 0); assert.ok(!(await bruno.s.unsent()).includes(id)); assert.deepEqual([...anna.errors, ...bruno.errors], [])
})

test('without the photos: a space, or a thing in it, is not taken elsewhere without them', async () => {
  const { bruno, id, refs } = await guest(1), to = newId(); bruno.s.change(id, 'p0', { parent: id }); bruno.s.change(to, to, { type: 'space', name: 'Mio' }); await bruno.round()
  const before = JSON.stringify(bruno.s.doc(to)); await assert.rejects(transplant(bruno.s, id, id, { id: to, doc: to }, { x: 0, y: 0, r: 1 }), NotShown); assert.equal(JSON.stringify(bruno.s.doc(to)), before)
  // nor into one whose photos he has not asked for: they would stay on his device
  const ref = await bruno.s.putFile(to, new Blob(['mia'])); bruno.s.change(to, 'q', { type: 'photo', ref, parent: to }); await assert.rejects(transplant(bruno.s, to, to, { id, doc: id }, { x: 0, y: 0, r: 1 }), NotShown)
  await bruno.far.photos!.ask(id); await transplant(bruno.s, id, id, { id: to, doc: to }, { x: 0, y: 0, r: 1 }); assert.ok(refs.length); assert.equal(await Promise.all(Object.values(bruno.s.doc(to)!.objects).map((o) => o['ref']?.[0]).filter(Boolean).map(async (r) => (await bruno.s.getFile(to, String(r)))?.text())).then((l) => l.sort().join()), 'foto 0,mia')
})

test('without the photos: changing one’s mind asks again the next time, and what is mine never asks', async () => {
  const { d, bruno, id } = await guest(1), browser = new FakeBrowser(d, 'bruno'), s = drive(CONFIG, browser); await s.prepare(); await s.signIn(); await s.list()
  browser.choose = () => null; assert.equal(await s.photos!.ask(id), false); assert.equal(s.photos!.hidden(id), true); browser.choose = (l) => l; assert.equal(await s.photos!.ask(id), true); assert.equal(browser.picked.length, 2); assert.equal(await s.photos!.ask(id), true); assert.equal(browser.picked.length, 2)
  const own = newId(); bruno.s.change(own, own, { type: 'space', name: 'Mio' }); await bruno.round(); assert.equal(bruno.far.photos!.hidden(own), false); assert.equal(bruno.far.photos!.hidden('map'), false)
})

test('a storage that asks nothing for the photos has no such part, and with it the store sends them as always', async () => {
  for (const s of [memory(), pretend(memory())]) assert.equal(s.photos, undefined, s.id)
  const near = memory(), far = memory(), s = new Store(near, new Clock('a')), id = newId(); await s.open('map'); s.connect(far); const ref = await s.putFile(id, new Blob(['x'])); s.change(id, 'p', { type: 'photo', ref }); await s.flush(); assert.deepEqual(await far.listFiles(id), [ref]); assert.equal((await s.onlyHere()).size, 0)
})
