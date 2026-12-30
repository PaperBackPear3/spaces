import assert from 'node:assert/strict'
import test from 'node:test'
import { session } from '../../src/storage/drive/session.ts'
import type { Browser } from '../../src/storage/drive/browser.ts'

const browser = (arrives: Promise<void>, asked: () => void) => ({
  now: () => 0,
  tokenClient: async () => { await arrives; return async () => { asked(); return { value: 'fake', seconds: 3600 } } },
}) as unknown as Browser

test('sign-in: one tap is enough even before the script of Google has arrived', async () => {
  let arrived = () => {}, asked = 0
  const s = session(browser(new Promise((ok) => { arrived = ok }), () => { asked++ }), 'id')
  void s.prepare()
  const tap = s.signIn()
  arrived(); await tap
  assert.equal(asked, 1); assert.equal(s.signedIn(), true)
})

test('sign-in: once ready, the window is asked for within the tap itself', async () => {
  let asked = 0
  const s = session(browser(Promise.resolve(), () => { asked++ }), 'id')
  await s.prepare()
  const tap = s.signIn()
  assert.equal(asked, 1, 'Safari opens it only if nothing waits before')
  await tap
})

/** A device: what is kept on it, and what time it is. */
const device = () => {
  const m = new Map<string, string>(), d = { now: 1_000_000, asked: 0, m }
  const kept = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }
  return { ...d, open(this: typeof d) { return session({ now: () => this.now, kept, tokenClient: async () => async () => ({ value: `fake${++this.asked}`, seconds: 3600 }) } as unknown as Browser, 'id') } }
}

test('sign-in: opening the app again within the hour does not ask again', async () => {
  const d = device(); await d.open().signIn(); d.now += 50 * 60_000
  const again = d.open(); assert.equal(again.signedIn(), true); assert.equal(again.token(), 'fake1'); await again.signIn(); assert.equal(d.asked, 1)
})

test('sign-in: when it is over nothing of it stays on the device', async () => {
  const d = device(); await d.open().signIn(); d.now += 3600_000
  assert.equal(d.open().signedIn(), false); assert.equal(d.m.size, 0)
  const s = d.open(); await s.signIn(); s.expire('fake1'); assert.equal(s.signedIn(), true, 'only the one that was refused'); s.expire('fake2'); assert.equal(d.m.size, 0); assert.equal(d.open().signedIn(), false)
})

test('sign-in: what is kept may be broken, or not be allowed', async () => {
  for (const v of ['{', 'null', '[1,2]', '["x","y"]']) { const d = device(); d.m.set('spaces.drive.session', v); assert.equal(d.open().signedIn(), false) }
  const no = () => { throw new Error('forbidden') }, s = session({ now: () => 0, kept: { getItem: no, setItem: no, removeItem: no }, tokenClient: async () => async () => ({ value: 'fake', seconds: 3600 }) } as unknown as Browser, 'id')
  await s.signIn(); assert.equal(s.signedIn(), true)
})

test('sign-in: signing out without a server forgets the token here, and Google asks which account', async () => {
  const m = new Map<string, string>(), windows: boolean[] = [], kept = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }
  const open = () => session({ now: () => 0, kept, tokenClient: async (_c: string, _s: string, choose: () => boolean) => async () => { windows.push(choose()); return { value: 'fake', seconds: 3600 } } } as unknown as Browser, 'id')
  const s = open(); await s.signIn(); await s.signOut(); assert.equal(s.signedIn(), false); assert.throws(() => s.token()); assert.equal([...m.values()].join().includes('fake'), false)
  await open().signIn(); assert.deepEqual(windows, [false, true]); await open().signOut(); assert.equal(open().signedIn(), false)
})
