import assert from 'node:assert/strict'
import { test } from 'node:test'
import './italian.ts'
import { Clock, newDoc, newId, write, type Doc } from '../../src/core/document.ts'
import { memory } from '../../src/storage/memory.ts'
import { drive, type DriveProvider } from '../../src/storage/drive/index.ts'
import { CONFIG, FakeBrowser, FakeDrive, mail } from './fake-drive.ts'
import { device, storageContract } from './storage-contract.ts'

interface Seat { browser: FakeBrowser; s: DriveProvider }
async function seat(d: FakeDrive, user: string): Promise<Seat> {
  const browser = new FakeBrowser(d, user), s = drive(CONFIG, browser)
  await s.prepare()
  await s.signIn()
  return { browser, s }
}
const note = (id: string, text = 'ciao'): Doc => { const x = newDoc(id); write(x, new Clock('t'), 'o', { type: 'note', text }); return x }
const text = async (b: Blob | null) => b && b.text()
const kindOf = (d: FakeDrive, kind: string) => [...d.files.values()].filter((f) => f.appProperties['kind'] === kind)
const inviteOf = (link: string) => new URL(link).hash.replace('#invite=', '')
const SAVE_DOC = /^PATCH \/upload\/drive\/v3\/files\/\w+\?uploadType=media/

/** Anna owns a space with one image, has shared its folder with Bruno, and the link is on its way. */
async function shared(d = new FakeDrive()) {
  const anna = await seat(d, 'anna'), bruno = await seat(d, 'bruno'), id = newId()
  await anna.s.write(note(id))
  await anna.s.putFile(id, 'img', new Blob(['mare'], { type: 'image/png' }))
  const { link, page } = await anna.s.sharing.invite(id, 'Vacanze')
  d.share(page.split('/').pop()!, 'bruno')
  return { d, anna, bruno, id, link, invite: inviteOf(link) }
}
async function together(d = new FakeDrive()) {
  const x = await shared(d)
  await x.bruno.s.sharing.accept(x.invite); assert.equal(await x.bruno.s.photos!.ask(x.id), true)
  return x
}

storageContract('memory', () => memory())
storageContract('drive', async () => (await seat(new FakeDrive(), 'anna')).s)
storageContract('drive without visible labels', async () => { const x = await together(Object.assign(new FakeDrive(), { hideLabels: true })); await x.anna.s.remove(x.id); return x.bruno.s })

test('signIn asks Google inside the tap, with nothing in between', async () => {
  const b = new FakeBrowser(new FakeDrive(), 'anna'), s = drive(CONFIG, b)
  await s.prepare()
  assert.equal(b.asked, 0)
  const p = s.signIn()
  assert.equal(b.asked, 1)
  await p
  assert.equal(s.signedIn(), true)
  await s.signIn()
  assert.equal(b.asked, 1)
})

test('stops being signed in shortly before the token ends', async () => {
  const d = new FakeDrive(), { s } = await seat(d, 'anna')
  d.now += 3530_000
  assert.equal(s.signedIn(), true)
  d.now += 20_000
  assert.equal(s.signedIn(), false)
  await assert.rejects(s.list(), /scaduto/)
})

