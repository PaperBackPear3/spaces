import assert from 'node:assert/strict'
import { test } from 'node:test'
import './italian.ts'
import { newDoc } from '../../src/core/document.ts'
import { drive } from '../../src/storage/drive/index.ts'
import type { Token } from '../../src/storage/drive/browser.ts'
import { CONFIG, FakeBrowser, FakeDrive } from './fake-drive.ts'

/** Whoever is at this browser can change: the next window is of another account. */
class Shared extends FakeBrowser {
  who: string
  constructor(d: FakeDrive, who: string) { super(d, who); this.who = who }
  override async tokenClient(): Promise<() => Promise<Token>> { return async () => { this.asked++; return this.drive.token(this.who) } }
}
const hour = (d: FakeDrive): void => { d.now += 3_600_000 }
const device = async (who = 'anna') => { const d = new FakeDrive(), b = new Shared(d, who), far = drive(CONFIG, b), asked: string[] = []; await far.prepare(); await far.signIn(); return { d, b, far, asked } }
const about = /^GET \/drive\/v3\/about/

test('door: nothing is asked for an account before it has been let in', async () => {
  const ways: ((f: Awaited<ReturnType<typeof device>>['far']) => Promise<unknown>)[] = [
    (f) => f.list(), (f) => f.version!('map'), (f) => f.read('map'), (f) => f.write(newDoc('map')), (f) => f.remove('map'), (f) => f.putFile('map', 'x', new Blob(['x'])), (f) => f.getFile('map', 'x'), (f) => f.listFiles('map'),
    (f) => f.account!(), (f) => f.used!(), (f) => f.sizes!(), (f) => f.board!('s').read(), (f) => f.board!('s').write({ a: 'b' }), (f) => f.pass!('s'), (f) => f.large!.send('s', new Blob(['x']), 'x'), (f) => f.large!.mine('drive.abcdefghijkl'), (f) => f.large!.hold('s', ['drive.abcdefghijkl']),
    (f) => f.sharing.accept('drive.abcdefghijkl.abcdefghijkl'), (f) => f.sharing.find!(), (f) => f.sharing.invite('s', 'S'), (f) => f.sharing.open('s', 'S'), (f) => f.sharing.close('s'), (f) => f.sharing.add('s', 'S', 'carla@example.com', () => ''),
  ]
  for (const way of ways) {
    const { d, b, far, asked } = await device(); far.door!.guard(async (who) => { asked.push(who); throw new Error('not yours') })
    await assert.rejects(way(far), /not yours/, String(way)); assert.ok(d.log.length > 0 && d.log.every((l) => about.test(l)), `${way}: ${d.log}`); assert.deepEqual(asked, ['p-anna']); assert.deepEqual(b.picked, []); assert.equal(d.files.size, 0)
  }
})

test('door: while it is being decided everything waits', async () => {
  const { d, far } = await device(); let yes = (): void => {}; far.door!.guard(() => new Promise((ok) => { yes = ok }))
  const all = Promise.all([far.list(), far.write(newDoc('map')), far.door!.open()]); for (let i = 0; i < 20; i++) await new Promise((ok) => setImmediate(ok))
  assert.equal(d.log.length, 1); yes(); await all; assert.equal(d.log.filter((l) => about.test(l)).length, 1, 'asked once')
})

test('door: another permission is asked again, wherever it comes from', async () => {
  const { d, b, far, asked } = await device(); far.door!.guard(async (who) => { asked.push(who); if (who !== 'p-anna') throw new Error('not yours') })
  await far.write(newDoc('map')); await far.list(); assert.deepEqual(asked, ['p-anna'])
  hour(d); await far.signIn(); await far.list(); assert.deepEqual(asked, ['p-anna', 'p-anna'], 'the same person, another permission')
  hour(d); b.who = 'bea'; await far.signIn(); const files = JSON.stringify([...d.files.values()].map((f) => [f.id, f.rev])), n = d.log.length
  await assert.rejects(far.write(newDoc('map')), /not yours/); assert.ok(d.log.slice(n).every((l) => about.test(l))); assert.equal(JSON.stringify([...d.files.values()].map((f) => [f.id, f.rev])), files)
  // coming back, nothing of before is mistaken for something else
  await far.signOut!(); b.who = 'anna'; await far.signIn(); assert.deepEqual((await far.list()).map((e) => e.id), ['map'])
})

test('door: what comes from an account does not stay in what the browser keeps by itself', async () => {
  const { d, far } = await device(), real = d.fetch.bind(d), how: unknown[] = []; Object.assign(d, { fetch: (u: string, o: RequestInit) => { how.push(o.cache); return real(u, o) } })
  await far.write(newDoc('map')); await far.putFile('map', 'x', new Blob(['x'])); await far.read('map'); await far.getFile('map', 'x'); assert.ok(how.length > 5); assert.deepEqual([...new Set(how)], ['no-store'])
})

test('door: when nobody can tell who it is nothing goes on, and it is asked again', async () => {
  const { d, far, asked } = await device(); far.door!.guard(async (who) => { asked.push(who) })
  d.refuse(about, 403, 'insufficientPermissions'); await assert.rejects(far.list()); assert.deepEqual(asked, []); assert.equal(d.log.length, 1)
  await far.list(); assert.deepEqual(asked, ['p-anna'])
  const other = await device(); Object.assign(other.d, { fetch: async () => Response.json({ user: { displayName: 'Anna' } }) }); other.far.door!.guard(async (who) => { other.asked.push(who) }); await assert.rejects(other.far.door!.open()); assert.deepEqual(other.asked, [], 'nobody to ask about')
})
