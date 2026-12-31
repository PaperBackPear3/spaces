import assert from 'node:assert/strict'
import { after, before, beforeEach, test } from 'node:test'
import { open, seal } from '../src/seal.ts'
import { device, from, hash, HEADERS, move, PAGE, post, REVOKE, type Device } from './device.ts'
import { FakeGoogle } from './google.ts'
import { KEY_A, KEY_B, local } from './local.ts'

let google: FakeGoogle, place: Awaited<ReturnType<typeof local>>, me: Device
// each test is another device in another home: the limits count both
before(async () => { google = new FakeGoogle(); place = await local({ google, vars: { PAGES: `${PAGE}/, https://elsewhere.example/spaces/` } }) })
after(() => place.stop())
beforeEach(async () => { move(); me = await device(); google.next.length = 0; google.withoutLong = false; google.log.length = 0; google.nonce = 'nonce-0' })

const enter = async (who = 'anna', d = me, back = PAGE) => { const code = google.code(who, back); return post(place.url, '/sign-in/start', { code, proof: await d.sign({ jti: hash(code) }) }) }
const renew = async (kept: unknown, d = me, body: object = { nonce: google.nonce }) => post(place.url, '/sign-in/renew', { kept, proof: await d.sign(body) })

test('connected: a code becomes a short permission and a sealed box, and the box gives others without asking anybody', async () => {
  const a = await enter()
  assert.equal(a.status, 200); assert.match(String(a.body['token']), /^ya29\.short-anna/); assert.equal(a.body['seconds'], 3600); assert.equal(a.body['nonce'], 'nonce-0')
  assert.equal(a.headers.get('Access-Control-Allow-Origin'), PAGE); assert.equal(a.headers.get('Cache-Control'), 'no-store')
  const b = await renew(a.body['kept'])
  assert.equal(b.status, 200); assert.match(String(b.body['token']), /^ya29\.short-anna/); assert.notEqual(b.body['token'], a.body['token'])
  assert.equal(b.body['kept'], undefined, 'the one it has is still good')
})

test('connected: the page never sees the long permission', async () => {
  const a = await enter(), long = [...google.permissions.keys()].at(-1)!
  assert.ok(!a.text.includes(long)); assert.ok(!a.text.includes('long'))
  for (const p of String(a.body['kept']).split('.')) assert.ok(!Buffer.from(p, 'base64url').toString('latin1').includes('long'))
})

test('connected: the full page of the storage comes back to the whole address', async () => {
  const code = google.code('anna', `${PAGE}/`), proof = await me.sign({ jti: hash(code) })
  assert.equal((await post(place.url, '/sign-in/start', { code, proof, page: true })).status, 200)
})

test('connected: without a long permission there is still the hour', async () => {
  google.withoutLong = true; const a = await enter()
  assert.equal(a.status, 200); assert.ok(a.body['token']); assert.equal(a.body['kept'], undefined)
})

test('a stolen copy opens nothing on another device, neither for us nor for Google', async () => {
  const { kept } = (await enter()).body, thief = await device()
  assert.deepEqual([(await renew(kept, thief)).body, google.log.length], [{ error: 'ended' }, 1], 'Google is not even asked')
  // who has also seen the key of the device, which is in every signature, still cannot sign for it
  assert.deepEqual([(await post(place.url, '/sign-in/renew', { kept, proof: await thief.sign({ nonce: google.nonce }, { jwk: me.jwk }) })).body, google.log.length], [{ error: 'bad' }, 1])
  const own = (await enter('thief', thief)).body['kept']
  assert.equal((await post(place.url, '/sign-in/renew', { kept, proof: await me.sign({ nonce: google.nonce }).then((p) => p.slice(0, -4) + 'AAAA') })).body['error'], 'bad')
  assert.equal((await renew(own, me)).body['error'], 'ended')
  // even with the box open: what is inside is tied to the key of the device at Google too
  const long = [...google.permissions].find(([, p]) => p.user === 'anna' && !p.over)![0]
  const r = await google.fetch(new Request('https://oauth2.googleapis.com/token', { method: 'POST', headers: { DPoP: await thief.sign({ nonce: google.nonce }) }, body: new URLSearchParams({ client_id: google.client.id, client_secret: google.client.secret, grant_type: 'refresh_token', refresh_token: long }) }))
  assert.equal(r.status, 400)
})

test('a stolen copy: the box cannot be changed, nor taken for something else', async () => {
  const kept = String((await enter()).body['kept']), [k, iv, c] = kept.split('.') as [string, string, string]
  const flip = (s: string) => (s[0] === 'A' ? 'B' : 'A') + s.slice(1)
  for (const bad of [`${k}.${flip(iv)}.${c}`, `${k}.${iv}.${flip(c)}`, `B.${iv}.${c}`, `${k}.${iv}`, '', 'x', `${k}.${iv}.${c}.`]) assert.equal((await renew(bad)).body['error'], 'ended', bad)
  // the same key closes tickets too, but one is never good for the other, not even with the same words around it
  const env = { SEAL_WITH: 'A', SEAL_KEY_A: KEY_A }, ticket = await seal(env, 'hands', 'x', 'same')
  assert.equal(await open(env, 'hands', ticket, 'same'), 'x'); assert.equal(await open(env, 'sign-in', ticket, 'same'), null); assert.equal(await open(env, 'hands', ticket, 'other'), null)
  for (const bad of [null, 7, {}, [kept]]) assert.equal((await renew(bad)).body['error'], 'bad')
})