for (const hideLabels of [false, true]) test(`an invited person sees nothing before choosing and everything after${hideLabels ? ', also without labels' : ''}`, async () => {
  const { bruno, id, invite, link } = await shared(Object.assign(new FakeDrive(), { hideLabels }))
  assert.match(link, /^https:\/\/app\.example\/spaces\/#invite=drive\.\w+\.\w+$/)
  assert.deepEqual(await bruno.s.list(), [])
  assert.equal(await bruno.s.read(id), null)
  assert.equal(await bruno.s.getFile(id, 'img'), null)
  assert.deepEqual(await bruno.s.sharing.accept(invite), { id })
  assert.deepEqual(bruno.browser.picked.map((p) => p.ids), [[invite.split('.')[1]]], 'one thing to choose')
  assert.equal(bruno.s.photos!.hidden(id), true); assert.equal(await bruno.s.getFile(id, 'img'), null)
  assert.equal(await bruno.s.photos!.ask(id), true); assert.equal(bruno.s.photos!.hidden(id), false); assert.equal(bruno.browser.picked.length, 2)
  assert.deepEqual((await bruno.s.read(id))!.doc.id, id)
  assert.equal(await text(await bruno.s.getFile(id, 'img')), 'mare')
  assert.deepEqual((await bruno.s.list()).map((e) => e.id), [id])
  // a new page of the same person: nothing has to be chosen again
  const later = await seat(bruno.browser.drive, 'bruno')
  assert.deepEqual((await later.s.list()).map((e) => e.id), [id])
  assert.deepEqual(await later.s.sharing.accept(invite), { id })
  assert.equal(later.browser.picked.length, 0)
})

test('an invite needs its file, and says so', async () => {
  const { bruno, id, invite } = await shared(), [, doc] = invite.split('.')
  bruno.browser.choose = () => null
  await assert.rejects(bruno.s.sharing.accept(invite), /Non hai scelto/); assert.deepEqual(await bruno.s.list(), [])
  bruno.browser.choose = () => []; await assert.rejects(bruno.s.sharing.accept(invite), /aspetta un minuto/)
  bruno.browser.picked.length = 0; bruno.browser.choose = (ids) => ids
  assert.deepEqual(await bruno.s.sharing.accept(invite), { id }); assert.deepEqual(bruno.browser.picked.map((p) => p.ids), [[doc]])
  for (const bad of ['', 'drive.x', 'drive.aaaaaaaaaaaa.bbb/../ccccccc', 'other.aaaaaaaaaaaa.bbbbbbbbbbbb']) await assert.rejects(bruno.s.sharing.accept(bad), /non è valido/)
})

test('inviting puts both files in one folder, once, and never opens them to everybody', async () => {
  const { d, anna, id } = await shared()
  assert.equal(kindOf(d, 'folder').length, 1)
  const folder = kindOf(d, 'folder')[0]!
  assert.equal(folder.name, 'Vacanze')
  for (const f of [...kindOf(d, 'doc'), ...kindOf(d, 'pack')]) assert.deepEqual(f.parents, [folder.id])
  assert.equal(anna.browser.tabs[0]!.url, `https://drive.google.com/fake/${folder.id}`)
  await anna.s.sharing.invite(id, 'Vacanze')
  assert.equal(kindOf(d, 'folder').length, 1)
  assert.ok(!d.log.some((l) => l.includes('permissions')))
  await assert.rejects(anna.s.sharing.invite('missing', 'x'), /non è ancora/)
  assert.equal(anna.browser.tabs.at(-1)!.closed, true)
})

test('the map stays personal', async () => {
  const d = new FakeDrive(), anna = await seat(d, 'anna'), bruno = await seat(d, 'bruno')
  await bruno.s.write(note('map', 'di bruno')); await bruno.s.putFile('map', 'i', new Blob(['x'])); await anna.s.write(note('map', 'di anna'))
  await assert.rejects(bruno.s.sharing.invite('map', 'x'), /solo tua/)
  assert.equal(bruno.browser.tabs.length, 0)
  // Bruno shares his by hand and sends a link made by hand
  const his = [...d.files.values()].filter((f) => f.owner === 'bruno')
  for (const f of his) d.share(f.id, 'anna')
  const by = (k: string) => his.find((f) => f.appProperties['kind'] === k)!.id
  await assert.rejects(anna.s.sharing.accept(`drive.${by('doc')}.${by('pack')}`), /non è valido/)
  assert.equal((await anna.s.list()).length, 1)
  assert.equal((await anna.s.read('map'))!.doc.objects['o']!['text']![0], 'di anna')
})

test('people have names, never addresses', async () => {
  const { d, anna, bruno, id } = await together()
  d.share(kindOf(d, 'doc')[0]!.id, 'nameless')
  assert.deepEqual((await anna.s.list())[0]!.people, [{ id: 'p-anna', name: 'ANNA', me: true }, { id: 'p-bruno', name: 'BRUNO' }, { id: 'p-nameless', name: 'Senza nome' }])
  assert.equal((await bruno.s.list())[0]!.people!.find((p) => p.me)!.name, 'BRUNO')
  assert.ok(!JSON.stringify([await anna.s.list(), await bruno.s.list(), await anna.s.read(id)]).includes('@'))
})

test('the account has a name, never an address, and says how much room is mine', async () => {
  const { d, anna, bruno, id } = await together()
  assert.equal((await anna.s.account!()).name, 'ANNA'); assert.match((await anna.s.account!()).email!, /^anna@/)
  d.share(kindOf(d, 'doc')[0]!.id, 'nameless')
  const nameless = await seat(d, 'nameless')
  assert.equal((await nameless.s.account!()).name, undefined)
  const before = await anna.s.used!(), mine = [...d.files.values()].filter((f) => f.owner === 'anna').reduce((n, f) => n + f.content.length, 0)
  assert.equal(before, mine); assert.ok(before > 0)
  await anna.s.putFile(id, 'r1', new Blob(['x'.repeat(5000)])); assert.ok(await anna.s.used!() >= before + 5000)
  assert.equal(await bruno.s.used!(), [...d.files.values()].filter((f) => f.owner === 'bruno').reduce((n, f) => n + f.content.length, 0), 'what others own takes none of my room')
})

test('removing is for the owner', async () => {
  const { d, anna, bruno, id } = await together()
  await bruno.s.remove(id)
  assert.equal([...d.files.values()].filter((f) => f.trashed).length, 0)
  await anna.s.remove(id)
  assert.deepEqual([...d.files.values()].filter((f) => f.trashed).map((f) => f.appProperties['kind']).sort(), ['doc', 'pack'])
  assert.deepEqual(await anna.s.list(), [])
})

test('the token ends in the middle of a save: nothing is lost, and the next sign-in finishes it', async () => {
  const d = new FakeDrive(), { s } = await seat(d, 'anna'), id = newId()
  const store = await device('a', s), errors: Error[] = []
  store.onError = (e) => errors.push(e as Error)
  store.change(id, 'o', { type: 'note', text: 'uno' }); await store.flush()
  d.next(SAVE_DOC, () => d.revoke('anna'))
  store.change(id, 'o', { text: 'due' }); await store.flush()
  assert.equal(errors.length, 1)
  assert.match(errors[0]!.message, /scaduto/)
  assert.equal(s.signedIn(), false)
  await s.signIn(); await store.sync()
  assert.equal((await s.read(id))!.doc.objects['o']!['text']![0], 'due')
  assert.equal(errors.length, 1)
})

test('waits and tries again when Drive is busy, for as long as Drive asks', async () => {
  const d = new FakeDrive(), { s, browser } = await seat(d, 'anna'), id = newId()
  await s.write(note(id))
  d.refuse(SAVE_DOC, 429, 'rateLimitExceeded', { 'Retry-After': '7' }); d.refuse(SAVE_DOC, 503); d.refuse(SAVE_DOC, 403, 'userRateLimitExceeded')
  await s.write(note(id, 'dopo'))
  assert.equal(browser.waits[0], 7000)
  assert.ok(browser.waits.length === 3 && browser.waits[2]! > browser.waits[1]!)
  assert.equal((await s.read(id))!.doc.objects['o']!['text']![0], 'dopo')
  for (let i = 0; i < 5; i++) d.refuse(/^GET \/drive\/v3\/files\?/, 500)
  await assert.rejects(s.list(), /molto occupato/)
  d.refuse(/^GET \/drive\/v3\/files\?/, 429, '', { 'Retry-After': '3600' })
  const before = browser.waits.length
  await assert.rejects(s.list(), /molto occupato/)
  assert.equal(browser.waits.length, before)
})

test('a create whose answer got lost is not made twice', async () => {
  const d = new FakeDrive(), { s } = await seat(d, 'anna'), id = newId()
  for (let i = 0; i < 2; i++) d.next(/^POST \/upload/, async (url, init) => { await d.fetch(url, init); return new Response('', { status: 502 }) })
  await s.write(note(id)); await s.putFile(id, 'r', new Blob(['x']))
  assert.deepEqual([kindOf(d, 'doc').length, kindOf(d, 'pack').length], [1, 1])
  assert.deepEqual((await s.list()).map((e) => e.id), [id])
})

test('two devices create the same document at once: both choose the oldest and nothing is lost', async () => {
  const d = new FakeDrive(), one = await seat(d, 'anna'), two = await seat(d, 'anna'), id = newId()
  const a = await device('a', one.s), b = await device('b', two.s)
  a.change(id, 'a', { type: 'note', text: 'a', ref: await a.putFile(id, new Blob(['foto a'])) })
  b.change(id, 'b', { type: 'note', text: 'b', ref: await b.putFile(id, new Blob(['foto b'])) })
  d.next(/^POST \/upload/, () => b.flush())
  await a.flush()
  assert.equal(kindOf(d, 'doc').length, 2)
  for (let i = 0; i < 3; i++) { await a.sync(); await b.sync() }
  assert.deepEqual(a.doc(id), b.doc(id))
  assert.equal(Object.keys(a.doc(id)!.objects).length, 2)
  assert.equal((await one.s.listFiles(id)).length, 2)
  const oldest = kindOf(d, 'doc').sort((x, y) => x.createdTime < y.createdTime ? -1 : 1)[0]!
  assert.deepEqual(JSON.parse(new TextDecoder().decode(oldest.content)), a.doc(id))
  await one.s.remove(id)
  assert.equal(await two.s.read(id), null)
})

test('two people save at once and one save is overwritten: it comes back', async () => {
  const { d, anna, bruno, id } = await together()
  const a = await device('a', anna.s), b = await device('b', bruno.s)
  await a.sync(); await b.sync()
  a.change(id, 'a', { type: 'note', text: 'di anna' }); b.change(id, 'b', { type: 'note', text: 'di bruno' })
  // Anna has read and is about to write: Bruno's whole save fits in between, and hers covers it
  d.next(SAVE_DOC, () => b.flush())
  await a.flush()
  assert.equal((await anna.s.read(id))!.doc.objects['b'], undefined)
  await b.sync(); await a.sync()
  assert.deepEqual(a.doc(id), b.doc(id))
  assert.deepEqual((await anna.s.read(id))!.doc, a.doc(id))
  assert.equal(a.object(id, 'b')!['text'], 'di bruno')
})

test('two people add an image at once and one is overwritten: its author sends it again', async () => {
  const { d, anna, bruno, id } = await together()
  const a = await device('a', anna.s), b = await device('b', bruno.s)
  await a.sync(); await b.sync()
  const ra = await a.putFile(id, new Blob(['foto di anna'])), rb = await b.putFile(id, new Blob(['foto di bruno']))
  a.change(id, 'a', { type: 'photo', ref: ra }); await a.flush(); await b.sync()
  b.change(id, 'b', { type: 'photo', ref: rb })
  // both documents are already right: only the pack loses something
  const packId = kindOf(d, 'pack')[0]!.id, before = d.files.get(packId)!.content
  await b.flush()
  assert.ok((await anna.s.listFiles(id)).includes(rb))
  await a.sync(); await b.sync()
  d.files.get(packId)!.content = before; d.files.get(packId)!.rev = 9999
  assert.ok(!(await anna.s.listFiles(id)).includes(rb))
  await a.sync()
  assert.equal(await a.getFile(id, rb), null)
  await b.sync()
  assert.equal(await text(await a.getFile(id, rb)), 'foto di bruno')
  assert.equal(await text(await b.getFile(id, ra)), 'foto di anna')
  // and with the two writes really crossing
  const rc = await a.putFile(id, new Blob(['terza'])), rd = await b.putFile(id, new Blob(['quarta']))
  a.change(id, 'c', { type: 'photo', ref: rc }); b.change(id, 'd', { type: 'photo', ref: rd })
  d.next(new RegExp(`^PATCH /upload/drive/v3/files/${packId}`), () => b.flush())
  await a.flush()
  assert.ok(!(await anna.s.listFiles(id)).includes(rd))
  for (let i = 0; i < 2; i++) { await a.sync(); await b.sync() }
  assert.deepEqual((await anna.s.listFiles(id)).sort(), ['img', ra, rb, rc, rd].sort())
  const calls = d.log.length
  await a.sync(); await b.sync()
  assert.deepEqual(d.log.slice(calls).map((l) => l.split(' ')[0]), Array(d.log.length - calls).fill('GET'))
})

test('a reader with an old index never gets the wrong image', async () => {
  const { d, anna, bruno, id } = await together()
  await anna.s.putFile(id, 'x', new Blob(['xxxx']))
  await bruno.s.list()
  assert.equal(await text(await bruno.s.getFile(id, 'x')), 'xxxx')
  const p = kindOf(d, 'pack')[0]!, other = await seat(new FakeDrive(), 'anna')
  await other.s.putFile(id, 'y', new Blob(['yyyy'])); await other.s.putFile(id, 'x', new Blob(['xxxx'])); await other.s.putFile(id, 'z', new Blob(['z'.repeat(200)]))
  p.content = kindOf(other.browser.drive, 'pack')[0]!.content; p.rev = 9999
  assert.equal(await text(await bruno.s.getFile(id, 'x')), 'xxxx')
  assert.equal(await bruno.s.getFile(id, 'img'), null)
})

test('a large pack goes up in the resumable way, and starts again if it stops', async () => {
  const d = new FakeDrive(), { s } = await seat(d, 'anna'), id = newId(), big = new Uint8Array(6 * 1024 * 1024).map((_, i) => i * 7)
  await s.write(note(id))
  d.refuse(/^PUT/, 503)
  await s.putFile(id, 'big', new Blob([big]))
  await s.putFile(id, 'small', new Blob(['s']))
  assert.ok(d.log.filter((l) => l.startsWith('PUT')).length === 3)
  assert.deepEqual(new Uint8Array(await (await s.getFile(id, 'big'))!.arrayBuffer()), big)
  assert.equal(await text(await s.getFile(id, 'small')), 's')
})

test('on iPhone the invite goes through Google’s page and back', async () => {
  const { d, bruno, id, invite } = await shared()
  const phone = new FakeBrowser(d, 'bruno')
  phone.apple = true
  const s = drive(CONFIG, phone)
  void s.sharing.accept(invite).catch(() => {})
  const to = new URL(phone.left[0]!), q = to.searchParams
  assert.equal(to.origin + to.pathname, 'https://accounts.google.com/o/oauth2/v2/auth')
  assert.deepEqual([q.get('trigger_onepick'), q.get('allow_multiple'), q.get('prompt'), q.get('redirect_uri')], ['true', 'true', 'consent', 'https://app.example/spaces/'])
  for (const f of q.get('file_ids')!.split(',')) d.grant(f, 'bruno')
  const t = d.token('bruno'), good = `#access_token=${t.value}&expires_in=3600&scope=${encodeURIComponent(q.get('scope')!)}&state=${q.get('state')}`

  // an answer this page did not ask for, while it waits for another one
  const stranger = Object.assign(new FakeBrowser(d, 'bruno'), { apple: true })
  void drive(CONFIG, stranger).sharing.accept(invite).catch(() => {})
  stranger.url += good
  assert.equal(await drive(CONFIG, stranger).finishRedirect(), null)
  assert.ok(!stranger.url.includes('ya29'))

  phone.url += good
  const back = drive(CONFIG, phone), p = back.finishRedirect()
  assert.equal(phone.url, 'https://app.example/spaces/')
  assert.deepEqual(await p, { id })
  assert.equal(back.signedIn(), true)
  assert.equal(await back.finishRedirect(), null)
  assert.deepEqual((await back.list()).map((e) => e.id), [id])
  assert.equal(bruno.browser.picked.length, 0)
})

test('on iPhone, when Google sends only a code, one more tap is enough', async () => {
  const { d, id, invite } = await shared()
  const phone = Object.assign(new FakeBrowser(d, 'bruno'), { apple: true })
  const gaveUp = assert.rejects(drive(CONFIG, phone).sharing.accept(invite), /Non hai scelto/)
  const q = new URL(phone.left[0]!).searchParams
  phone.goBack()
  await gaveUp
  for (const f of q.get('file_ids')!.split(',')) d.grant(f, 'bruno')
  phone.url += `?code=4/abcdefghijk&state=${q.get('state')}&picked_file_ids=${q.get('file_ids')}`
  const s = drive(CONFIG, phone)
  assert.deepEqual(await s.finishRedirect(), { invite })
  assert.equal(phone.url, 'https://app.example/spaces/')
  await s.prepare()
  assert.deepEqual(await s.sharing.accept(invite), { id })
  assert.equal(phone.left.length, 1)
})

test('on iPhone, with a server, that code is enough and nobody taps again', async () => {
  const { d, id, invite } = await shared(), asked: Record<string, unknown>[] = []
  const phone = Object.assign(new FakeBrowser(d, 'bruno'), { apple: true }), real = phone.fetch
  Object.assign(phone, {
    codeClient: async () => async () => { throw new Error('no window on this way') },
    fetch: async (u: string, i: RequestInit) => {
      if (!u.startsWith('https://server.example/')) return real.call(phone, u, i)
      if (u.endsWith('/')) return Response.json({ signIn: true, hands: true })
      asked.push({ path: new URL(u).pathname, ...JSON.parse(String(i.body)) as object }); const t = d.token('bruno')
      return Response.json({ token: t.value, seconds: t.seconds, kept: 'A.box' })
    },
  })
  const config = { ...CONFIG, server: 'https://server.example' }, first = drive(config, phone); await first.prepare!()
  void first.sharing.accept(invite).catch(() => {})
  const q = new URL(phone.left[0]!).searchParams; assert.equal(q.get('response_type'), 'code')
  for (const f of q.get('file_ids')!.split(',')) d.grant(f, 'bruno')
  phone.url += `?code=4/abcdefghijk&state=${q.get('state')}&picked_file_ids=${q.get('file_ids')}`
  const s = drive(config, phone); assert.deepEqual(await s.finishRedirect(), { id })
  assert.equal(phone.url, 'https://app.example/spaces/', 'the code does not stay in the address'); assert.equal(s.signedIn(), true)
  assert.deepEqual(asked.map(({ path, code, page }) => [path, code, page]), [['/sign-in/start', '4/abcdefghijk', true]]); assert.equal((await phone.box.get())?.box, 'A.box')
})

test('on iPhone, saying no is said in plain words', async () => {
  const { d, invite } = await shared(), phone = Object.assign(new FakeBrowser(d, 'bruno'), { apple: true })
  void drive(CONFIG, phone).sharing.accept(invite).catch(() => {})
  phone.url += `#error=access_denied&state=${new URL(phone.left[0]!).searchParams.get('state')}`
  await assert.rejects(drive(CONFIG, phone).finishRedirect(), /annullato/)
})

test('errors speak to people and carry no address, token or key', async () => {
  const { d, anna, bruno, id } = await together(), token = d.token('anna').value
  const dirty = `The user ${mail('anna')} (Bearer ${token}) key=${CONFIG.apiKey} at https://www.googleapis.com/x?key=${CONFIG.apiKey} client ${CONFIG.clientId}`
  const errors: Error[] = []
  const collect = async (p: Promise<unknown>, says: RegExp) => { await assert.rejects(p, (e: Error) => { errors.push(e); assert.match(e.message, says); return true }) }
  const cases: [number, string, RegExp][] = [
    [403, 'storageQuotaExceeded', /è finito/], [403, 'insufficientFilePermissions', /permesso/], [403, 'dailyLimitExceeded', /occupato/],
    [403, 'domainPolicy', /account Google/], [404, 'notFound', /non c’è più/], [400, 'badRequest', /non ha accettato/],
  ]
  for (const [status, reason, says] of cases) { d.refuse(SAVE_DOC, status, reason, {}, dirty); await collect(anna.s.write(note(id)), says) }
  d.next(/./, () => { throw new TypeError(`Failed to fetch ${dirty}`) })
  await collect(anna.s.list(), /connessione/)
  for (const f of d.files.values()) if (f.shared.has('bruno')) f.shared.set('bruno', 'reader')
  await collect(bruno.s.write(note(id)), /permesso/)
  d.revoke('bruno')
  await collect(bruno.s.list(), /scaduto/)
  for (const e of errors) {
    assert.ok(e.cause instanceof Error, `${e.message}: no cause`)
    const all = [e.message, e.stack, (e.cause as Error).message, (e.cause as Error).stack, JSON.stringify(e)].join('\n')
    for (const secret of ['@example.com', 'ya29', 'AIza', CONFIG.clientId]) assert.ok(!all.includes(secret), `${secret} in: ${all}`)
  }
})

test('inviting by address shares the folder once, and the words are ours', async () => {
  const { d, anna, id } = await shared()
  const r = await anna.s.sharing.add(id, 'Vacanze', 'carla@example.com', (link) => `vieni: ${link}`)
  assert.equal(r.mailed, true); assert.deepEqual(d.mails, [{ to: 'carla@example.com', text: `vieni: ${r.link}` }])
  assert.equal(kindOf(d, 'folder').length, 1); assert.equal(kindOf(d, 'folder')[0]!.shared.get('carla'), 'writer')
  assert.equal((await anna.s.sharing.add(id, 'Vacanze', 'nomail@example.com', String)).mailed, false)
  await assert.rejects(anna.s.sharing.add(id, 'Vacanze', 'nobody@example.com', String), (e: Error) => /non accetta/.test(e.message) && !String(e.cause).includes('@'))
  await assert.rejects(anna.s.sharing.add('map', 'x', 'carla@example.com', String), /solo tua/)
})

test('a link open to everybody: read with the key alone, until it is closed', async () => {
  const { d, anna, id } = await shared(), stranger = drive(CONFIG, new FakeBrowser(d, 'carla')).sharing!
  const link = (await anna.s.sharing.open(id, 'Vacanze')).split('#look=')[1]!
  assert.deepEqual([...kindOf(d, 'folder')[0]!.shared].filter(([who]) => who === 'anyone'), [['anyone', 'reader']])
  assert.equal((await anna.s.list()).find((e) => e.id === id)?.open, true)
  const r = await stranger.watch(link)
  assert.equal(r?.doc?.id, id); assert.deepEqual(await stranger.watch(link, r!.version), { version: r!.version })
  await anna.s.putFile(id, 'foto', new Blob(['ciao'], { type: 'image/png' })); assert.equal(await (await stranger.watchFile(link, 'foto'))!.text(), 'ciao')
  await anna.s.sharing.close(id); assert.equal(await stranger.watch(link), null)
  assert.equal((await anna.s.list()).find((e) => e.id === id)?.open, false)
  await assert.rejects(anna.s.sharing.open('map', 'x'), /solo tua/); await assert.rejects(stranger.watch('drive.x'), /./)
})

test('a link cannot bring in anything but a space', async () => {
  for (const bad of ['map', 'me', 'sheet', `mine_${newId()}`]) {
    const { d, anna, id } = await shared(), link = (await anna.s.sharing.open(id, 'x')).split('#look=')[1]!, file = d.files.get(link.split('.')[1]!)!
    file.content = new TextEncoder().encode(new TextDecoder().decode(file.content).replaceAll(id, bad))
    await assert.rejects(drive(CONFIG, new FakeBrowser(d, 'carla')).sharing!.watch(link), /./, bad)
  }
})

const TYPES = ['application/json'], PHOTOS = ['application/x-spaces-pack']
/** As it was when it was shared by a version that did not write which file goes with which. */
const before = (d: FakeDrive): void => { for (const f of d.files.values()) { delete f.appProperties['mate']; delete f.description } }

test('find: with no link, from what others have shared to the space', async () => {
  const { bruno, id, invite } = await shared()
  await bruno.s.write(note(newId(), 'mio')) // one's own files are not in the list
  assert.equal(await bruno.s.sharing.find!(), invite)
  assert.deepEqual(bruno.browser.picked.map((p) => [p.ids, p.types, p.folder]), [[undefined, TYPES, undefined]])
  assert.deepEqual(await bruno.s.sharing.accept(invite), { id }); assert.equal(bruno.browser.picked.length, 1, 'chosen: nothing else is asked')
})

for (const hideLabels of [false, true]) test(`find: shared before the files said it, the pictures are looked for ${hideLabels ? 'among all, without labels' : 'in the folder it is in'}`, async () => {
  const { d, bruno, id, invite } = await shared(Object.assign(new FakeDrive(), { hideLabels })); before(d); const folder = kindOf(d, 'folder')[0]!.id, only = `drive.${invite.split('.')[1]}`
  assert.equal(await bruno.s.sharing.find!(), only); assert.deepEqual(await bruno.s.sharing.accept(only), { id }); assert.equal(await bruno.s.photos!.ask(id), true)
  assert.deepEqual(bruno.browser.picked.map((p) => [p.types, p.folder]), [[TYPES, undefined], [PHOTOS, hideLabels ? undefined : folder]])
  assert.equal(await text(await bruno.s.getFile(id, 'img')), 'mare')
})

test('find: closing the window, or a file that is not ours, brings nothing in', async () => {
  const { d, bruno } = await shared(); bruno.browser.choose = () => null
  assert.equal(await bruno.s.sharing.find!(), null)
  const f = kindOf(d, 'doc')[0]!; d.files.set('recipe-0000001', { ...f, id: 'recipe-0000001', name: 'ricetta.json', owner: 'carla', parents: ['root-carla'], appProperties: {}, content: new TextEncoder().encode('{"torta":1}'), shared: new Map([['bruno', 'writer']]), granted: new Set(['carla']) })
  bruno.browser.choose = () => ['recipe-0000001']; await assert.rejects(bruno.s.sharing.find!(), /non è di uno spazio/); assert.deepEqual(await bruno.s.list(), [])
})

test('find: two files of different spaces lead to one, never to a mix', async () => {
  const { d, anna, bruno, id, invite } = await shared(), b = newId()
  await anna.s.write(note(b, 'altro')); const second = await anna.s.sharing.invite(b, 'Orto'); d.share(second.page.split('/').pop()!, 'bruno')
  const doc = invite.split('.')[1]!, pack = inviteOf(second.link).split('.')[2]!; bruno.browser.choose = (ids) => ids.length > 1 ? [doc, pack] : ids
  assert.equal(await bruno.s.sharing.find!(), invite); assert.deepEqual(await bruno.s.sharing.accept(invite), { id }); assert.deepEqual((await bruno.s.list()).map((e) => e.id), [id])
})

test('find: a space shared before gets what is missing at the next change of who made it, once', async () => {
  const { d, anna, id, invite } = await together(); before(d); const [, doc, pack] = invite.split('.')
  const later = await seat(d, 'anna'); await later.s.list(); await later.s.write((await later.s.read(id))!.doc)
  assert.deepEqual([d.files.get(doc!)!.appProperties['mate'], d.files.get(pack!)!.appProperties['mate']], [pack, doc])
  const from = d.log.length; await later.s.write((await later.s.read(id))!.doc); assert.ok(!d.log.slice(from).some((l) => /^PATCH \/drive/.test(l)))
  await anna.s.sharing.invite(id, 'Vacanze'); assert.match(kindOf(d, 'folder')[0]!.description!, /#invite=drive\./)
})

test('the folder says how to open the space, and what a person writes there stays', async () => {
  const { d, anna, id, link } = await shared(), folder = kindOf(d, 'folder')[0]!
  assert.equal(folder.description, `Per aprire lo spazio "Vacanze": ${link}`)
  folder.description = 'Le nostre vacanze'; await (await seat(d, 'anna')).s.sharing.invite(id, 'Vacanze'); assert.equal(folder.description, 'Le nostre vacanze'); assert.ok(anna)
})

/** The page of Google as the person leaves it: with these files chosen. */
const chose = (d: FakeDrive, phone: FakeBrowser, ids: readonly string[], how: 'token' | 'code'): void => {
  const q = new URL(phone.left.at(-1)!).searchParams, t = d.token('bruno'); for (const f of ids) d.grant(f, 'bruno')
  phone.url += `${how === 'token' ? `#access_token=${t.value}&expires_in=3600&scope=${encodeURIComponent(q.get('scope')!)}` : '?code=4/abcdefghijk'}&state=${q.get('state')}${ids.length ? `&picked_file_ids=${ids.join(',')}` : ''}`
}
const iphone = (d: FakeDrive) => Object.assign(new FakeBrowser(d, 'bruno'), { apple: true })

test('find: on iPhone, the page of Google lists files of ours and the way back leads into the space', async () => {
  const { d, id, invite } = await shared(), phone = iphone(d); void drive(CONFIG, phone).sharing.find!().catch(() => {})
  const q = new URL(phone.left[0]!).searchParams; assert.deepEqual([q.get('mimetypes'), q.get('file_ids'), q.get('allow_multiple'), q.get('trigger_onepick')], [TYPES.join(','), null, 'true', 'true'])
  chose(d, phone, invite.split('.').slice(1), 'token')
  assert.deepEqual(await drive(CONFIG, phone).finishRedirect(), { id }); assert.equal(phone.picked.length, 0)
})

test('find: on iPhone, one file chosen is enough, and the pictures are asked for the same way', async () => {
  const { d, id, invite } = await shared(), phone = iphone(d), [, doc, pack] = invite.split('.'); void drive(CONFIG, phone).sharing.find!().catch(() => {})
  chose(d, phone, [doc!], 'token'); const s = drive(CONFIG, phone); assert.deepEqual(await s.finishRedirect(), { id }); assert.equal(s.photos!.hidden(id), true)
  void s.photos!.ask(id).catch(() => {}); await new Promise((r) => setTimeout(r, 20)); assert.equal(phone.left.length, 2); assert.equal(new URL(phone.left[1]!).searchParams.get('file_ids'), pack)
  chose(d, phone, [pack!], 'token'); const back = drive(CONFIG, phone); assert.deepEqual(await back.finishRedirect(), { id }); assert.equal(await text(await back.getFile(id, 'img')), 'mare')
})

test('find: on iPhone, only the pictures chosen in a page of before: one more tap asks for the space', async () => {
  const { d, id, invite } = await shared(), phone = iphone(d), [, doc, pack] = invite.split('.'); void drive(CONFIG, phone).sharing.find!().catch(() => {})
  chose(d, phone, [pack!], 'token'); const s = drive(CONFIG, phone); assert.deepEqual(await s.finishRedirect(), { invite })
  void s.sharing.accept(invite).catch(() => {}); await new Promise((r) => setTimeout(r, 20)); assert.equal(new URL(phone.left[1]!).searchParams.get('file_ids'), doc)
  chose(d, phone, [doc!], 'token'); const back = drive(CONFIG, phone); assert.deepEqual(await back.finishRedirect(), { id }); assert.equal(back.photos!.hidden(id), false)
})

test('find: on iPhone, when Google sends only a code, one more tap is enough', async () => {
  const { d, id, invite } = await shared(), phone = iphone(d); void drive(CONFIG, phone).sharing.find!().catch(() => {})
  chose(d, phone, invite.split('.').slice(1), 'code'); const s = drive(CONFIG, phone), back = await s.finishRedirect(); assert.ok(back && 'invite' in back)
  await s.prepare(); assert.deepEqual(await s.sharing.accept(back.invite), { id }); assert.equal(phone.left.length, 1)
})

test('find: on iPhone, nothing chosen is said, and a made-up answer is worth nothing', async () => {
  const { d } = await shared(), phone = iphone(d); void drive(CONFIG, phone).sharing.find!().catch(() => {})
  chose(d, phone, [], 'token'); await assert.rejects(drive(CONFIG, phone).finishRedirect(), /Non hai scelto/)
  await assert.rejects(drive(CONFIG, phone).sharing.accept('found.anything'), /non è valido/)
})
