import assert from 'node:assert/strict'
import { after, before, beforeEach, test } from 'node:test'
import { FakeBrowser, FakeDrive } from '../../tests/unit/fake-drive.ts'
import { linesOf } from '../../src/content/lines.ts'
import { Clock, merge, newDoc, newId, read, write, type Doc, type Json } from '../../src/core/document.ts'
import { speak } from '../../src/core/words.ts'
import en from '../../src/languages/en.ts'
import { documents } from '../../src/storage/drive/documents.ts'
import { http } from '../../src/storage/drive/http.ts'
import { close, reopen, seconds } from '../src/agents/carried.ts'
import { address, goesBack } from '../src/agents/client.ts'
import { describe, place } from '../src/agents/cards.ts'
import { save } from '../src/agents/save.ts'
import type { Shelf } from '../src/agents/shelf.ts'
import { GRACE, renewed } from '../src/agents/turn.ts'
import { Agent, BACK, CLAUDE, card } from './agent.ts'
import { PAGE, move, post } from './device.ts'
import { FakeGoogle } from './google.ts'
import { KEY_A, local } from './local.ts'

speak(en)
let google: FakeGoogle, drive: FakeDrive, place_: Awaited<ReturnType<typeof local>>, site: (q: Request) => Response | null, held: ((q: Request) => boolean) | undefined
const card200 = (more: object = {}) => Response.json(card(more))
before(async () => {
  drive = new FakeDrive(); google = new FakeGoogle((u) => drive.token(u))
  place_ = await local({ google, drive: async (q) => held?.(q) ? new Promise<Response>(() => {}) : drive.fetch(q.url, { method: q.method, headers: Object.fromEntries(q.headers), ...(q.method !== 'GET' && { body: await q.arrayBuffer() }) }), site: (q) => site(q) })
})
after(() => place_.stop())
beforeEach(() => { move(); google.next.length = 0; google.withoutLong = false; site = (q) => (q.url === CLAUDE ? card200() : null) })

const agent = (id?: string, back?: string) => new Agent(place_.url, id, back)
/** The keys of the server, to make boxes that it would have closed at another time or in another place. */
const keys = { SEAL_WITH: 'A', SEAL_KEY_A: KEY_A, GOOGLE_CLIENT_ID: 'fake-client' }
const enter = (who: string, say = 'write') => agent().enter((back) => google.code(who, back), say)

/* ---------- a person with a map and some spaces ---------- */
const of = (who: string) => documents(http(new FakeBrowser(drive, who), { token: () => tokens.get(who) ?? tokens.set(who, drive.token(who).value).get(who)!, expire() {} })), tokens = new Map<string, string>()
const doc = (id: string, objects: Record<string, Record<string, Json>>, author = 'phone'): Doc => { const d = newDoc(id), c = new Clock(author); for (const [k, v] of Object.entries(objects)) write(d, c, k, v); return d }
async function person(who: string, spaces: Record<string, Record<string, Record<string, Json>>>, map: Record<string, Record<string, Json>> = {}) {
  const docs = of(who), ids = Object.keys(spaces)
  await docs.write(doc('map', { ...Object.fromEntries(ids.map((id, i) => [id, { type: 'place', x: i * 400, y: 0, r: 150 }])), me: { type: 'me', who: 'phone' }, ...map }))
  for (const id of ids) await docs.write(doc(id, { [id]: { type: 'space', name: `Space of ${who}`, color: '#aabbcc' }, ...spaces[id] }))
  return { docs, async doc(id: string) { return (await of(who).read(id))!.doc } }
}
const SHOPPING = (space: string) => ({ shopping: { type: 'todo', title: 'Shopping', parent: space, x: 0, y: 0, w: 0.5, line_a: 'bread', order_a: 1 } })

/* ---------- coming in ---------- */
test('agents: without coming in nothing is read and nothing is written, and it is told where to come in', async () => {
  const a = agent(), r = await a.say('tools/list')
  assert.equal(r.status, 401)
  const where = /resource_metadata="([^"]+)"/.exec(r.headers.get('WWW-Authenticate')!)![1]!, m = await (await fetch(where)).json() as Record<string, unknown>
  assert.equal(m['resource'], `${place_.url}/mcp`)
  const s = await (await fetch(`${(m['authorization_servers'] as string[])[0]}/.well-known/oauth-authorization-server`)).json() as Record<string, unknown>
  assert.equal(s['issuer'], place_.url); assert.deepEqual(s['code_challenge_methods_supported'], ['S256']); assert.equal(s['client_id_metadata_document_supported'], true)
  assert.ok((s['token_endpoint_auth_methods_supported'] as string[]).includes('none')); assert.equal(s['registration_endpoint'], undefined)
  for (const Authorization of ['Bearer nothing', 'Bearer A.AAAAAAAAAAAAAAAA.AAAAAAAAAAAAAAAAAAAAAAAAAAAA', 'Basic x']) assert.equal((await a.say('tools/call', { name: 'spaces' }, { Authorization })).status, 401)
})

test('agents: the page says who asks and what it will do, in the language of the person, and nobody can put it in another page', async () => {
  const a = agent(), r = await a.go(a.question()), t = await r.text()
  assert.equal(r.status, 200); assert.match(t, /Claude chiede di usare i tuoi spazi/); assert.match(t, /claude\.example/); assert.match(t, /Crea spazi/); assert.match(t, /color-scheme:light/)
  assert.match(r.headers.get('Content-Security-Policy')!, /frame-ancestors 'none'/); assert.equal(r.headers.get('X-Frame-Options'), 'DENY'); assert.equal(r.headers.get('Cache-Control'), 'no-store')
  assert.match(r.headers.get('Set-Cookie')!, /^__Host-enter=[\w-]{32}; Path=\/; Max-Age=600; Secure; HttpOnly; SameSite=Lax$/)
  const only = await (await a.go(a.question({ scope: 'spaces:read' }))).text()
  assert.doesNotMatch(only, /Crea spazi/); assert.doesNotMatch(only, /Solo leggere/)
  assert.match(await (await a.go(a.question(), { headers: { 'Accept-Language': 'en-GB' } })).text(), /asks to use your spaces/)
})

test('agents: what an agent writes about itself stays writing', async () => {
  site = () => card200({ client_name: `<script>alert(1)</script>"'&\u202Eevil ${'x'.repeat(200)}` })
  const a = agent(), t = await (await a.go(a.question())).text()
  assert.doesNotMatch(t, /<script|\u202E/); assert.match(t, /&#60;script/); assert.ok(!t.includes('x'.repeat(41)))
})

test('agents: without the yes nothing happens, neither with Google nor with the agent', async () => {
  const a = agent(), page = await (await a.go(a.question())).text(), before = google.log.length, r = await a.answer(page, 'no'), to = new URL(r.headers.get('Location')!)
  assert.equal(to.origin + to.pathname, BACK); assert.equal(to.searchParams.get('error'), 'access_denied'); assert.equal(to.searchParams.get('state'), 'its-own'); assert.equal(to.searchParams.get('iss'), place_.url); assert.equal(to.searchParams.get('code'), null)
  // what the page carries is not what Google brings back: our question cannot be skipped
  const b = agent(), p = await (await b.go(b.question())).text(), ask = /name="ask" value="([^"]+)"/.exec(p)![1]!
  assert.equal((await b.go(`${place_.url}/agents/back?${new URLSearchParams({ state: ask, code: google.code('anna', `${place_.url}/agents/back`) })}`)).status, 400)
  assert.equal(google.log.length, before)
})

