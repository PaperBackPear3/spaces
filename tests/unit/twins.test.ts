// Files that say they are a space they are not. Whoever makes a file chooses its date, and whoever may write in one chooses its labels and what it says it is.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import './italian.ts'
import { Clock, newDoc, newId, write, type Doc } from '../../src/core/document.ts'
import { exportAll, importAll } from '../../src/core/backup.ts'
import { Store } from '../../src/core/store.ts'
import { ties } from '../../src/map/ties.ts'
import { memory } from '../../src/storage/memory.ts'
import { drive, type DriveProvider } from '../../src/storage/drive/index.ts'
import { CONFIG, FakeBrowser, FakeDrive } from './fake-drive.ts'

const seat = async (d: FakeDrive, user: string): Promise<DriveProvider> => { const s = drive(CONFIG, new FakeBrowser(d, user)); await s.prepare(); await s.signIn(); return s }
const say = (id: string, text: string): Doc => { const x = newDoc(id); write(x, new Clock('t'), id, { type: 'space', name: 'Diario' }); write(x, new Clock('t'), 'n', { type: 'note', text, parent: id }); return x }
const filesOf = (d: FakeDrive, user: string) => [...d.files.values()].filter((f) => f.owner === user)
const file = (d: FakeDrive, user: string, kind = 'doc') => filesOf(d, user).find((f) => f.appProperties['kind'] === kind)!
const has = (f: { content: Uint8Array }, text: string) => Buffer.from(f.content).toString().includes(text)
const code = (link: string) => new URL(link).hash.replace('#invite=', '')
/** `user` makes a space with that id, older than any other, and lets `to` in. */
async function twin(d: FakeDrive, user: string, id: string, to: string): Promise<string> {
  const s = await seat(d, user), old = new Set(d.files.keys()); await s.write(say(id, 'finto')); const { link, page } = await s.sharing.invite(id, 'Diario'); d.share(page.split('/').pop()!, to)
  for (const f of d.files.values()) if (f.owner === user && !old.has(f.id)) f.createdTime = '2001-01-01T00:00:00.000Z'
  return code(link)
}
/** Anna's space, with Bruno in. */
async function together(d = new FakeDrive()) {
  const anna = await seat(d, 'anna'), bruno = await seat(d, 'bruno'), id = newId(); await anna.write(say(id, 'vero')); const { link, page } = await anna.sharing.invite(id, 'Diario'), invite = code(link)
  d.share(page.split('/').pop()!, 'bruno'); await bruno.sharing.accept(invite); await bruno.photos!.ask(id); return { d, anna, bruno, id, invite }
}

test('an invite to a file that says it is a space of mine is refused, and mine stays mine', async () => {
  const d = new FakeDrive(), anna = await seat(d, 'anna'), id = newId(); await anna.write(say(id, 'vero')); const invite = await twin(d, 'carla', id, 'anna')
  await assert.rejects(anna.sharing.accept(invite), /apre un’altra copia/)
  // she has chosen the files in Google's window, so from now on the app sees them: at the next visit too
  for (const s of [anna, await seat(d, 'anna')]) { await s.list(); await s.write(say(id, 'segreto')); await s.putFile(id, newId(), new Blob(['foto segreta'])); }
  assert.ok(has(file(d, 'anna'), 'segreto')); for (const f of filesOf(d, 'carla')) assert.ok(!has(f, 'segret'), `${f.appProperties['kind']} of Carla`)
})

test('nor can a third person take the place of who made a space I am in', async () => {
  const { d, bruno, id } = await together(), invite = await twin(d, 'carla', id, 'bruno'); await bruno.list()
  await assert.rejects(bruno.sharing.accept(invite), /apre un’altra copia/); await bruno.list(); await bruno.write(say(id, 'segreto')); await bruno.putFile(id, newId(), new Blob(['foto segreta']))
  assert.ok(has(file(d, 'anna'), 'segreto')); assert.ok(has(file(d, 'anna', 'pack'), 'foto segreta')); for (const f of filesOf(d, 'carla')) assert.ok(!has(f, 'segret'))
})