test('signature: one for something else, for another code or badly made is refused', async () => {
  const { kept } = (await enter()).body, n = { nonce: google.nonce }
  const tries: [object, object?][] = [[{ ...n, htu: REVOKE }], [{ ...n, htm: 'GET' }], [{ ...n, jti: 'short' }], [{ ...n, jti: 7 }], [{ ...n, iat: 'now' }], [n, { alg: 'none' }], [n, { alg: 'HS256' }], [n, { typ: 'JWT' }], [n, { jwk: { kty: 'oct', k: 'AAAA' } }], [n, { jwk: null }]]
  for (const [b, h] of tries) assert.equal((await post(place.url, '/sign-in/renew', { kept, proof: await me.sign(b, h) })).body['error'], 'bad', JSON.stringify([b, h]))
  for (const proof of [undefined, '', 'a.b', 'a.b.c', 'x'.repeat(3000)]) assert.equal((await post(place.url, '/sign-in/renew', { kept, proof })).body['error'], 'bad')
  const code = google.code('anna', PAGE)
  assert.equal((await post(place.url, '/sign-in/start', { code, proof: await me.sign({ jti: hash('another code') }) })).body['error'], 'bad')
  assert.equal(google.log.length, 1, 'none of them got to Google')
})

test('signature: with a wrong clock one is told the right time, with an old nonce the new one', async () => {
  const { kept } = (await enter()).body, late = await renew(kept, me, { nonce: google.nonce, iat: Math.floor(Date.now() / 1000) - 3600 })
  assert.equal(late.body['error'], 'clock'); assert.ok(Math.abs(Number(late.body['now']) - Date.now() / 1000) < 5)
  google.nonce = 'nonce-1'
  const old = await renew(kept, me, { nonce: 'nonce-0' }); assert.deepEqual([old.status, old.body], [409, { error: 'nonce', nonce: 'nonce-1' }])
  assert.equal((await renew(kept, me, { nonce: 'nonce-1' })).status, 200)
})

test('ended: when Google says it is over, one word says it', async () => {
  const { kept } = (await enter('gone')).body; google.finish('gone')
  const r = await renew(kept); assert.deepEqual([r.status, r.body], [401, { error: 'ended' }])
})

test('ended: disconnecting takes it away at Google, and doing it twice is not an error', async () => {
  const { kept } = (await enter('bea')).body, end = async (htu: string) => post(place.url, '/sign-in/end', { kept, proof: await me.sign({ htu }) })
  assert.equal((await end('https://oauth2.googleapis.com/token')).body['error'], 'bad', 'the signature of a renewal does not disconnect'); assert.equal(google.live('bea'), 1)
  assert.equal((await end(REVOKE)).status, 204); assert.equal(google.live('bea'), 0)
  assert.equal((await end(REVOKE)).status, 204); assert.equal((await renew(kept)).body['error'], 'ended')
})

test('trouble: what Google says is never told, only what to do', async () => {
  const { kept } = (await enter()).body, leaks = 'leaked anna@example.com 1//secret'
  const plans: [() => Response | Promise<Response>, string][] = [
    [() => new Response(leaks, { status: 500 }), 'busy'], [() => Response.json({ error: 'rate_limit', error_description: leaks }, { status: 429 }), 'busy'], [() => Response.json({ error: leaks }, { status: 400 }), 'bad'],
    [() => Response.json({ error: 'invalid_client', error_description: leaks }, { status: 401 }), 'off'], [() => new Response(leaks), 'busy'], [() => Promise.reject(new Error(leaks)), 'busy'],
    [() => new Response(null, { status: 302, headers: { Location: 'https://elsewhere.example/' } }), 'bad'],
    [() => Response.json({ access_token: 'ya29.x', expires_in: 3600, scope: 'openid' }), 'scope'],
  ]
  for (const [answer, why] of plans) { me = await device(); const k = (await enter()).body['kept']; google.next.push(answer); const r = await renew(k); assert.deepEqual([r.body, /leaked|secret|anna/.test(r.text)], [{ error: why }, false]) }
  assert.ok(kept)
})

