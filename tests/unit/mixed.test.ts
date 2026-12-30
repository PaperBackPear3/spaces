import assert from 'node:assert/strict'
import { test } from 'node:test'
import './italian.ts'
import { Clock, newDoc, newId, write, type Doc, type Json } from '../../src/core/document.ts'
import { mend, onlyIn, without } from '../../src/core/mixed.ts'
import { Store } from '../../src/core/store.ts'
import { ties } from '../../src/map/ties.ts'
import { memory } from '../../src/storage/memory.ts'
import { drive } from '../../src/storage/drive/index.ts'
import { CONFIG, FakeBrowser, FakeDrive } from './fake-drive.ts'

let now = 1_800_000_000_000
const on = (device: string) => new Clock(device, () => ++now), tie = (map: Doc, c: Clock, who: string, file = `${who}-file`, doc = 'map') => write(map, c, `at_${file}`, { type: 'at', doc, kind: 'doc', by: who })
const map = (c: Clock, me: Record<string, Json>): Doc => { const d = newDoc('map'); write(d, c, 'me', { type: 'me', ...me }); return d }

test('mixed: who was never mixed stays as they are', async () => {
  const c = on('d0'), d = map(c, { who: 'd0', name: 'Anna', color: '#fff' }); assert.deepEqual(await mend(d, 'p-anna'), {}); tie(d, c, 'p-anna')
  // two files of my own map, other people's spaces, and an owner nobody knows
  tie(d, on('d9'), 'p-anna', 'other'); tie(d, c, 'p-carla', 'x', newId()); tie(d, c, '?', 'y'); assert.deepEqual(await mend(d, 'p-anna'), {}); assert.deepEqual(await mend(undefined, 'p-anna'), {}); assert.deepEqual(await mend(newDoc('map'), 'p-anna'), {})
})

test('mixed: the second one is themselves again, the first stays, and it is done once', async () => {
  const c = on('d0'), d = map(c, { who: 'd0', name: 'Anna', color: '#fff' }); tie(d, c, 'p-anna'); tie(d, c, 'p-bea')
  assert.deepEqual(await mend(d, 'p-anna'), {}); const fix = await mend(d, 'p-bea'); assert.match(String(fix['who']), /^[0-9a-f]{8}$/); assert.deepEqual([fix['name'], fix['color']], [null, null])
  // the same on another device; and nothing more to do
  assert.deepEqual(await mend(structuredClone(d), 'p-bea'), fix); write(d, on('d1'), 'me', fix); assert.deepEqual(await mend(d, 'p-bea'), {})
  // what she has written since is hers
  write(d, on('d1'), 'me', { name: 'Bea' }); assert.deepEqual(await mend(d, 'p-bea'), {})
})

test('mixed: who already had a map of their own keeps what is theirs', async () => {
  const mine = on('d5'), c = on('d0'), d = map(mine, { who: 'd5', name: 'Bea' }); tie(d, mine, 'p-bea'); tie(d, c, 'p-anna')
  assert.deepEqual(await mend(d, 'p-bea'), {}); const anna = await mend(d, 'p-anna'); assert.ok(anna['who']); assert.equal(anna['name'], null)
})

test('mixed: a name that may be of either is left alone', async () => {
  const c = on('d0'), d = map(c, { who: 'd0' }); tie(d, c, 'p-anna'); tie(d, c, 'p-bea'); write(d, c, 'me', { name: 'Chissà' }); assert.ok(!('name' in await mend(d, 'p-bea')))
  const x = map(on('d7'), { who: 'd7', name: 'Anna' }); tie(x, c, 'p-anna'); tie(x, c, 'p-bea'); const fix = await mend(x, 'p-bea'); assert.ok(fix['who']); assert.ok(!('name' in fix)); assert.deepEqual(await mend(x, 'p-anna'), {})
})