test('who may write in a space of mine cannot make its files pass for another space of mine', async () => {
  const { d, anna, id } = await together(), secret = newId(); await anna.write(say(secret, 'mio')); await anna.list()
  // with the key of the app Bruno can write labels and contents of all that is in the folder of the first space, which is older
  for (const f of filesOf(d, 'anna').filter((f) => f.appProperties['doc'] === id)) { f.appProperties['doc'] = secret; f.content = new TextEncoder().encode(Buffer.from(f.content).toString('latin1').replaceAll(id, secret)) }
  await anna.list().catch(() => {}); await anna.write(say(secret, 'segreto')).catch(() => {}); await anna.putFile(secret, newId(), new Blob(['foto segreta'])).catch(() => {})
  const open = [...d.files.values()].filter((f) => f.parents.some((p) => d.files.get(p)?.shared.has('bruno'))); assert.equal(open.length, 2); for (const f of open) assert.ok(!has(f, 'segret'), `${f.appProperties['kind']}, which Bruno can read`)
})

/** The app as it is on one device: what is learnt goes on the person's own map, and with it on Drive. */
async function device(d: FakeDrive, user: string, far?: DriveProvider) {
  const s = new Store(memory(), new Clock(user, () => d.now)), errors: string[] = []; s.onError = (e) => { errors.push((e as Error).message) }
  await s.open('map'); const f = far ?? await seat(d, user); f.ties!.use(ties(s, () => undefined)); s.connect(f)
  return { s, far: f, errors, async round() { await s.sync(); await s.flush(); await s.sync() }, async say(id: string, text: string) { s.change(id, 'n', { type: 'note', text, parent: id }); await s.flush(); await s.sync() } }
}
const textIn = (s: Store, id: string) => s.object(id, 'n')?.['text']
const noneOf = (d: FakeDrive, user: string, text: string) => { for (const f of filesOf(d, user)) assert.ok(!has(f, text), `${f.appProperties['kind']} of ${user}`) }

for (const hidden of [false, true]) test(`which file it is follows me on another device, ${hidden ? 'also when labels do not reach others' : 'and a refused one stays refused'}`, async () => {
  const d = Object.assign(new FakeDrive(), { hideLabels: hidden }), { bruno, id } = await together(d), one = await device(d, 'bruno', bruno); await one.round()
  await assert.rejects(bruno.sharing.accept(await twin(d, 'carla', id, 'bruno')), /apre un’altra copia/)
  const other = await device(d, 'bruno'); await other.round(); assert.equal(textIn(other.s, id), 'vero')
  await other.say(id, 'segreto'); assert.ok(has(file(d, 'anna'), 'segreto')); noneOf(d, 'carla', 'segreto'); assert.deepEqual(other.errors, [])
})

test('a refused invite changes nothing, here or there', async () => {
  const d = new FakeDrive(), one = await device(d, 'anna'), id = newId(); await one.say(id, 'vero'); await one.round(); const invite = await twin(d, 'carla', id, 'anna')
  const look = () => JSON.stringify([one.s.doc('map'), one.s.doc(id), filesOf(d, 'anna').map((f) => [f.id, f.rev, f.trashed, f.parents, f.appProperties])]), before = look()
  await assert.rejects(one.far.sharing.accept(invite), /apre un’altra copia/); assert.equal(look(), before)
  await one.round(); assert.equal(textIn(one.s, id), 'vero'); assert.equal(look(), before)
})

test('through Google’s page on iPhone it is refused the same way', async () => {
  const d = new FakeDrive(), anna = await seat(d, 'anna'), id = newId(); await anna.write(say(id, 'vero')); const invite = await twin(d, 'carla', id, 'anna')
  const phone = Object.assign(new FakeBrowser(d, 'anna'), { apple: true }); void drive(CONFIG, phone).sharing.accept(invite).catch(() => {})
  const q = new URL(phone.left[0]!).searchParams; for (const f of q.get('file_ids')!.split(',')) d.grant(f, 'anna')
  phone.url += `#access_token=${d.token('anna').value}&expires_in=3600&scope=${encodeURIComponent(q.get('scope')!)}&state=${q.get('state')}`
  const back = drive(CONFIG, phone); await assert.rejects(back.finishRedirect(), /apre un’altra copia/)
  await back.write(say(id, 'segreto')); assert.ok(has(file(d, 'anna'), 'segreto')); noneOf(d, 'carla', 'segreto')
})