test('refused: another site, a form, a big or a strange request', async () => {
  const { kept } = (await enter()).body, proof = await me.sign({ nonce: google.nonce }), b = { kept, proof }, before = google.log.length
  const { Origin: _o, ...noOrigin } = HEADERS, { 'X-Requested-With': _x, ...noMark } = HEADERS
  for (const h of [noOrigin, noMark, { ...HEADERS, 'Content-Type': 'text/plain' }, ...['https://evil.example', 'null', 'http://localhost:5174', 'https://localhost:5173', `${PAGE}.evil.example`, 'https://elsewhere.example.evil'].map((Origin) => ({ ...HEADERS, Origin }))]) {
    const r = await post(place.url, '/sign-in/renew', b, h); assert.deepEqual([r.status, r.body], [403, { error: 'page' }], JSON.stringify(h))
    if (h !== noMark && !(('Content-Type' in h) && h['Content-Type'] === 'text/plain')) assert.equal(r.headers.get('Access-Control-Allow-Origin'), null)
  }
  for (const bad of ['', '{', '[]', 'null', '7', JSON.stringify({ ...b, more: 'x'.repeat(9000) })]) assert.equal((await post(place.url, '/sign-in/renew', bad)).body['error'], 'bad')
  assert.equal((await post(place.url, '/sign-in/other', b)).body['error'], 'bad')
  assert.equal((await fetch(`${place.url}/sign-in/renew`, { headers: { Origin: PAGE } })).status, 403)
  const ask = (Origin: string) => fetch(`${place.url}/sign-in/renew`, { method: 'OPTIONS', headers: { Origin, 'Access-Control-Request-Method': 'POST' } })
  assert.equal((await ask(PAGE)).status, 204); assert.equal((await ask('https://evil.example')).status, 403)
  assert.equal(google.log.length, before, 'none of them got to Google')
})

test('refused: a device that asks too often', async () => {
  const { kept } = (await enter()).body, first = (await renew(kept)).status
  let n = 1, s = first; while (s !== 429 && n < 30) { s = (await renew(kept)).status; n++ } // the minute may turn in between
  assert.equal(first, 200); assert.equal(s, 429)
})

test('refused: a home that asks too often, however many addresses it has', async () => {
  const flood = async (ip: (i: number) => string) => { const all = []; for (let i = 0; i < 130 && all.at(-1) !== 429; i++) { from.ip = ip(i); all.push((await post(place.url, '/sign-in/renew', {})).status) } return all }
  const one = await flood(() => '203.0.113.9'); assert.equal(one[0], 400); assert.equal(one.at(-1), 429)
  const block = await flood((i) => `2001:db8:0:7::${i.toString(16)}`); assert.equal(block[0], 400); assert.equal(block.at(-1), 429)
  assert.ok(!(await flood((i) => `2001:db8:0:${(i + 100).toString(16)}::1`)).includes(429), 'they are different homes')
})

test('changing the key: what was sealed before still opens and is sealed again, then the old key can go', async () => {
  const { kept } = (await enter()).body; assert.match(String(kept), /^A\./)
  await place.change({ SEAL_KEY_B: KEY_B, SEAL_WITH: 'B' })
  const r = await renew(kept), next = r.body['kept']; assert.equal(r.status, 200); assert.match(String(next), /^B\./)
  await place.change({ SEAL_KEY_A: '', SEAL_KEY_B: KEY_B, SEAL_WITH: 'B' })
  assert.equal((await renew(next)).status, 200); assert.equal((await renew(kept)).body['error'], 'ended')
  // a leaked key is thrown away: another one in the same place
  await place.change({ SEAL_KEY_B: KEY_A, SEAL_WITH: 'B' }); assert.equal((await renew(next)).body['error'], 'ended')
  await place.change({})
})

test('switched off: it says so, and nothing else answers', async () => {
  const state = async () => (await fetch(place.url)).json(), { kept } = (await enter()).body
  assert.deepEqual(await state(), { signIn: true, hands: true, agents: true })
  for (const v of [{ SIGN_IN: 'off' }, { GOOGLE_CLIENT_SECRET: '' }, { GOOGLE_CLIENT_ID: '' }] as Record<string, string>[]) { await place.change(v); assert.deepEqual(await state(), { signIn: false, hands: true, agents: 'SIGN_IN' in v }, 'the agents need Google too, and not the way of the app'); assert.equal((await renew(kept)).body['error'], 'off') }
  for (const v of [{ SEAL_KEY_A: '' }, { SEAL_KEY_A: 'short' }, { SEAL_KEY_A: '%%%' }, { SEAL_WITH: 'C' }] as Record<string, string>[]) { await place.change(v); assert.deepEqual(await state(), { signIn: false, hands: false, agents: false }) }
  await place.change({ HANDS: 'off' }); assert.deepEqual(await state(), { signIn: true, hands: false, agents: true })
  await place.change({}); assert.equal((await renew(kept)).status, 200)
})

test('never told: no permission in addresses, nor in what the server writes', async () => {
  const { kept } = (await enter()).body; await renew(kept); await renew(kept, await device()); await post(place.url, '/sign-in/end', { kept, proof: await me.sign({ htu: REVOKE }) })
  assert.ok(place.asked.length > 5)
  for (const a of place.asked) assert.doesNotMatch(a, /ya29|1\/\/|4\/code|secret|@/)
  assert.equal(place.out(), '', 'it writes nothing at all')
  const loud = await local({ google, before: "console.log('heard');" })
  try { await fetch(loud.url); assert.match(loud.out(), /heard/, 'and if it did, it would be seen here') } finally { await loud.stop() }
})