test('mixed: only what is mine is told apart, and only what is from before is taken out', () => {
  const c = on('d0'), a = newDoc('s'), b = newDoc('s'); write(a, c, 'n', { type: 'note', text: 'uno' }); b.objects['n'] = structuredClone(a.objects['n']!); assert.equal(onlyIn(a, b), false)
  write(b, c, 'm', { type: 'note', text: 'suo' }); write(b, c, 'n', { text: 'due' }); assert.equal(onlyIn(a, b), false, 'theirs is only newer'); write(a, c, 'person_p-x', { name: 'X' }); write(a, c, 'gone', { type: 'note', _deleted: true }); assert.equal(onlyIn(a, b), false)
  write(a, c, 'mio', { type: 'note', text: 'segreto' }); write(a, c, 'n', { text: 'tre' }); assert.equal(onlyIn(a, b), true)
  const at = c.tick(); write(a, c, 'dopo', { type: 'note' }); assert.equal(without(a, b, at), true); assert.deepEqual(Object.keys(a.objects).sort(), ['dopo', 'n']); assert.equal(a.objects['n']!['text'], undefined); assert.equal(without(a, b, at), false)
})

test('mixed: until mine has been put aside nothing goes into theirs, and its pictures can still be read', async () => {
  const d = new FakeDrive(), id = newId(), seat = async (user: string) => { const s = drive(CONFIG, new FakeBrowser(d, user)); await s.prepare(); await s.signIn(); return s }
  const say = (text: string): Doc => { const x = newDoc(id); write(x, on('t'), id, { type: 'space', name: 'Diario' }); write(x, on('t'), newId(), { type: 'note', text, parent: id }); return x }
  const anna = await seat('anna'), bea = await seat('bea'); await anna.write(say('di Anna')); await bea.write(say('segreto')); await bea.putFile(id, 'foto', new Blob(['foto segreta']))
  const { link, page } = await anna.sharing.invite(id, 'Diario'), folder = page.split('/').pop()!; d.share(folder, 'bea')
  const near = memory(), store = new Store(near, on('b')); await store.open('map'); const known = ties(store, () => undefined); bea.ties!.use(known)
  for (const f of d.files.values()) if (f.owner === 'anna' && f.mimeType !== 'application/vnd.google-apps.folder') { store.change('map', `at_${f.id}`, { type: 'at', doc: id, kind: f.appProperties['kind']!, by: 'p-anna' }); d.grant(f.id, 'bea') }
  const hers = () => [...d.files.values()].filter((f) => f.owner === 'anna').map((f) => Buffer.from(f.content).toString()).join(); store.connect(bea); let asked = 0
  // it cannot be done now: she does not come in, and nothing leaves
  store.apart = async () => { asked++; throw new Error('not now') }; await store.sync(); await store.flush(); assert.equal(asked > 0, true); assert.ok(!hers().includes('segret')); assert.equal(store.aligned(id), false)
  let at: string | undefined; store.since = (k) => (k === id ? at : undefined)
  store.apart = async (k, there) => { assert.equal(k, id); assert.ok(onlyIn(store.doc(id)!, there)); assert.equal(await (await store.getFile(id, 'foto'))?.text(), 'foto segreta'); at = store.clock.tick() }
  await store.sync(); assert.ok(!JSON.stringify(store.doc(id)).includes('segreto')); assert.ok(JSON.stringify(store.doc(id)).includes('di Anna')); store.change(id, newId(), { type: 'note', text: 'insieme', parent: id }); await store.flush(); assert.ok(hers().includes('insieme')); assert.ok(!hers().includes('segret'))
  // another tab still has the old copy in memory, and saves it here just before something is sent
  const old = structuredClone(store.doc(id)!); write(old, { tick: () => '000000001-0000-old' } as unknown as Clock, 'back', { type: 'note', text: 'segreto di prima', parent: id }); await near.write(old); await store.reload(id); assert.ok(JSON.stringify(store.doc(id)).includes('segreto'))
  store.change(id, newId(), { type: 'note', text: 'ancora', parent: id }); await store.flush(); assert.ok(hers().includes('ancora')); assert.ok(!hers().includes('segret'))
  // the way in is told as well, and only when there is something of mine
  const seen: boolean[] = []; bea.sharing.coming!(async (_, there, mine) => { assert.equal(there.id, id); seen.push(mine) }); await bea.sharing.accept(new URL(link).hash.replace('#invite=', '')); assert.deepEqual(seen, [true])
})