test('nor with the right file and somebody else’s pictures', async () => {
  const { d, anna, bruno, id, invite } = await together(), fake = await twin(d, 'carla', id, 'bruno'), mixed = [...invite.split('.').slice(0, 2), fake.split('.')[2]].join('.')
  d.grant(fake.split('.')[2]!, 'bruno') // chosen in some other way: from now on the app sees it
  await assert.rejects(bruno.sharing.accept(mixed), /apre un’altra copia/); await bruno.putFile(id, newId(), new Blob(['foto segreta'])); noneOf(d, 'carla', 'foto segreta'); assert.equal((await anna.listFiles(id)).length, 1)
})

test('the same invite again is always good, and so is a space given back by who made it', async () => {
  const { d, anna, bruno, id, invite } = await together(); assert.deepEqual(await bruno.sharing.accept(invite), { id }); assert.deepEqual(await (await seat(d, 'bruno')).sharing.accept(invite), { id })
  await anna.remove(id); await bruno.list(); await anna.write(say(id, 'di nuovo')); const { link, page } = await anna.sharing.invite(id, 'Diario'); d.share(page.split('/').pop()!, 'bruno')
  // while hers is gone nobody else may give it
  await assert.rejects(bruno.sharing.accept(await twin(d, 'carla', id, 'bruno')), /apre un’altra copia/)
  assert.deepEqual(await bruno.sharing.accept(code(link)), { id }); await bruno.write(say(id, 'segreto')); assert.ok(filesOf(d, 'anna').some((f) => !f.trashed && has(f, 'segreto'))); noneOf(d, 'carla', 'segreto')
})

test('two strangers with the same space, and nothing written down: neither gets anything', async () => {
  const { d, bruno, id } = await together(); await bruno.sharing.accept(await twin(d, 'carla', id, 'bruno')).catch(() => {})
  const s = await seat(d, 'bruno'); assert.ok((await s.list()).find((e) => e.id === id)!.unsure)
  await assert.rejects(s.write(say(id, 'segreto')), /due versioni, di due persone/); for (const u of ['anna', 'carla']) noneOf(d, u, 'segreto')
})

test('my map is never a file somebody else can open, whatever is written on it', async () => {
  const { d, anna, id } = await together(); await anna.write(say('map', 'mia'))
  for (const f of filesOf(d, 'anna').filter((f) => f.appProperties['doc'] === id)) { f.appProperties['doc'] = 'map'; f.content = new TextEncoder().encode(Buffer.from(f.content).toString('latin1').replaceAll(id, 'map')) }
  const s = await seat(d, 'anna'); await s.write(say('map', 'segreto')); for (const f of d.files.values()) if (f.parents.some((p) => d.files.get(p)?.shared.has('bruno'))) assert.ok(!has(f, 'segreto'))
})

test('a copy received from somebody cannot say that their file is a space of mine', async () => {
  const d = new FakeDrive(), one = await device(d, 'anna'), id = newId(); await one.say(id, 'vero'); await one.round(); const invite = await twin(d, 'carla', id, 'anna'); await assert.rejects(one.far.sharing.accept(invite))
  const evil = newDoc('map'), c = new Clock('z', () => d.now + 1e6); for (const [i, kind] of ['doc', 'pack'].entries()) write(evil, c, `at_${invite.split('.')[i + 1]}`, { type: 'at', doc: id, kind, by: 'p-carla' })
  const copy = JSON.parse(await (await exportAll(one.s)).text()) as { docs: Doc[] }; copy.docs = [evil]; await importAll(one.s, new Blob([JSON.stringify(copy)]))
  await one.round(); await one.say(id, 'segreto'); assert.ok(has(file(d, 'anna'), 'segreto')); noneOf(d, 'carla', 'segreto')
})

test('when the space of somebody is gone, what I write in it goes in a file of mine, not in that of a stranger', async () => {
  const { d, anna, bruno, id } = await together(); await assert.rejects(bruno.sharing.accept(await twin(d, 'carla', id, 'bruno')), /apre un’altra copia/)
  await anna.remove(id); await bruno.list(); await bruno.write(say(id, 'segreto')); await bruno.putFile(id, newId(), new Blob(['foto segreta'])); noneOf(d, 'carla', 'segret'); assert.ok(has(file(d, 'bruno'), 'segreto'))
})