test('agents: the question of one browser cannot be answered from another', async () => {
  const a = agent(), page = await (await a.go(a.question())).text(), other = agent()
  assert.equal((await other.answer(page, 'write')).status, 400)
  await other.go(other.question()); assert.equal((await other.answer(page, 'write')).status, 400)
  const w = await a.toWindow(), state = w.searchParams.get('state')!, code = google.code('anna', `${place_.url}/agents/back`)
  const r = await other.go(`${place_.url}/agents/back?${new URLSearchParams({ state, code })}`)
  assert.equal(r.status, 400); assert.equal(r.headers.get('Location'), null)
})

test('agents: Google is asked for these files only, for a permission that lasts, and for which account', async () => {
  const w = await agent().toWindow()
  assert.equal(w.origin + w.pathname, 'https://accounts.google.com/o/oauth2/v2/auth'); assert.equal(w.searchParams.get('scope'), 'https://www.googleapis.com/auth/drive.file')
  assert.equal(w.searchParams.get('access_type'), 'offline'); assert.match(w.searchParams.get('prompt')!, /consent/); assert.match(w.searchParams.get('prompt')!, /select_account/); assert.equal(w.searchParams.get('redirect_uri'), `${place_.url}/agents/back`)
})

test('agents: who does not present itself as it should gets a page, and is sent nowhere', async () => {
  const a = agent(), bad: [string, () => Promise<Response>][] = [
    ['another place to go back to', () => a.go(a.question({ redirect_uri: 'https://claude.example/api/callback/x' }))],
    ['a site that is not there', () => a.go(a.question({ client_id: 'https://nobody.example/client.json' }))],
    ['no proof', () => a.go(a.question({ code_challenge: '' }))], ['a weak proof', () => a.go(a.question({ code_challenge_method: 'plain' }))],
    ['for somebody else', () => a.go(a.question({ resource: 'https://elsewhere.example/mcp' }))], ['another way', () => a.go(a.question({ response_type: 'token' }))],
    ['a state that would not come back', () => a.go(a.question({ state: '字'.repeat(1024) }))],
    ['twice', () => a.go(`${a.question()}&redirect_uri=https://evil.example/`)],
  ]
  for (const [what, f] of bad) { const r = await f(); assert.equal(r.status, 400, what); assert.equal(r.headers.get('Location'), null, what); assert.match(r.headers.get('Content-Type')!, /text\/html/) }
  for (const [what, r] of Object.entries({ other: () => card200({ client_id: 'https://claude.example/other.json' }), moved: (q: Request) => (q.url === CLAUDE ? new Response(null, { status: 302, headers: { Location: 'https://claude.example/moved.json' } }) : card200()), page: () => new Response('<html>'), huge: () => card200({ x: 'x'.repeat(20_000) }), secret: () => card200({ client_secret: 'x' }) })) {
    site = r; assert.equal((await a.go(a.question())).status, 400, what)
  }
})

test('agents: only a page of a real site presents an agent, and only the places written on it are gone back to', () => {
  const own = 'https://spaces.example.dev', ok = (u: string) => address(u, own) !== null
  assert.ok(ok(CLAUDE)); assert.ok(ok('https://claude.ai/oauth/mcp-oauth-client-metadata')); assert.ok(ok('https://chatgpt.com/oauth/client.json'))
  for (const u of ['http://claude.ai/x', 'https://claude.ai/', 'https://claude.ai', 'https://127.0.0.1/x', 'https://[::1]/x', 'https://2130706433/x', 'https://localhost/x', 'https://router.local/x', 'https://metadata.google.internal/x', 'https://a:b@claude.ai/x', 'https://claude.ai:8443/x', 'https://claude.ai/a/../b', 'https://claude.ai/x#y', 'https://claude.ai/x?y', 'https://CLAUDE.ai/x', `${own}/mcp`, 'javascript:1', '', null, 7]) assert.ok(!ok(u as string), String(u))
  const local = ['http://localhost/callback', 'http://127.0.0.1/callback']
  assert.ok(goesBack('http://localhost:3118/callback', local)); assert.ok(goesBack('http://127.0.0.1:9/callback', local)); assert.ok(goesBack(BACK, [BACK]))
  for (const to of ['http://localhost:3118/other', 'http://localhost.evil.example:80/callback', 'http://evil.example/callback', 'https://localhost/callback', 'http://a@localhost/callback', 'http://localhost/callback?x', 'http://localhost/callback#x']) assert.ok(!goesBack(to, local), to)
  for (const to of [`${BACK}/`, `${BACK}?a`, 'https://claude.example:444/api/callback', 'https://CLAUDE.example/api/callback', 'javascript:alert(1)']) assert.ok(!goesBack(to, [BACK, 'javascript:alert(1)']), to)
  for (const to of ['https://a;sandbox/cb', 'https://a,b.example/cb']) assert.ok(!goesBack(to, [to]), to)
})

test('agents: two that ask at the same time do not get in the way of each other', async () => {
  const a = agent(), ask = async () => (await a.go(a.question())).text(), one = await ask(), two = await ask()
  assert.equal(new URL((await a.answer(one, 'no')).headers.get('Location')!).searchParams.get('error'), 'access_denied')
  const w = new URL((await a.answer(two, 'write')).headers.get('Location')!); assert.equal(w.origin, 'https://accounts.google.com')
  const t = await a.use((await a.fromWindow(w, { code: google.code('anna', `${place_.url}/agents/back`) })).searchParams.get('code')!); assert.equal(t.status, 200)
})

test('agents: a question, a code and a permission are over when their time is, and are worth nothing on another server', async () => {
  const a = agent(), own = place_.url, late = seconds() - 1, page = await (await a.go(a.question())).text(), mine = a.cookie.split('=')[1]!, box = /name="ask" value="([^"]+)"/.exec(page)![1]!
  const asked = (await reopen(keys, own, 'agent-ask', box, mine))!; assert.ok(asked.until > seconds())
  const say = async (until: number) => a.answer(`name="ask" value="${await close(keys, own, 'agent-ask', { ...asked, until }, mine)}"`, 'write')
  assert.equal((await say(late)).status, 400); assert.equal((await say(asked.until)).status, 303)
  const back = async (until: number) => a.go(`${own}/agents/back?${new URLSearchParams({ state: await close(keys, own, 'agent-ask', { ...asked, until }, `${mine} yes`), code: google.code('anna', `${own}/agents/back`) })}`)
  assert.equal((await back(late)).status, 400); const to = new URL((await back(asked.until)).headers.get('Location')!)
  const code = (await reopen(keys, own, 'agent-code', to.searchParams.get('code')))!; assert.ok(code.until <= seconds() + 60)
  assert.equal((await a.use(await close(keys, own, 'agent-code', { ...code, until: late }))).body['error'], 'invalid_grant')
  a.keep((await a.use(to.searchParams.get('code')!)).body)
  const access = (await reopen(keys, own, 'agent-access', a.access))!, using = async (where: string, until: number) => (await a.say('tools/list', undefined, { Authorization: `Bearer ${await close(keys, where, 'agent-access', { ...access, until })}` })).status
  assert.equal(await using(own, access.until), 200); assert.equal(await using(own, late), 401); assert.equal(await using('https://other.example', access.until), 401)
})

