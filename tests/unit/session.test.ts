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