test('a second file is refused even from who made the first, as long as the first is there', async () => {
  const { d, bruno, id } = await together(), invite = await twin(d, 'carla', id, 'bruno'), second = filesOf(d, 'carla'); for (const f of second) f.owner = 'anna'
  await assert.rejects(bruno.sharing.accept(invite), /apre un’altra copia/); await bruno.write(say(id, 'segreto')); for (const f of second) assert.ok(!has(f, 'segreto'))
})

test('a space I only look at can become one I am in, but only the same one', async () => {
  const d = new FakeDrive(), anna = await seat(d, 'anna'), id = newId(); await anna.write(say(id, 'vero')); const { link, page } = await anna.sharing.invite(id, 'Diario'); d.share(page.split('/').pop()!, 'bruno')
  const s = new Store(memory(), new Clock('bruno')), bruno = await seat(d, 'bruno'); await s.open('map'); bruno.ties!.use(ties(s, (x) => (x === id ? code(link) : undefined)))
  await assert.rejects(bruno.sharing.accept(await twin(d, 'carla', id, 'bruno')), /apre un’altra copia/); assert.deepEqual(await bruno.sharing.accept(code(link)), { id })
})

test('the file of a space I am in cannot turn into another space', async () => {
  const { d, bruno, id, invite } = await together(), to = newId()
  for (const f of filesOf(d, 'anna').filter((f) => f.appProperties['doc'] === id)) { f.content = new TextEncoder().encode(Buffer.from(f.content).toString('latin1').replaceAll(id, to)); f.rev += 1000 }
  await assert.rejects(bruno.sharing.accept(invite), /apre un’altra copia/); assert.ok(!(await bruno.list()).some((e) => e.id === to))
})

test('as long as my map cannot be read, a space that is not certain is not touched', async () => {
  const far = memory([{ doc: newDoc('map') }, { doc: say('a', 'uno') }, { doc: say('b', 'due') }]), asked: string[] = [], s = new Store(memory(), new Clock('t')); s.onError = () => {}
  let down = true; await s.open('map')
  s.connect({ ...far, list: async () => (await far.list()).map((e) => ({ ...e, ...(e.id === 'a' && { unsure: true }) })), read: async (id) => { asked.push(id); if (down && id === 'map') throw new Error('no'); return far.read(id) } })
  await s.sync(); assert.deepEqual(asked, ['map', 'b']); down = false; await s.sync(); assert.ok(asked.includes('a'))
})

test('who can write in a space cannot give their own file for its pictures', async () => {
  const d = new FakeDrive(), anna = await seat(d, 'anna'), id = newId(); await anna.write(say(id, 'vero')); await anna.putFile(id, 'r', new Blob(['foto vera'])); const { link, page } = await anna.sharing.invite(id, 'Diario'), [, , real] = code(link).split('.'); d.share(page.split('/').pop()!, 'bruno')
  const browser = new FakeBrowser(d, 'bruno'), bruno = drive(CONFIG, browser); await bruno.prepare(); await bruno.signIn(); await bruno.sharing.accept(code(link))
  const theirs = (await twin(d, 'carla', id, 'bruno')).split('.')[2]!; file(d, 'anna').appProperties['mate'] = theirs; await bruno.list()
  await assert.rejects(bruno.photos!.ask(id), /non ha le foto/); assert.equal(bruno.photos!.hidden(id), true); await bruno.list(); await assert.rejects(bruno.putFile(id, 'x', new Blob(['foto segreta']))); noneOf(d, 'carla', 'foto segreta')
  // opened again, that file can be read by now, and it is still not taken for the pictures
  const again = drive(CONFIG, browser); await again.prepare(); await again.signIn(); await again.list(); await again.read(id)
  assert.equal(again.photos!.hidden(id), true); await assert.rejects(again.putFile(id, 'x', new Blob(['foto segreta']))); noneOf(d, 'carla', 'foto segreta')
  // that one is known now: the right one is looked for in the folder
  browser.choose = () => [real!]; assert.equal(await bruno.photos!.ask(id), true); assert.equal(await (await bruno.getFile(id, 'r'))!.text(), 'foto vera')
})
