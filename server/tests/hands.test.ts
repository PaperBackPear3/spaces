import assert from 'node:assert/strict'
import { after, before, beforeEach, test } from 'node:test'
import { FakeDrive } from '../../tests/unit/fake-drive.ts'
import { from, HEADERS, move, PAGE, post } from './device.ts'
import { FakeGoogle } from './google.ts'
import { local } from './local.ts'

const DRIVE = 'https://www.googleapis.com'
let drive: FakeDrive, place: Awaited<ReturnType<typeof local>>, file: string, other: string
before(async () => { place = await local({ google: new FakeGoogle(), drive: (q) => drive.fetch(q.url, { method: q.method, headers: Object.fromEntries(q.headers) }) }) })
after(() => place.stop())

const create = async (user: string): Promise<string> => ((await (await drive.fetch(`${DRIVE}/drive/v3/files?fields=id`, { method: 'POST', headers: { Authorization: `Bearer ${drive.token(user).value}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ name: 'x.json', mimeType: 'application/json', appProperties: { doc: 'abc', kind: 'doc' }, id: ((await (await drive.fetch(`${DRIVE}/drive/v3/files/generateIds?count=1`, { headers: { Authorization: `Bearer ${drive.token(user).value}` } })).json()) as { ids: string[] }).ids[0] }) })).json()) as { id: string }).id
beforeEach(async () => { move(); drive = new FakeDrive(); file = await create('anna'); other = await create('anna'); for (const u of ['bea', 'carlo']) { drive.share(file, u); drive.grant(file, u) } })

const ask = (user: string, f = file, more: object = {}) => post(place.url, '/hands/ticket', { storage: 'drive', pass: { file: f, token: drive.token(user).value, ...more } })
const ticket = async (user: string, f = file): Promise<string> => String((await ask(user, f)).body['ticket'])

/** A connection, with everything it has heard. */
async function enter(t: string, { origin = PAGE, protocols = ['spaces-hands-1', t], path = '/hands/room' } = {}) {
  // Node's own client can say where it comes from, like a browser does by itself
  const w = new WebSocket(place.url.replace('http', 'ws') + path, { protocols, headers: { Origin: origin, 'CF-Connecting-IP': from.ip } } as unknown as string[])
  const heard: unknown[][] = [], s = { w, heard, closed: 0, say: (m: unknown) => w.send(typeof m === 'string' ? m : JSON.stringify(m)), last: (k: string) => heard.filter((h) => h[0] === k).at(-1), async until(f: () => unknown) { for (let i = 0; i < 200; i++) { if (f()) return; await new Promise((ok) => setTimeout(ok, 10)) } assert.fail(`never heard: ${String(f)} ${JSON.stringify(heard)} ${s.closed}`) } }
  w.onmessage = (e) => heard.push(JSON.parse(String(e.data)) as unknown[])
  await new Promise<void>((ok, no) => { w.onopen = () => ok(); w.onerror = () => no(new Error('refused')); w.onclose = (e) => { s.closed = e.code; no(new Error('refused')) } })
  return s
}
const quiet = (ms = 80) => new Promise((ok) => setTimeout(ok, ms))

test('hands: two in the same space hear each other move, and know who is who', async () => {
  const anna = await enter(await ticket('anna')); await anna.until(() => anna.last('here')); assert.deepEqual(anna.last('here'), ['here', []])
  const bea = await enter(await ticket('bea')); await bea.until(() => bea.last('here')); await anna.until(() => anna.last('in'))
  const id = anna.last('in')![1]; assert.deepEqual(anna.last('in'), ['in', id, 'p-bea']); assert.equal((bea.last('here')![1] as unknown[][])[0]![1], 'p-anna')
  bea.say([0.25, -0.123456789]); await anna.until(() => anna.last('at')); assert.deepEqual(anna.last('at'), ['at', id, 0.25, -0.1235])
  bea.say([0.5, 0.5, 'a1b2-tent']); await anna.until(() => anna.last('at')?.length === 5); assert.deepEqual(anna.last('at'), ['at', id, 0.5, 0.5, 'a1b2-tent'])
  await quiet(); assert.equal(bea.last('at'), undefined, 'nobody hears themselves')
  bea.w.close(); await anna.until(() => anna.last('out')); assert.deepEqual(anna.last('out'), ['out', id])
  assert.doesNotMatch(JSON.stringify([anna.heard, bea.heard]), /@|ANNA|BEA|192\.|198\./, 'no names, no addresses of any kind'); anna.w.close()
})

test('hands: two spaces do not hear each other', async () => {
  const a = await enter(await ticket('anna')), b = await enter(await ticket('anna', other)); b.say([0, 0]); await quiet()
  assert.deepEqual([a.last('in'), a.last('at')], [undefined, undefined]); a.w.close(); b.w.close()
})

test('comes in only who can change that space', async () => {
  assert.equal((await ask('bea')).status, 200)
  assert.deepEqual((await ask('dario')).body, { error: 'no' }, 'a stranger')
  assert.deepEqual((await ask('bea', other)).body, { error: 'no' }, 'another space of the same person')
  drive.share(file, 'elsa', 'reader'); drive.grant(file, 'elsa'); assert.deepEqual((await ask('elsa')).body, { error: 'no' }, 'who can only look')
  drive.share(file, 'gino'); assert.deepEqual((await ask('gino')).body, { error: 'no' }, 'a file never opened with this app')
  drive.files.get(file)!.trashed = true; assert.deepEqual((await ask('anna')).body, { error: 'no' }, 'a space thrown away')
  assert.deepEqual((await ask('anna', file, { token: 'ya29.made-up-token' })).body, { error: 'ended' })
})

test('comes in: a permission wider than ours does not make a room of any file', async () => {
  const real = drive.fetch
  Object.assign(drive, { fetch: async (url: string, init: RequestInit) => { const r = await real.call(drive, url, init); return url.includes('/files/') ? Response.json({ ...await r.json() as object, isAppAuthorized: false }) : r } })
  assert.deepEqual((await ask('anna')).body, { error: 'no' })
})

test('comes in: a file open to whoever has the link gives no hands to who only has the link', async () => {
  drive.share(file, 'anyone', 'reader'); assert.deepEqual((await ask('stranger')).body, { error: 'no' })
})

test('made up: who I am is what the storage says, whatever I write', async () => {
  const anna = await enter(await ticket('anna'))
  const r = await post(place.url, '/hands/ticket', { storage: 'drive', person: 'p-anna', name: 'Anna', pass: { file, token: drive.token('bea').value, person: 'p-anna', space: other } })
  const bea = await enter(String(r.body['ticket'])); await anna.until(() => anna.last('in')); assert.equal(anna.last('in')![2], 'p-bea')
  bea.say(['in', 'p-carlo']); await bea.until(() => bea.closed); assert.equal(bea.closed, 4000)
  await quiet(); assert.ok(!JSON.stringify(anna.heard).includes('carlo')); anna.w.close()
})

test('made up: a ticket written by oneself, changed, of the other part or too old is worth nothing', async () => {
  const t = await ticket('bea'), [k, iv, c] = t.split('.') as [string, string, string]
  // the first letter, not the last ones: those may carry nothing, or be the same already
  const other = (x: string): string => (x[0] === 'A' ? 'B' : 'A') + x.slice(1)
  for (const bad of ['', 'x', `${k}.${iv}.${other(c)}`, `${k}.${other(iv)}.${c}`, `B.${iv}.${c}`]) await assert.rejects(enter(bad || 'none'), bad)
  await assert.rejects(enter(t, { protocols: ['spaces-hands-1'] })); await assert.rejects(enter(t, { protocols: ['another', t] })); await assert.rejects(enter(t, { path: '/hands/other' }))
  await assert.rejects(enter(t, { origin: 'https://evil.example' }))
  const ok = await enter(t); ok.w.close()
})

test('refused: what is not a storage of ours, nor something one can ask it', async () => {
  for (const b of [{}, { storage: 'drive' }, { storage: 'other', pass: {} }, { storage: 'constructor', pass: {} }, { storage: '__proto__', pass: {} }, { storage: 'drive', pass: { file: '../about', token: 'ya29.aaaaaaaaaa' } }, { storage: 'drive', pass: { file, token: 'a b\r\nX: y' } }, { storage: 'drive', pass: { file, token: 7 } }]) assert.deepEqual((await post(place.url, '/hands/ticket', b)).body, { error: 'bad' }, JSON.stringify(b))
  assert.equal((await post(place.url, '/hands/ticket', {}, { ...HEADERS, Origin: 'https://evil.example' })).body['error'], 'page')
})

test('refused: a storage in trouble is not a no', async () => {
  drive.refuse(/files\//, 403, 'userRateLimitExceeded'); assert.deepEqual((await ask('bea')).body, { error: 'busy' })
  drive.refuse(/about/, 500); assert.deepEqual((await ask('bea')).body, { error: 'busy' }); assert.equal((await ask('bea')).status, 200)
})

test('stays only who still can: another ticket is needed, of the same person and space', async () => {
  const a = await enter(await ticket('anna')), b = await enter(await ticket('anna'))
  a.say(['stay', await ticket('anna')]); b.say([0, 0]); await a.until(() => a.last('at')); assert.equal(a.closed, 0)
  a.say(['stay', await ticket('bea')]); await a.until(() => a.closed); assert.equal(a.closed, 4001)
  b.say(['stay', await ticket('anna', other)]); await b.until(() => b.closed); assert.equal(b.closed, 4001)
  const c = await enter(await ticket('anna')); c.say(['stay', 'made up']); await c.until(() => c.closed); assert.equal(c.closed, 4001)
})

test('refused: what is not a position closes, and reaches nobody', async () => {
  const anna = await enter(await ticket('anna'))
  for (const bad of ['', 'x', '{}', '[1]', '[1,2,3]', '[1,2,"a b"]', '[1,2,""]', '[1,2,null]', '[1,2,"<b>"]', '[1,2,"a","b"]', `[1,2,"${'a'.repeat(41)}"]`, '[1,"2"]', '[null,1]', '[9,0]', '[1e999,0]', '"[0,0]"', `[0,0${' '.repeat(2000)}]`, ['at', '<b>']]) {
    move(); const bea = await enter(await ticket('bea')); bea.say(bad); await bea.until(() => bea.closed); assert.equal(bea.closed, 4000, String(bad))
  }
  move(); const bin = await enter(await ticket('bea')); bin.w.send(new Uint8Array([1, 2])); await bin.until(() => bin.closed)
  assert.equal(anna.last('at'), undefined); anna.w.close()
})

test('refused: who sends too much is slowed down, then put out', async () => {
  const anna = await enter(await ticket('anna')), bea = await enter(await ticket('bea')); await anna.until(() => anna.last('in'))
  for (let i = 0; i < 100; i++) bea.say([0, i / 1000])
  await quiet(200); const n = anna.heard.filter((h) => h[0] === 'at').length; assert.ok(n >= 20 && n <= 40, String(n)); assert.equal(bea.closed, 0)
  for (let i = 0; i < 400 && !bea.closed; i++) bea.say([0, 0])
  await bea.until(() => bea.closed); assert.equal(bea.closed, 4008); anna.w.close()
})

test('refused: more than four of the same person', async () => {
  const all = []; for (let i = 0; i < 4; i++) all.push(await enter(await ticket('anna')))
  await assert.rejects(enter(await ticket('anna')))
  const bea = await enter(await ticket('bea')); await bea.until(() => bea.last('here')); for (const s of [...all, bea]) s.w.close()
})

test('switched off: no tickets and no rooms, and the other part does not notice', async () => {
  const t = await ticket('bea'); await place.change({ HANDS: 'off' })
  assert.deepEqual((await ask('bea')).body, { error: 'off' }); await assert.rejects(enter(t)); await place.change({})
})

test('never told: the permission of the person goes to the storage only, and is written nowhere', () => {
  assert.ok(place.asked.length > 20)
  for (const a of place.asked) { assert.match(a, /^GET https:\/\/www\.googleapis\.com\/drive\/v3\/(files\/[\w-]+\?fields=id,trashed,isAppAuthorized,capabilities\(canEdit\)|about\?fields=user\(permissionId\))$/); assert.doesNotMatch(a, /ya29/) }
  assert.equal(place.out(), '')
})