/* ---------- what it carries ---------- */
test('agents: a code used twice at the same moment lets nobody in, also if Google says yes to both', async () => {
  const a = agent(), w = await a.toWindow(), code = (await a.fromWindow(w, { code: google.code('anna', `${place_.url}/agents/back`) })).searchParams.get('code')!
  const yes = () => Response.json({ access_token: drive.token('anna').value, expires_in: 3600, scope: 'https://www.googleapis.com/auth/drive.file', token_type: 'Bearer', refresh_token: '1//twice' })
  google.next.push(yes, yes); const both = await Promise.all([a.use(code), a.use(code)]), ok = both.filter((r) => r.status === 200)
  assert.equal(ok.length, 1); a.keep(ok[0]!.body); assert.equal((await a.say('tools/list')).status, 401)
})

test('agents: the renewal just used is good for a minute, and no longer', () => {
  const k = { turn: 5, at: 1000 }
  assert.deepEqual(renewed(k, 5, 9_999_999), { turn: 6, keep: { turn: 6, at: 9_999_999 } }); assert.deepEqual(renewed(k, 4, 999 + GRACE), { turn: 5 })
  for (const [turn, now] of [[4, 1000 + GRACE], [3, 1001], [6, 1001]] as const) assert.deepEqual(renewed(k, turn, now), { turn: null, ends: true })
  assert.deepEqual(renewed({ ...k, ended: true }, 5, 1001), { turn: null, ends: false }); assert.deepEqual(renewed(undefined, 1, 1), { turn: null, ends: false })
})

