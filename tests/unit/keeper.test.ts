import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import type { Browser } from '../../src/storage/drive/browser.ts'
import { keeper, type Kept } from '../../src/storage/drive/keeper.ts'
import { session } from '../../src/storage/drive/session.ts'
import './italian.ts'

const HOUR = 3600_000, AT = 'https://server.example'

/**
 * One device with its tabs, and a server that says what the test wants. That our server and the real one say the same things
 * is for `server/tests`, where the signatures are really checked: here it is about when one asks and what one believes.
 */
class Device {
  now = 1_800_000_000_000
  windows: string[] = []; asked: string[] = []; bodies: Record<string, unknown>[] = []
  timers = new Map<number, { at: number; f: () => void }>()
  box: Kept | null = null
  up = true
  account = 'anna'
  /** The next answers of the server: a status and what it says. */
  next: [number, object][] = []
  readonly m = new Map<string, string>()
  #n = 0; #queue: Promise<unknown> = Promise.resolve()

  readonly browser = {
    now: () => this.now,
    kept: { getItem: (k: string) => this.m.get(k) ?? null, setItem: (k: string, v: string) => void this.m.set(k, v), removeItem: (k: string) => void this.m.delete(k) },
    box: { get: async () => this.box, set: async (k: Kept | null) => { this.box = k } },
    later: (ms: number, f: () => void) => { const id = ++this.#n; this.timers.set(id, { at: this.now + ms, f }); return () => { this.timers.delete(id) } },
    alone: <T>(f: () => Promise<T>) => { const p = this.#queue.then(f, f); this.#queue = p.catch(() => {}); return p },
    tokenClient: async (_c: string, _s: string, choose: () => boolean) => async () => { this.windows.push(choose() ? 'token, which account' : 'token'); return { value: `by-hand-${this.account}-${++this.#n}`, seconds: 3600 } },
    codeClient: async (_c: string, _s: string, choose: () => boolean) => async () => { this.windows.push(choose() ? 'code, which account' : 'code'); return `code-${this.account}` },
    fetch: async (url: string, init: RequestInit) => {
      const path = url.slice(AT.length); this.asked.push(path)
      assert.equal(init.credentials, 'omit'); assert.ok(!/code|box|by-hand/.test(url))
      if (!this.up) throw new TypeError('Failed to fetch')
      if (path === '/') return Response.json({ signIn: true, hands: true })
      const b = JSON.parse(String(init.body)) as Record<string, unknown>; this.bodies.push(b)
      const planned = this.next.shift(); if (planned) return planned[0] === 204 ? new Response(null, { status: 204 }) : Response.json(planned[1], { status: planned[0] })
      const who = path === '/sign-in/start' ? this.account : String(b['kept']).slice(4)
      return Response.json({ token: `short-${who}-${++this.#n}`, seconds: 3600, nonce: 'n1', ...(path === '/sign-in/start' && { kept: `box-${who}` }) })
    },
  } as unknown as Browser

  /** What began by itself is over: a signature takes as long as the computer wants. */
  async done(): Promise<void> { for (let q; q !== this.#queue;) { q = this.#queue; await q; await settle() } }

  open() { return session(this.browser, 'id', keeper(this.browser, `${AT}/`)) }
  /** Time goes by, and what was waiting for it happens. */
  async pass(ms: number): Promise<void> {
    const end = this.now + ms
    for (;;) {
      const [id, t] = [...this.timers].filter(([, t]) => t.at <= end).sort((a, b) => a[1].at - b[1].at)[0] ?? []
      if (!t) break
      this.timers.delete(id!); this.now = Math.max(this.now, t.at); t.f(); await settle(); await this.done()
    }
    this.now = end
  }
}
const settle = async (): Promise<void> => { for (let i = 0; i < 20; i++) await new Promise((ok) => setImmediate(ok)) }
const claims = (proof: unknown): Record<string, unknown> => JSON.parse(Buffer.from(String(proof).split('.')[1]!, 'base64url').toString()) as Record<string, unknown>
afterEach(settle)

test('kept: one tap, and the next day one is in again without any', async () => {
  const d = new Device(), s = d.open(); await s.prepare(); await s.signIn()
  assert.deepEqual(d.windows, ['code']); assert.match(s.token(), /^short-anna/)
  d.timers.clear(); d.now += 24 * HOUR // the app was closed
  const again = d.open(); assert.equal(again.signedIn(), false)
  assert.equal(await again.resume(), true); assert.match(again.token(), /^short-anna/); assert.deepEqual(d.windows, ['code'])
})

test('kept: the window opens within the tap itself', async () => {
  const d = new Device(), s = d.open(); await s.prepare(); const tap = s.signIn(); assert.deepEqual(d.windows, ['code'], 'Safari opens it only if nothing waits before'); await tap
})

test('kept: the key stays on the device and cannot be copied out of it', async () => {
  const d = new Device(), s = d.open(); await s.signIn()
  assert.equal(d.box!.keys.privateKey.extractable, false)
  await assert.rejects(crypto.subtle.exportKey('jwk', d.box!.keys.privateKey))
  assert.ok(![...d.m.values()].some((v) => v.includes('box')), 'the box is not left where every script looks')
})

test('kept: it is renewed before the hour ends, for as long as the app is open', async () => {
  const d = new Device(), s = d.open(); await s.signIn(); const first = s.token()
  await d.pass(49 * 60_000); assert.equal(s.token(), first)
  await d.pass(2 * 60_000); assert.notEqual(s.token(), first)
  for (let i = 0; i < 30; i++) { await d.pass(20 * 60_000); assert.equal(s.signedIn(), true) }
  assert.equal(d.windows.length, 1)
  assert.ok(d.asked.filter((a) => a === '/sign-in/renew').length <= 14)
})

test('kept: when the server is away the hour goes on, it is asked less and less, and it comes back by itself', async () => {
  const d = new Device(), s = d.open(); await s.signIn(); d.up = false; d.asked = []
  await d.pass(55 * 60_000); assert.equal(s.signedIn(), true); assert.ok(d.asked.length <= 6, String(d.asked.length))
  await d.pass(10 * 60_000); assert.equal(s.signedIn(), false); d.asked = []
  for (let i = 0; i < 40; i++) { assert.equal(await s.resume(), false); d.now += 15_000 } // what the app does while it is open
  assert.ok(d.asked.length <= 4, String(d.asked.length)); assert.ok(d.box, 'being away is not a reason to forget')
  d.up = true; d.now += 5 * 60_000; assert.equal(await s.resume(), true); assert.equal(d.windows.length, 1)
})

test('kept: when it is over it says so once, forgets, and one tap is enough', async () => {
  const d = new Device(), s = d.open(); await s.signIn(); d.next.push([401, { error: 'ended' }])
  await d.pass(51 * 60_000) // nobody was asking: it is said to the first who does
  assert.equal(s.signedIn(), false); assert.equal(d.box, null); assert.equal(d.m.size, 0)
  await assert.rejects(s.resume(), /Google ha chiuso il collegamento/); assert.equal(await s.resume(), false)
  await s.signIn(); assert.equal(s.signedIn(), true); assert.equal(d.windows.length, 2)
})

test('kept: with a wrong clock or an old word it signs again, and remembers', async () => {
  const d = new Device(), s = d.open(); await s.signIn(); const real = Math.floor(d.now / 1000) + 7200
  d.now += HOUR; d.next.push([400, { error: 'clock', now: real }], [409, { error: 'nonce', nonce: 'n2' }])
  assert.equal(await s.resume(), true)
  const [a, b, c] = d.bodies.slice(-3).map((x) => claims(x['proof'])); assert.equal(a!['nonce'], 'n1'); assert.equal(b!['iat'], real); assert.equal(c!['nonce'], 'n2'); assert.equal(c!['iat'], real)
  assert.equal(new Set([a, b, c].map((x) => x!['jti'])).size, 3)
  // one that never stops asking for another word is not believed for ever
  d.now += HOUR; d.next.push(...Array.from({ length: 9 }, (): [number, object] => [409, { error: 'nonce', nonce: 'x' }])); d.asked = []
  assert.equal(await s.resume(), false); assert.equal(d.asked.length, 3)
})

test('kept: with the server away or switched off, the window is the one of before', async () => {
  const d = new Device(); d.up = false; const s = d.open(); await s.prepare(); await s.signIn()
  assert.deepEqual(d.windows, ['token']); assert.equal(s.signedIn(), true); assert.equal(s.codes(), false)
  // back again: the next time it is used
  d.up = true; d.now += 2 * HOUR; await s.prepare(); await s.signIn(); assert.deepEqual(d.windows, ['token', 'code']); assert.ok(d.box)
})

test('kept: the server breaks right after the yes: it says so, and the next tap does without it', async () => {
  const d = new Device(), s = d.open(); await s.prepare(); d.next.push([503, { error: 'busy' }])
  await assert.rejects(s.signIn(), /non è andato in porto/); await settle()
  await s.signIn(); assert.deepEqual(d.windows, ['code', 'token']); assert.equal(s.signedIn(), true)
})

test('kept: coming in without the server forgets the box, which could be of another account', async () => {
  const d = new Device(), s = d.open(); await s.signIn(); assert.ok(d.box)
  d.up = false; d.account = 'bea'; d.now += 2 * HOUR; await s.prepare(); await s.signIn(); assert.match(s.token(), /bea/); assert.equal(d.box, null)
  d.up = true; await d.pass(3 * HOUR); assert.equal(await s.resume(), false, 'it never goes back to be Anna by itself')
})

/** All that is left after signing out: that the next time one has to say who one is. */
const onlyThat = [['spaces.drive.choose', '1']]

test('kept: signing out takes away everything here, asks nothing of anybody, and then asks which account', async () => {
  const d = new Device(), s = d.open(); await s.signIn(); d.asked = []
  await s.signOut(); assert.equal(d.box, null); assert.deepEqual([...d.m], onlyThat); assert.equal(s.signedIn(), false); assert.deepEqual(d.asked, [], 'the other devices of this person stay in')
  await d.pass(5 * HOUR); assert.equal(await s.resume(), false)
  d.account = 'bea'; await s.signIn(); assert.equal(d.windows.at(-1), 'code, which account'); assert.match(s.token(), /bea/)
  // once somebody has said who they are, they are not asked again
  assert.deepEqual([...d.m.keys()], ['spaces.drive.session']); s.expire(s.token()); await s.signIn(); assert.equal(d.windows.at(-1), 'code')
})

test('kept: the page opened again after signing out still asks which account, with the server and without', async () => {
  const d = new Device(); await d.open().signIn(); await d.open().signOut()
  await d.open().signIn(); assert.equal(d.windows.at(-1), 'code, which account')
  await d.open().signOut(); d.up = false; await d.open().signIn(); assert.equal(d.windows.at(-1), 'token, which account')
})

test('kept: signing out needs no network', async () => {
  const d = new Device(), s = d.open(); await s.signIn(); d.up = false
  await s.signOut(); assert.equal(d.box, null); assert.deepEqual([...d.m], onlyThat)
})

test('kept: signing out in the middle of a renewal wins', async () => {
  const d = new Device(), s = d.open(); await s.signIn(); d.now += HOUR
  const back = s.resume(), out = s.signOut(); await Promise.all([back, out])
  assert.equal(s.signedIn(), false); assert.equal(d.box, null); assert.deepEqual([...d.m], onlyThat)
})

test('kept: two tabs ask once', async () => {
  const d = new Device(), a = d.open(); await a.signIn(); d.timers.clear(); const b = d.open(); d.now += HOUR; d.asked = []
  assert.deepEqual(await Promise.all([a.resume(), b.resume()]), [true, true]); assert.deepEqual(d.asked, ['/sign-in/renew']); assert.equal(a.token(), b.token())
})