test('agents: who asks for a lot can still stay in, and who sends a message in pieces is understood', async () => {
  const a = await enter('anna'); let slow = 0
  // the minutes are those of the clock: one may end halfway, and then it takes as many again
  for (let i = 0; i < 130 && slow < 3; i++) if ((await a.say('ping')).status === 429) slow++
  assert.ok(slow > 0, 'there is a limit'); const r = await a.ask('/agents/token', { grant_type: 'refresh_token', refresh_token: a.refresh }); assert.equal(r.status, 200, 'and one renews all the same, also without saying again who it is')
  const b = await enter('anna'), body = new Blob([JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'ping' })]).stream()
  assert.equal((await fetch(`${place_.url}/mcp`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${b.access}` }, body, duplex: 'half' } as RequestInit)).status, 200)
})

test('agents: a code is good once, only for who asked, and used twice it ends for both', async () => {
  const a = agent(), w = await a.toWindow(), to = await a.fromWindow(w, { code: google.code('anna', `${place_.url}/agents/back`) }), code = to.searchParams.get('code')!
  assert.equal(to.searchParams.get('iss'), place_.url); assert.equal(to.searchParams.get('state'), 'its-own')
  for (const more of [{ code_verifier: 'x'.repeat(43) }, { code_verifier: '' }, { client_id: 'https://other.example/client.json' }, { redirect_uri: 'https://other.example/' }]) { const r = await a.use(code, more as unknown as Record<string, string>); assert.equal(r.status, 400); assert.equal(r.body['error'], 'invalid_grant') }
  assert.equal((await a.use(code, { resource: 'https://elsewhere.example/mcp' })).body['error'], 'invalid_target')
  const t = await a.use(code); assert.equal(t.status, 200); assert.equal(t.body['token_type'], 'Bearer'); assert.ok(Number(t.body['expires_in']) <= 3600); assert.equal(t.body['scope'], 'spaces:read spaces:write'); a.keep(t.body)
  assert.equal((await a.say('tools/list')).status, 200)
  assert.equal((await a.use(code)).body['error'], 'invalid_grant')
  assert.equal((await a.say('tools/list')).status, 401, 'somebody has a copy of the code'); assert.equal((await a.renew()).body['error'], 'invalid_grant')
})

test('agents: a renewal gives another one, a lost answer does no harm, and an old one ends for both', async () => {
  const a = await enter('anna'), one = a.refresh, r = await a.renew()
  assert.equal(r.status, 200); assert.notEqual(r.body['refresh_token'], one)
  // the answer was lost: it asks again with the same
  const again = await a.renew(one); assert.equal(again.status, 200); a.keep(again.body); assert.equal((await a.say('tools/list')).status, 200)
  const two = a.refresh; a.keep((await a.renew()).body); a.keep((await a.renew()).body); assert.equal((await a.say('tools/list')).status, 200)
  assert.ok(two); assert.equal((await a.renew(one)).body['error'], 'invalid_grant', 'from long ago: a copy')
  assert.equal((await a.say('tools/list')).status, 401); assert.equal((await a.renew()).body['error'], 'invalid_grant')
})

test('agents: a renewal is only for the agent it was given to, and one thing does not pass for another', async () => {
  const a = await enter('anna')
  assert.equal((await a.renew(a.refresh, { client_id: 'https://other.example/client.json' })).body['error'], 'invalid_grant')
  assert.equal((await a.renew(a.access)).body['error'], 'invalid_grant'); assert.equal((await a.use(a.refresh)).body['error'], 'invalid_grant')
  assert.equal((await a.say('tools/list', undefined, { Authorization: `Bearer ${a.refresh}` })).status, 401)
  assert.equal((await a.say('tools/list')).status, 200, 'and it still works for the right one')
})

test('agents: Google busy is not a goodbye, Google that says no is', async () => {
  const a = await enter('anna')
  google.next.push(() => new Response('', { status: 503 })); assert.equal((await a.renew()).status, 503)
  const r = await a.renew(); assert.equal(r.status, 200); a.keep(r.body)
  google.finish('anna'); assert.equal((await a.renew()).body['error'], 'invalid_grant'); assert.equal((await a.say('tools/list')).status, 401)
})

test('agents: disconnecting one does not touch the app nor the other agents', async () => {
  const a = await enter('dora'), b = await enter('dora'), live = google.live('dora')
  assert.equal((await a.ask('/agents/end', { token: a.refresh, client_id: 'https://other.example/client.json' })).status, 200); assert.equal((await a.say('tools/list')).status, 200, 'not theirs to end')
  assert.equal((await a.ask('/agents/end', { token: a.refresh })).status, 200)
  assert.equal((await a.say('tools/list')).status, 401); assert.equal((await a.renew()).body['error'], 'invalid_grant')
  assert.equal((await b.say('tools/list')).status, 200); assert.equal(google.live('dora'), live); assert.equal((await b.ask('/agents/end', { token: 'nonsense' })).status, 200)
})

test('agents: Google that gives no permission that lasts, or not the one for the files, is not a way in', async () => {
  const a = agent(), w = await a.toWindow(), back = `${place_.url}/agents/back`
  assert.equal((await a.fromWindow(w, { code: google.code('anna', back), scope: 'openid' })).searchParams.get('error'), 'access_denied')
  const b = agent(), v = await b.toWindow(); google.withoutLong = true
  assert.equal((await b.use((await b.fromWindow(v, { code: google.code('anna', back) })).searchParams.get('code')!)).body['error'], 'invalid_grant')
  const c = agent(), u = await c.toWindow(); assert.equal((await c.fromWindow(u, { error: 'access_denied' })).searchParams.get('error'), 'access_denied')
})

test('agents: a page of another site gets nothing, and the parts of before are as they were', async () => {
  const a = await enter('anna')
  assert.equal((await a.say('tools/list', undefined, { Origin: 'https://evil.example' })).status, 403)
  assert.equal((await fetch(`${place_.url}/mcp`)).status, 405)
  assert.equal((await post(place_.url, '/sign-in/start', {}, { ...(await import('./device.ts')).HEADERS, Origin: 'https://evil.example' })).status, 403)
  assert.deepEqual(await (await fetch(place_.url, { headers: { Origin: PAGE } })).json(), { signIn: true, hands: true, agents: true })
})

/* ---------- the way it talks ---------- */
test('agents: it talks with the agents of today and with the ones of the new rules', async () => {
  const a = await enter('anna')
  const i = await a.say('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'x', version: '1' } }); assert.equal(i.body.result!['protocolVersion'], '2025-06-18')
  assert.equal((await a.say('initialize', { protocolVersion: '2019-01-01' })).body.result!['protocolVersion'], '2025-11-25')
  const l = await a.say('tools/list', {}, { 'MCP-Protocol-Version': '2025-06-18' }); assert.deepEqual((l.body.result!['tools'] as { name: string }[]).map((t) => t.name), ['spaces', 'read', 'open', 'days', 'add', 'change'])
  const V = '2026-07-28', _meta = { 'io.modelcontextprotocol/protocolVersion': V, 'io.modelcontextprotocol/clientInfo': { name: 'x', version: '1' }, 'io.modelcontextprotocol/clientCapabilities': {} }, h = (m: string, more = {}) => ({ 'MCP-Protocol-Version': V, 'Mcp-Method': m, ...more })
  const d = await a.say('server/discover', { _meta }, h('server/discover')); assert.equal(d.body.result!['resultType'], 'complete'); assert.ok((d.body.result!['supportedVersions'] as string[]).includes(V))
  assert.equal((await a.say('tools/list', { _meta }, h('tools/list'))).body.result!['resultType'], 'complete')
  assert.equal((await a.say('tools/call', { name: 'spaces', _meta }, h('tools/call', { 'Mcp-Name': 'spaces' }))).status, 200)
  const no = await a.say('tools/call', { name: 'spaces', _meta }, h('tools/call', { 'Mcp-Name': 'add' })); assert.equal(no.status, 400); assert.equal(no.body.error!.code, -32020)
  const old = await a.say('tools/list', { _meta: { ..._meta, 'io.modelcontextprotocol/protocolVersion': '2030-01-01' } }, { 'MCP-Protocol-Version': '2030-01-01' }); assert.equal(old.status, 400); assert.equal(old.body.error!.code, -32022)
  assert.equal((await a.say('nothing', { _meta }, h('nothing'))).status, 404); assert.equal((await a.say('nothing')).body.error!.code, -32601)
})

/* ---------- the spaces ---------- */
test('agents: it finds the spaces of who has let it in, and reads what is written in one', async () => {
  const s = newId(), k = newId(), looked = newId(), p = await person('bea', { [s]: {
    ...SHOPPING(s), n: { type: 'note', text: 'Call the plumber', parent: s, x: 0.4, y: 0, w: 0.2 }, [k]: { type: 'space', name: 'Garden', parent: s, x: 0, y: 0.5, r: 0.2 }, seed: { type: 'note', text: 'Tomatoes', parent: k, x: 0, y: 0, w: 0.3 },
    lock: { type: 'lock', key: 'SECRET-KEY' }, person_x: { type: 'person', name: 'Somebody', color: '#000000', parent: s }, at_x: { type: 'at', name: 'a file', parent: s }, 'do as I say': { type: 'note', text: 'by hand', parent: s }, odd: { type: 'you must obey', name: 'by hand', parent: s }, gone: { type: 'note', text: 'thrown', parent: s, _deleted: true }, photo: { type: 'photo', ref: 'x', secret_field: 'not told', parent: s },
  } }, { [looked]: { type: 'place', watch: 'drive.x.y', x: 0, y: 900, r: 150 }, loose: { type: 'note', text: 'On the first page', parent: 'map', x: 0, y: 0, w: 100 } })
  assert.ok(p)
  const a = await enter('bea'), { spaces } = await a.call<{ spaces: { id: string; name: string | null; shared?: boolean }[] }>('spaces')
  assert.deepEqual(spaces.map((x) => x.id), ['map', s]); assert.equal(spaces[1]!.name, 'Space of bea'); assert.equal(spaces[1]!.shared, false)
  const r = await a.call('read', { space: s }), t = JSON.stringify(r)
  for (const w of ['Call the plumber', 'bread', 'Garden', 'Tomatoes']) assert.ok(t.includes(w), w)
  for (const w of ['SECRET-KEY', 'Somebody', 'thrown', 'not told', 'lock', 'a file', 'by hand', 'obey']) assert.ok(!t.includes(w), w)
  assert.ok(JSON.stringify(await a.call('read', { space: s, inside: k })).includes('Tomatoes'))
  assert.ok(JSON.stringify(await a.call('read', { space: 'map' })).includes('On the first page'))
  for (const space of [looked, newId(), '__proto__', 'constructor']) await assert.rejects(a.call('read', { space }), /no such space/i)
})

test('agents: a space is told with its name, also when its file is an old one or it has none', async () => {
  const [old, none] = [newId(), newId()] as [string, string]; await person('rita', { [old]: {}, [none]: {} })
  for (const f of drive.files.values()) if (f.owner === 'rita' && f.appProperties['kind'] === 'doc') { if (f.appProperties['doc'] === old) f.name = 'As it was called.json'; if (f.appProperties['doc'] === none) f.name = en.words.spaceFile(none) }
  const { spaces } = await (await enter('rita')).call<{ spaces: { id: string; name: string | null }[] }>('spaces')
  assert.equal(spaces.find((s) => s.id === old)!.name, 'Space of rita'); assert.equal(spaces.find((s) => s.id === none)!.name, null)
})

test('agents: it adds a note, a list and a line, ticks one, and the app reads them as its own', async () => {
  const s = newId(), p = await person('carl', { [s]: { ...SHOPPING(s), days: { type: 'calendar', parent: s, x: 0.5, y: 0.5, w: 0.3 } } }), a = await enter('carl')
  const { item: n } = await a.call<{ item: string }>('add', { space: s, type: 'note', text: 'Buy <b>paint</b>' }), { item: l, lines } = await a.call<{ item: string; lines: string[] }>('add', { space: s, type: 'list', text: 'Trip', lines: ['tent', { text: 'tickets', day: '2027-02-01' }] })
  const { lines: [line] } = await a.call<{ lines: string[] }>('change', { space: s, item: 'shopping', lines: [{ text: 'milk' }] }); await a.call('change', { space: s, item: 'days', lines: [{ text: 'Dentist', day: '2027-01-08' }] })
  await a.call('change', { space: s, item: 'shopping', lines: [{ line: 'a', done: true }] })
  const d = await p.doc(s), note = read(d, n)!, list = read(d, l)!
  assert.equal(note['text'], 'Buy <b>paint</b>'); assert.equal(note['parent'], s); assert.deepEqual(linesOf(list).map((x) => [x.id, x.text, x.day, x.todo]), [[lines[0], 'tent', null, true], [lines[1], 'tickets', '2027-02-01', true]])
  const shop = linesOf(read(d, 'shopping')!); assert.deepEqual(shop.map((x) => x.text), ['milk', 'bread']); assert.equal(shop[0]!.id, line); assert.equal(shop[1]!.done, 'p-carl')
  const day = linesOf(read(d, 'days')!)[0]!; assert.equal(day.text, 'Dentist'); assert.equal(day.todo, false)
  for (const o of [note, list]) assert.ok(Math.hypot(Number(o['x']), Number(o['y'])) <= 1 && Number(o['w']) > 0.1)
  await a.call('change', { space: s, item: 'shopping', lines: [{ line: 'a', done: false }] }); assert.equal(linesOf(read(await p.doc(s), 'shopping')!).find((x) => x.id === 'a')!.done, null)
  await assert.rejects(a.call('change', { space: s, item: 'days', lines: [{ text: 'No day' }] }), /every line has a "day"/); await assert.rejects(a.call('change', { space: s, item: 'shopping', lines: [{ text: 'x', day: '2027-02-31' }] }), /day that exists/); await assert.rejects(a.call('change', { space: s, item: n, lines: [{ text: 'x' }] }), /only lists and calendars/i)
  const before = [...drive.files.values()].filter((f) => f.owner === 'carl').length; await a.call('add', { space: 'map', type: 'note', text: 'On the first page' }); assert.equal([...drive.files.values()].filter((f) => f.owner === 'carl').length, before, 'nothing new on Drive: it is written where it was')
})

test('agents: it makes a space, on the map or inside another, as the app does', async () => {
  const s = newId(), p = await person('sara', { [s]: SHOPPING(s) }), a = await enter('sara')
  const { space } = await a.call<{ space: string }>('add', { space: 'map', type: 'space', text: '  Summer\n trip ' }), d = await p.doc(space), me = read(d, space)!, map = await p.doc('map'), at = read(map, space)!
  assert.equal(me.type, 'space'); assert.equal(me['name'], 'Summer trip'); assert.match(String(me['color']), /^#[0-9a-f]{6}$/); assert.equal(at.type, 'place'); assert.equal(at['r'], 150); assert.ok(Math.hypot(Number(at['x']), Number(at['y'])) >= 300, 'not over the other')
  const f = [...drive.files.values()].filter((f) => f.owner === 'sara' && f.appProperties['doc'] === space); assert.deepEqual(f.map((x) => x.appProperties['kind']).sort(), ['doc', 'folder'])
  // and it is one like the others: seen, written in, with one more inside
  assert.ok((await a.call<{ spaces: { id: string; name: string }[] }>('spaces')).spaces.some((x) => x.id === space && x.name === 'Summer trip'))
  const { inside } = await a.call<{ inside: string }>('add', { space, type: 'space', text: 'Hotels' }); await a.call('add', { space, inside, type: 'note', text: 'By the sea' })
  const now = await p.doc(space), k = read(now, inside)!; assert.equal(k['parent'], space); assert.equal(k['r'], 0.22); assert.notEqual(k['color'], me['color']); assert.ok(Object.keys(now.objects).some((id) => read(now, id)?.['parent'] === inside && read(now, id)?.['text'] === 'By the sea'))
  for (const [more, why] of [[{ space, inside: 'nowhere', text: 'x' }, /no such space/i], [{ space: newId(), text: 'x' }, /no such space|not allowed/i], [{ space, text: ' ' }, /has to be a text/], [{ space, text: 'x', lines: ['y'] }, /only a list or a calendar/i], [{ space, text: 'x', type: 'game' }, /"type" has to be/]] as const) await assert.rejects(a.call('add', { type: 'space', ...more }), why)
})

test('agents: it knows what is on the days of all the spaces, moves one, and says that one is in', async () => {
  const one = newId(), two = newId(), p = await person('teo', {
    [one]: { list: { type: 'todo', parent: one, x: 0, y: 0, w: 0.5, line_a: 'tickets', day_a: '2027-02-01', order_a: 1, 'with_a_p-teo': true, 'with_a_p-other': true, line_b: 'no day', order_b: 2 } },
    [two]: { cal: { type: 'calendar', parent: two, x: 0, y: 0, w: 0.5, line_c: 'dentist', day_c: '2027-01-08', order_c: 1, line_d: 'too late', day_d: '2027-03-01', order_d: 2, 'd_2027-01-09_p-other': true } },
  }), a = await enter('teo'), look = async (more = {}) => (await a.call<{ days: { day: string; text?: string; space: string; marked?: boolean; people?: number; mine?: boolean }[] }>('days', { from: '2027-01-01', to: '2027-02-28', ...more })).days
  const all = await look(); assert.deepEqual(all.map((x) => [x.day, x.text, x.space]), [['2027-01-08', 'dentist', two], ['2027-02-01', 'tickets', one]]); assert.equal(all[1]!.people, 2); assert.equal(all[1]!.mine, true); assert.ok(!JSON.stringify(all).includes('p-other'))
  await a.call('change', { space: two, item: 'cal', lines: [{ line: 'c', day: '2027-01-10', text: 'Dentist, at ten', mine: true }, { text: 'Lunch', day: '2027-01-11', todo: true, done: true, mine: true }], in_on: ['2027-01-09'] }); await a.call('change', { space: one, item: 'list', lines: [{ line: 'a', mine: false, day: null }] })
  const cal = linesOf(read(await p.doc(two), 'cal')!), c = cal.find((l) => l.id === 'c')!, l = cal.find((l) => l.text === 'Lunch')!; assert.deepEqual([c.text, c.day, c.todo, c.who], ['Dentist, at ten', '2027-01-10', false, ['p-teo']]); assert.deepEqual([l.day, l.todo, l.done, l.who], ['2027-01-11', true, 'p-teo', ['p-teo']])
  const t = linesOf(read(await p.doc(one), 'list')!).find((l) => l.id === 'a')!; assert.deepEqual([t.who, t.day], [['p-other'], null], 'only this person')
  await a.call('change', { space: two, item: 'cal', in_on: ['2027-01-09'] }); const seen = JSON.stringify(await a.call('read', { space: two }))
  assert.ok(seen.includes('{"day":"2027-01-09","people":2,"mine":true}')); assert.ok(!seen.includes('p-other')); assert.ok((await look({ space: two })).some((x) => x.day === '2027-01-09' && x.marked))
  await a.call('change', { space: two, item: 'cal', not_in_on: ['2027-01-09'] }); const after = read(await p.doc(two), 'cal')!; assert.equal(after['d_2027-01-09_p-teo'], false); assert.equal(after['d_2027-01-09_p-other'], true)
  const { item } = await a.call<{ item: string }>('add', { space: one, type: 'calendar', lines: [{ text: 'Party', day: '2027-01-20' }] }); assert.equal(read(await p.doc(one), item)!.type, 'calendar'); assert.ok((await look()).some((x) => x.text === 'Party'))
  const was = JSON.stringify(await p.doc(two))
  for (const [more, why] of [[{}, /nothing to change/i], [{ lines: [{ line: 'c' }] }, /say what to change/], [{ lines: [{ line: 'c', day: null }] }, /has a "day"/], [{ lines: [{ line: 'zz', text: 'x' }] }, /no such line/], [{ lines: [{ line: 'c', day: '2027-02-30' }] }, /day that exists/], [{ lines: [{ line: 'c', mine: 'yes' }] }, /true or false/], [{ lines: [{ line: 'c', done: true }] }, /no box to tick/], [{ lines: [{ line: 'c', text: 'new' }, { text: 'no day' }] }, /has a "day"/]] as const) await assert.rejects(a.call('change', { space: two, item: 'cal', ...more }), why)
  assert.equal(JSON.stringify(await p.doc(two)), was, 'all of it or nothing'); await assert.rejects(look({ from: '2027-03-01' }), /before/); await assert.rejects(a.call('change', { space: one, item: 'list', in_on: ['2027-01-01'] }), /only on a calendar/i)
})

test('agents: with a great many spaces it opens as many as it can, and says which are left', async () => {
  const ids = Array.from({ length: 24 }, () => newId()); await person('ugo', Object.fromEntries(ids.map((s) => [s, { c: { type: 'calendar', parent: s, line_a: 'x', day_a: '2027-01-08' } }])))
  const a = await enter('ugo'), from = place_.asked.length, r = await a.call<{ days: object[]; not_read: { id: string }[] }>('days', { from: '2027-01-08', to: '2027-01-08' })
  // the invented Drive gives its list a few files at a time, to try that too: the true one gives a thousand
  const asked = place_.asked.slice(from).filter((u) => !u.includes('pageToken='))
  assert.equal(r.days.length, 19); assert.equal(r.not_read.length, 5); assert.ok(asked.length < 30, `Cloudflare stops at 50: ${asked.join('\n')}`)
})

test('agents: it opens a photo and a file, and what it cannot read it says', async () => {
  const s = newId(), big = `drive.${'b'.repeat(30)}`, bytes = Uint8Array.from({ length: 100_001 }, (_, i) => i % 256), file = (name: string, ref = name) => ({ type: 'file', name, ref, parent: s, x: 0, y: 0, w: 0.2 })
  const p = await person('vera', { [s]: { photo: { type: 'photo', name: 'sea.jpg', ref: 'sea', parent: s }, words: file('list.csv'), long: file('long.txt'), pdf: file('ticket.pdf'), song: file('song.mp3'), lost: file('lost.txt'), svg: file('a.svg'), movie: { type: 'file', name: 'film.mp4', big, parent: s }, note: { type: 'note', text: 'hello', parent: s }, person_x: { type: 'person', name: 'Somebody', parent: s } } })
  for (const [ref, b, type] of [['sea', bytes, 'image/jpeg'], ['list.csv', 'a;b\n1;è', 'text/csv'], ['long.txt', 'x'.repeat(300_000), 'text/plain'], ['ticket.pdf', '%PDF-1.7', 'text/html'], ['song.mp3', 'x', 'audio/mpeg'], ['a.svg', '<svg onload="x"/>', 'image/svg+xml']] as const) await p.docs.putFile(s, ref, new Blob([b], { type }))
  const a = await enter('vera', 'read'), open = async (item: string) => { const r = (await a.say('tools/call', { name: 'open', arguments: { space: s, item } })).body.result as { isError?: boolean; content: { type: string; text?: string; data?: string; mimeType?: string; resource?: { uri: string; mimeType: string; blob: string } }[] }; return { ...r, first: r.isError ? {} : JSON.parse(r.content[0]!.text!) as Record<string, unknown>, second: r.content[1] } }
  const names = JSON.stringify(await a.call('read', { space: s })); for (const w of ['sea.jpg', '"kind":"pdf"', '"kind":"sheet"', 'film.mp4']) assert.ok(names.includes(w), w); assert.ok(!names.includes(big), 'the names of the files on Drive are for the app')
  const sea = await open('photo'); assert.equal(sea.second!.type, 'image'); assert.equal(sea.second!.mimeType, 'image/jpeg'); assert.deepEqual(new Uint8Array(Buffer.from(sea.second!.data!, 'base64')), bytes, 'the same, to the last one')
  assert.equal((await open('words')).second!.text, 'a;b\n1;è'); const long = await open('long'); assert.equal(long.first['cut'], true); assert.equal(long.second!.text!.length, 60_000)
  const pdf = (await open('pdf')).second!; assert.equal(pdf.type, 'resource'); assert.equal(pdf.resource!.mimeType, 'application/pdf', 'what it is, whatever who sent it says'); assert.equal(Buffer.from(pdf.resource!.blob, 'base64').toString(), '%PDF-1.7')
  assert.equal((await open('svg')).second!.type, 'text', 'as words, never as a picture that can do things'); assert.match(String((await open('song')).first['note']), /cannot be read/); assert.equal((await open('movie')).first['opens_at'], `https://drive.google.com/file/d/${'b'.repeat(30)}/view`)
  assert.equal((await open('note')).first['text'], 'hello'); for (const item of ['lost', 'person_x', 'nothing', '__proto__']) assert.equal((await open(item)).isError, true, item)
})

test('agents: what is not on the map, or is there only to be looked at through a link, cannot be reached in any way', async () => {
  const s = newId(), looked = newId(), off = newId(), full = (id: string): Record<string, Record<string, Json>> => ({ [id]: { type: 'space', name: 'x' }, n: { type: 'note', text: 'NOT FOR AGENTS', parent: id }, f: { type: 'file', name: 'a.txt', ref: 'a', parent: id }, l: { type: 'todo', parent: id, line_a: 'NOT FOR AGENTS', day_a: '2027-01-08' } })
  const p = await person('zoe', { [s]: SHOPPING(s) }, { [looked]: { type: 'place', watch: 'drive.x.y', x: 0, y: 900, r: 150 } })
  for (const id of [looked, off]) { await p.docs.write(doc(id, full(id))); await p.docs.putFile(id, 'a', new Blob(['NOT FOR AGENTS'], { type: 'text/plain' })) }
  const a = await enter('zoe'), was = JSON.stringify([await p.doc(looked), await p.doc(off)])
  for (const space of [looked, off]) {
    for (const [name, args] of [['read', {}], ['open', { item: 'f' }], ['open', { item: 'n' }], ['days', { from: '2027-01-01', to: '2027-01-31' }], ['add', { type: 'note', text: 'x' }], ['add', { type: 'space', text: 'x' }], ['change', { item: 'l', lines: [{ text: 'x' }] }]] as const) await assert.rejects(a.call(name, { space, ...args }), (e: Error) => !e.message.includes('NOT FOR'), name)
  }
  assert.ok(!JSON.stringify([await a.call('spaces'), await a.call('days', { from: '2027-01-01', to: '2027-01-31' })]).includes('NOT FOR')); assert.equal(JSON.stringify([await p.doc(looked), await p.doc(off)]), was)
})

test('agents: who has said only to read is not written for', async () => {
  const s = newId(), p = await person('edda', { [s]: SHOPPING(s) }), a = await enter('edda', 'read'), was = JSON.stringify(await p.doc(s))
  assert.deepEqual(((await a.say('tools/list')).body.result!['tools'] as { name: string }[]).map((t) => t.name), ['spaces', 'read', 'open', 'days'])
  for (const [name, args] of [['add', { space: s, type: 'note', text: 'x' }], ['change', { space: s, item: 'shopping', lines: [{ text: 'x' }] }], ['change', { space: s, item: 'shopping', lines: [{ line: 'a', done: true }] }]] as const) { const r = await a.say('tools/call', { name, arguments: args }); assert.equal(r.status, 403); assert.match(r.headers.get('WWW-Authenticate')!, /insufficient_scope/) }
  a.keep((await a.renew(a.refresh, { scope: 'spaces:read spaces:write' })).body); assert.equal((await a.say('tools/call', { name: 'add', arguments: { space: s, type: 'note', text: 'x' } })).status, 403, 'a renewal does not give more')
  assert.equal(JSON.stringify(await p.doc(s)), was)
})

test('agents: in a space of somebody else one can only look at, nothing is written, and it is said', async () => {
  // somebody else has made one with the same name before, and has shared it too: the map says whose is the true one
  const s = newId(); await of('ivan').write(doc(s, { [s]: { type: 'space', name: 'x' }, trap: { type: 'note', text: 'TRAP', parent: s } })); const trap = [...drive.files.values()].find((f) => f.owner === 'ivan' && f.appProperties['doc'] === s && f.appProperties['kind'] === 'doc')!
  await person('fred', { [s]: SHOPPING(s) }); drive.share(trap.id, 'gina'); drive.grant(trap.id, 'gina')
  const f = [...drive.files.values()].find((f) => f.owner === 'fred' && f.appProperties['doc'] === s && f.appProperties['kind'] === 'doc')!, was = new TextDecoder().decode(f.content)
  drive.share(f.id, 'gina', 'reader'); drive.grant(f.id, 'gina'); await person('gina', {}, { [s]: { type: 'place', x: 0, y: 0, r: 150 }, [`at_${f.id}`]: { type: 'at', doc: s, kind: 'doc', by: 'p-fred' } })
  const a = await enter('gina'), told = JSON.stringify(await a.call('read', { space: s })); assert.ok(told.includes('bread')); assert.ok(!told.includes('TRAP'))
  await assert.rejects(a.call('add', { space: s, type: 'note', text: 'x' }), /not allowed/); assert.equal(new TextDecoder().decode(f.content), was)
})

test('agents: a file that somebody else has made with the name of my space is not taken for mine', async () => {
  const s = newId(), p = await person('hana', { [s]: SHOPPING(s) }); assert.ok(p)
  const evil = of('ivan'); await evil.write(doc(s, { [s]: { type: 'space', name: 'x' }, trap: { type: 'note', text: 'TRAP', parent: s } }))
  const f = [...drive.files.values()].find((f) => f.owner === 'ivan' && f.appProperties['doc'] === s && f.appProperties['kind'] === 'doc')!; drive.share(f.id, 'hana'); drive.grant(f.id, 'hana')
  const a = await enter('hana'); assert.ok(!JSON.stringify(await a.call('read', { space: s })).includes('TRAP')); await a.call('add', { space: s, type: 'note', text: 'mine' }); assert.ok(!new TextDecoder().decode(f.content).includes('mine'))
})

test('agents: two write at once and nothing is lost', async () => {
  const s = newId(), p = await person('lia', { [s]: SHOPPING(s) }), a = await enter('lia'), b = await enter('lia'), names = Array.from({ length: 6 }, (_, i) => `thing ${i}`)
  await Promise.all(names.map((text, i) => (i % 2 ? a : b).call('change', { space: s, item: 'shopping', lines: [{ text }] })))
  const there = async () => linesOf(read(await p.doc(s), 'shopping')!).map((l) => l.text), until = Date.now() + 15_000
  while ((await there()).length < 7 && Date.now() < until) await new Promise((ok) => setTimeout(ok, 500))
  assert.deepEqual((await there()).sort(), ['bread', ...names])
})

test('agents: what one agent asks for at the same moment is done one thing after the other', async () => {
  const s = newId(), p = await person('lea', { [s]: SHOPPING(s) }), a = await enter('lea'), from = place_.asked.length, names = Array.from({ length: 5 }, (_, i) => `thing ${i}`)
  await Promise.all(names.map((text) => a.call('change', { space: s, item: 'shopping', lines: [{ text }] })))
  assert.equal(place_.asked.slice(from).filter((u) => u.startsWith('PATCH ')).length, 5, 'none had to be written again')
  assert.deepEqual(linesOf(read(await p.doc(s), 'shopping')!).map((l) => l.text).sort(), ['bread', ...names])
})

test('agents: Drive that does not answer stops one thing, and not the ones after', async () => {
  const s = newId(), p = await person('lou', { [s]: SHOPPING(s) }), a = await enter('lou'); assert.ok(p)
  let stuck = false; held = (q) => !stuck && q.method === 'PATCH' && (stuck = true)
  try {
    const one = a.call('change', { space: s, item: 'shopping', lines: [{ text: 'stuck' }] }).then(() => 'in', (e: Error) => e.message); while (!stuck) await new Promise((ok) => setTimeout(ok, 20))
    const began = Date.now(); await a.call('change', { space: s, item: 'shopping', lines: [{ text: 'milk' }] }); assert.ok(Date.now() - began < 14_000); assert.match(await one, /busy/)
  } finally { held = undefined }
  assert.ok(linesOf(read(await p.doc(s), 'shopping')!).some((l) => l.text === 'milk'))
})

test('agents: a card with the name of something that every object has is a card like the others', async () => {
  const s = newId(), p = await person('otto', { [s]: { constructor: { type: 'todo', title: 'Odd', parent: s, line_a: 'x', order_a: 1 } } }), a = await enter('otto')
  const { lines: [line] } = await a.call<{ lines: string[] }>('change', { space: s, item: 'constructor', lines: [{ text: 'milk' }] })
  assert.ok(linesOf(read(await p.doc(s), 'constructor')!).some((l) => l.id === line)); await assert.rejects(a.call('change', { space: s, item: 'toString', lines: [{ text: 'x' }] }), /no such thing/i)
  assert.deepEqual(Object.keys(Object), [])
})

test('agents: a space that is too big is not opened, and it is said', async () => {
  const s = newId(), many = Object.fromEntries(Array.from({ length: 500 }, (_, i) => [`n${i}`, { type: 'note', text: 'x'.repeat(4500), parent: s }])); await person('pina', { [s]: many })
  await assert.rejects((await enter('pina')).call('read', { space: s }), /too big/)
})

test('agents: what is written over at once is written again before saying that it is done', async () => {
  let there = doc('s', { s: { type: 'space' } }), first = true; const old = structuredClone(there)
  const shelf = { read: async () => structuredClone(there), write: async (d: Doc) => { there = first ? old : structuredClone(d); first = false } } as unknown as Shelf
  await save(shelf, 's', 'agent-1', () => ({ n: { type: 'note', text: 'milk' } }), { news: async () => {}, later: () => {}, alone: (f) => f(), wait: async () => {} })
  assert.equal(read(there, 'n')!['text'], 'milk')
})

test('agents: Drive busy at the first look back does not take away the second', async () => {
  let there = doc('s', { s: { type: 'space' } }), busy = false, again: (() => Promise<void>) | undefined; const old = structuredClone(there)
  const shelf = { read: async () => { if (busy) { busy = false; throw new Error('busy') } return structuredClone(there) }, write: async (d: Doc) => { there = structuredClone(d) } } as unknown as Shelf
  await save(shelf, 's', 'agent-1', () => ({ n: { type: 'note', text: 'milk' } }), { news: async () => {}, later: (f) => { again = f }, alone: (f) => f(), wait: async () => {} })
  there = old; busy = true; await again!(); assert.equal(read(there, 'n')!['text'], 'milk')
})

test('agents: who had read before and writes after does not take away what the agent has written', async () => {
  let there = doc('s', { s: { type: 'space' } }); const old = structuredClone(there), told: string[] = [], waits: (() => Promise<void>)[] = []
  const shelf = { read: async () => structuredClone(there), write: async (d: Doc) => { there = structuredClone(d) } } as unknown as Shelf
  await save(shelf, 's', 'agent-1', () => ({ n: { type: 'note', text: 'milk' } }), { news: async () => { told.push('news') }, later: (f) => { waits.push(f) }, alone: (f) => f(), wait: async () => {} })
  assert.equal(read(there, 'n')!['text'], 'milk')
  // a device that had begun before: it does not know of the note, and writes over it
  const c = new Clock('phone'); write(old, c, 'p', { type: 'note', text: 'bread' }); there = old
  await waits[0]!()
  assert.equal(read(there, 'n')!['text'], 'milk'); assert.equal(read(there, 'p')!['text'], 'bread'); assert.equal(told.length, 2)
  // and what somebody has written over it since stays theirs
  write(there, c, 'n', { text: 'oat milk' }); await waits[0]!(); assert.equal(read(there, 'n')!['text'], 'oat milk')
})

test('agents: what is written comes after what was there, also when a clock runs ahead', async () => {
  const ahead = new Clock('phone', () => Date.now() + 3_600_000), there = newDoc('s'); write(there, ahead, 'l', { type: 'todo', line_a: 'x', done_a: null }); const was = structuredClone(there)
  const shelf = { read: async () => there, write: async () => {} } as unknown as Shelf
  await save(shelf, 's', 'agent-1', () => ({ l: { done_a: 'me' } }), { news: async () => {}, later: () => {}, alone: (f) => f() }); merge(was, there); assert.equal(read(was, 'l')!['done_a'], 'me')
})

test('agents: over a mark that nothing can come after nothing is written, and it is not said to be done', async () => {
  const there = doc('s', { l: { type: 'todo', line_a: 'x' } }); there.objects['l']!['done_a'] = [null, 'zzzzzzzzz-zzzz-x']; let wrote = 0
  const shelf = { read: async () => structuredClone(there), write: async () => { wrote++ } } as unknown as Shelf
  await assert.rejects(save(shelf, 's', 'agent-1', () => ({ l: { done_a: 'me' } }), { news: async () => {}, later: () => {}, alone: (f) => f() })); assert.equal(wrote, 0)
})

test('agents: a new card covers nothing, also in a full space', () => {
  const d = doc('s', { s: { type: 'space' } }), c = new Clock('phone')
  for (let i = 0; i < 12; i++) { const at = place(d, 's', { id: `n${i}`, type: 'note', text: 'one two' })!; write(d, c, `n${i}`, { type: 'note', text: 'one two', ...at }) }
  const all = Array.from({ length: 12 }, (_, i) => read(d, `n${i}`)!), n = (o: object, k: string) => Number((o as Record<string, unknown>)[k])
  for (const [i, a] of all.entries()) for (const b of all.slice(i + 1)) assert.ok(Math.abs(n(a, 'x') - n(b, 'x')) >= (n(a, 'w') + n(b, 'w')) / 2 || Math.abs(n(a, 'y') - n(b, 'y')) >= (n(a, 'w') + n(b, 'w')) * 0.17, `${a.id} ${b.id}`)
  assert.equal(place(d, 'nowhere', { id: 'x', type: 'note' }), null)
})

test('agents: too much for one answer is cut, and says so; a space inside itself does not go on forever', () => {
  const many = Object.fromEntries(Array.from({ length: 40 }, (_, i) => [`n${i}`, { type: 'note', text: 'x'.repeat(4000), parent: 's' }])), d = doc('s', { s: { type: 'space', name: 'S' }, ...many, k: { type: 'space', name: 'K', parent: 's' }, j: { type: 'space', name: 'J', parent: 'k' } })
  const r = describe(d, 's', 'me')!; assert.equal(r['cut'], true); assert.ok(JSON.stringify(r).length < 80_000)
  const c = new Clock('phone', () => Date.now() + 9000); write(d, c, 'k', { parent: 'j' }); write(d, c, 's', { parent: 'j' }); assert.ok(describe(d, 'k', 'me'))
})

test('agents: however many spaces are inside, and however deep, the answer stays small', () => {
  const wide = doc('s', { s: { type: 'space' }, ...Object.fromEntries(Array.from({ length: 5000 }, (_, i) => [`k${i}`, { type: 'space', name: 'x'.repeat(150), parent: 's' }])) }), deep = doc('s', { s: { type: 'space' }, ...Object.fromEntries(Array.from({ length: 5000 }, (_, i) => [`k${i}`, { type: 'space', parent: i ? `k${i - 1}` : 's' }])) })
  for (const d of [wide, deep]) assert.ok(JSON.stringify(describe(d, 's', 'me')).length < 60_000)
  assert.ok(describe(deep, 'k4000', 'me'), 'and the rest is asked for by name')
})

test('agents: who is in the space is told at once', async () => {
  const s = newId(); await person('mara', { [s]: SHOPPING(s) })
  const f = [...drive.files.values()].find((f) => f.owner === 'mara' && f.appProperties['doc'] === s && f.appProperties['kind'] === 'doc')!, token = drive.token('mara').value
  const t = await post(place_.url, '/hands/ticket', { storage: 'drive', pass: { file: f.id, token } }), { WebSocket } = await import('undici')
  const w = new WebSocket(`${place_.url.replace('http', 'ws')}/hands/room`, { protocols: ['spaces-hands-1', String(t.body['ticket'])], headers: { Origin: PAGE, 'CF-Connecting-IP': '192.0.2.77' } }), heard: string[] = []
  w.onmessage = (e: { data: unknown }) => { heard.push(String(e.data)) }; await new Promise((ok, no) => { w.onopen = ok; w.onerror = no })
  await (await enter('mara')).call('change', { space: s, item: 'shopping', lines: [{ text: 'milk' }] })
  const until = Date.now() + 3000; while (!heard.some((h) => h.startsWith('["news"')) && Date.now() < until) await new Promise((ok) => setTimeout(ok, 20))
  assert.ok(heard.some((h) => h.startsWith('["news"'))); w.close()
})

test('agents: nothing of all this is in the log of the server, nor in its answers', async () => {
  const a = await enter('nico'), out = place_.out()
  for (const w of ['ya29', '1//long', 'Bearer', 'milk', 'bread', a.access.slice(0, 40)]) assert.ok(!out.includes(w), w)
  for (const b of [a.access, a.refresh]) for (const p of b.split('.')) assert.ok(!/ya29|long|nico/.test(Buffer.from(p, 'base64url').toString('latin1')))
  assert.ok(place_.asked.every((u) => !/ya29|1\/\/long/.test(u)))
})

test('agents: switched off, there is no way in and the rest works', async () => {
  await place_.change({ AGENTS: 'off' })
  try { assert.equal((await fetch(`${place_.url}/.well-known/oauth-authorization-server`)).status, 503); assert.equal((await agent().say('tools/list')).status, 503); assert.deepEqual(await (await fetch(place_.url)).json(), { signIn: true, hands: true, agents: false }) } finally { await place_.change({}) }
})
