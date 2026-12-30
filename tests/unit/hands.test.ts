import assert from 'node:assert/strict'
import { test } from 'node:test'
import { throughServer, type Tools } from '../../src/hands/index.ts'
import { Soft } from '../../src/hands/soft.ts'
import type { Hand } from '../../src/ports/hands.ts'

const settle = async (): Promise<void> => { for (let i = 0; i < 10; i++) await new Promise((ok) => setImmediate(ok)) }

/** One device and a server that says what the test wants. The real one is tried in server/tests. */
class World {
  now = 0; asked = 0; passes = 0
  lines: { sent: string[]; readyState: number; protocols: string[]; url: string; onmessage?: (e: { data: string }) => void; onclose?: () => void; send(m: string): void; close(): void }[] = []
  timers = new Map<number, { at: number; f: () => void }>()
  hands: Hand[] = []; gone: string[] = []; news = 0; listen: boolean[] = []
  answer: () => Response = () => Response.json({ ticket: `t${this.asked}`, seconds: 300 })
  #n = 0
  readonly tools = {
    now: () => this.now, random: () => 1,
    after: (ms: number, f: () => void) => { const id = ++this.#n; this.timers.set(id, { at: this.now + ms, f }); return () => { this.timers.delete(id) } },
    fetch: async (_u: string, init: RequestInit) => { assert.equal(init.credentials, 'omit'); this.asked++; return this.answer() },
    socket: (url: string, protocols: string[]) => { const l = { sent: [] as string[], readyState: 1, protocols, url, send(m: string) { l.sent.push(m) }, close() { l.readyState = 3 } }; this.lines.push(l); return l },
  } as unknown as Tools
  join() { return throughServer('https://server.example/', this.tools).join({ me: 'anna', pass: async () => { this.passes++; return { storage: 'x', pass: { a: 'b' } } }, onHand: (h) => this.hands.push(h), onGone: (id) => this.gone.push(id), onNews: () => { this.news++ }, onListeners: (some) => this.listen.push(some) }) }
  get line() { return this.lines.at(-1)! }
  say(...m: unknown[]): void { this.line.onmessage!({ data: JSON.stringify(m) }) }
  drop(): void { this.line.readyState = 3; this.line.onclose!() }
  async pass(ms: number): Promise<void> {
    const end = this.now + ms
    for (;;) { const [id, t] = [...this.timers].filter(([, t]) => t.at <= end).sort((a, b) => a[1].at - b[1].at)[0] ?? []; if (!t) break; this.timers.delete(id!); this.now = Math.max(this.now, t.at); t.f(); await settle() }
    this.now = end
  }
}

test('hands: comes in with a ticket, never in the address', async () => {
  const w = new World(); w.join(); await settle()
  assert.equal(w.line.url, 'wss://server.example/hands/room'); assert.deepEqual(w.line.protocols, ['spaces-hands-1', 't1'])
})

test('hands: while nobody else is there nothing is sent, and my other devices are not somebody else', async () => {
  const w = new World(), r = w.join(); await settle(); w.say('here', [['d0', 'anna']]); w.say('in', 'd9', 'anna')
  for (let i = 0; i < 50; i++) { r.move(i / 100, 0); await w.pass(20) }
  assert.deepEqual(w.line.sent, [])
  w.say('in', 'd1', 'bea'); assert.deepEqual(w.line.sent, ['[0.49,0]'], 'who comes is told at once where I am')
  w.say('out', 'd1'); assert.deepEqual(w.gone, ['d1']); r.move(0, 0); await w.pass(1000); assert.equal(w.line.sent.length, 1)
})

test('hands: at most ten a second, the last one always arrives, and still is silent', async () => {
  const w = new World(), r = w.join(); await settle(); w.say('here', [['d1', 'bea']])
  for (let i = 1; i <= 100; i++) { r.move(i / 100, 0); await w.pass(10) }
  await w.pass(200); assert.ok(w.line.sent.length >= 9 && w.line.sent.length <= 12, String(w.line.sent.length)); assert.equal(w.line.sent.at(-1), '[1,0]')
  const n = w.line.sent.length; for (let i = 0; i < 50; i++) { r.move(1 + i / 1e6, 0); await w.pass(50) } assert.equal(w.line.sent.length, n)
})

test('hands: the inner space goes with the position, and changing it is a movement', async () => {
  const w = new World(), r = w.join(); await settle(); w.say('here', [['d1', 'bea']])
  r.move(0.5, 0.5, 'tent'); await w.pass(200); r.move(0.5, 0.5); await w.pass(200); r.move(99, -99); await w.pass(200)
  assert.deepEqual(w.line.sent, ['[0.5,0.5,"tent"]', '[0.5,0.5]', '[8,-8]'], 'further than the server takes, it stops at the edge')
  w.say('at', 'd1', 0.1, 0.2, 'tent'); w.say('at', 'd1', 0.1, 0.2, 7); assert.deepEqual(w.hands, [{ id: 'd1', person: 'bea', x: 0.1, y: 0.2, place: 'tent' }, { id: 'd1', person: 'bea', x: 0.1, y: 0.2 }])
})

test('hands: only who was presented is believed, and only numbers', async () => {
  const w = new World(); w.join(); await settle(); w.say('here', [['d1', 'bea'], 'x', [1, 2], ['d2', 'x'.repeat(99)]])
  for (const m of [['at', 'd1', 0.5, 0.25], ['at', 'd2', 0, 0], ['at', 'dx', 0, 0], ['at', 'd1', '1', 0], ['at', 'd1', null, 0], ['what'], []]) w.say(...m)
  w.line.onmessage!({ data: 'not json' }); w.line.onmessage!({ data: '7' })
  assert.deepEqual(w.hands, [{ id: 'd1', person: 'bea', x: 0.5, y: 0.25 }])
})

test('hands: a new ticket is asked before the time is up, on the same connection', async () => {
  const w = new World(); w.join(); await settle(); await w.pass(230_000); assert.equal(w.passes, 1)
  await w.pass(20_000); assert.equal(w.passes, 2); assert.deepEqual(w.line.sent, ['["stay","t2"]']); await w.pass(3600_000); assert.equal(w.lines.length, 1); assert.equal(w.passes, 17)
})

test('hands: if it drops the hands go, and it comes back less and less often', async () => {
  const w = new World(), r = w.join(); await settle(); w.say('here', [['d1', 'bea']]); w.drop(); assert.deepEqual(w.gone, ['d1'])
  await w.pass(2_000); assert.equal(w.lines.length, 2)
  w.answer = () => Response.json({ error: 'no' }, { status: 403 }); w.drop(); const before = w.asked; await w.pass(3600_000); assert.ok(w.asked - before < 20, String(w.asked - before))
  w.answer = () => { throw new TypeError('Failed to fetch') }; await w.pass(600_000); w.answer = () => Response.json({ ticket: 't', seconds: 300 }); await w.pass(300_000); assert.equal(w.line.readyState, 1)
  r.leave(); assert.equal(w.line.readyState, 3); const n = w.asked; await w.pass(3600_000); assert.equal(w.asked, n)
})

test('hands: switched off, it is asked once and never again', async () => {
  const w = new World(); w.answer = () => Response.json({ error: 'off' }, { status: 503 }); w.join(); await settle(); await w.pass(3600_000); assert.equal(w.asked, 1); assert.equal(w.lines.length, 0)
})

test('hands: gone while still coming in, no connection stays open', async () => {
  const w = new World(), r = w.join(); r.leave(); await settle(); assert.equal(w.lines.length, 0)
})

const hand = (x: number, id = 'd1'): Hand => ({ id, person: 'bea', x, y: 0 })

test('soft: ten jumps a second become one movement, that never stops nor goes back', () => {
  const s = new Soft(); let last = -1, steps = 0
  for (let t = 0; t < 2000; t += 16) { if (Math.floor(t / 100) !== Math.floor((t - 16) / 100)) s.put(hand(Math.floor(t / 100) / 20), t); const x = s.at(t)[0]!.x; if (t > 150) { assert.ok(x > last); assert.ok(x - last < 0.03); steps++ } last = x }
  assert.ok(steps > 100); assert.ok(Math.abs(last - 0.95) < 0.06)
})

test('soft: from one place to another it does not glide, because each has its own measures', () => {
  const s = new Soft(); s.put(hand(0), 0); s.put({ ...hand(1), place: 'tent' }, 100); const [a] = s.at(110); assert.deepEqual([a!.x, a!.place], [1, 'tent'])
  s.put(hand(0.2), 200); const [b] = s.at(201); assert.deepEqual([b!.x, b!.place], [0.2, undefined])
  const calm = new Soft(() => true); calm.put(hand(0), 0); calm.put({ ...hand(0), place: 'tent' }, 100); assert.equal(calm.at(200)[0]!.place, undefined); assert.equal(calm.at(1001)[0]!.place, 'tent')
})

test('soft: still, it asks for no work, then fades and goes', () => {
  const s = new Soft(); s.put(hand(0), 0); s.put(hand(1), 100); assert.equal(s.next(150), 0)
  s.at(2000); assert.ok(s.next(2000) > 5000); assert.equal(s.at(2000)[0]!.x, 1); assert.equal(s.at(10_000)[0]!.alpha, 1)
  const a = s.at(10_400)[0]!.alpha; assert.ok(a > 0 && a < 1); assert.equal(s.at(10_800).length, 0); assert.equal(s.next(10_800), Infinity)
  s.put(hand(-1), 20_000); assert.equal(s.at(20_000)[0]!.x, -1, 'back, it does not fly across the space')
})

test('soft: with less motion it never glides nor fades', () => {
  const s = new Soft(() => true), seen = new Set<number>()
  for (let t = 0; t < 3000; t += 16) { if (t % 96 === 0) s.put(hand(t / 3000), t); seen.add(s.at(t)[0]!.x) }
  assert.ok(seen.size <= 4, String(seen.size)); assert.ok(s.next(3000) > 0, 'not at every frame')
  s.at(5000); assert.ok(s.at(5000)[0]!.x > 0.98); assert.equal(s.at(12_900)[0]!.alpha, 1); assert.equal(s.at(13_100).length, 0)
})

test('news: said only where they are carried, and only when somebody is there to hear', async () => {
  const w = new World(); w.answer = () => Response.json({ ticket: `t${w.asked}`, seconds: 300, news: true }); const r = w.join(); await settle()
  r.news(); assert.deepEqual(w.line.sent, []); assert.deepEqual(w.listen, [])
  w.say('here', [['d1', 'anna']]); assert.deepEqual(w.listen, [true], 'my other device hears too'); r.news(); assert.deepEqual(w.line.sent, ['["news"]'])
  w.say('in', 'd2', 'bea'); w.say('out', 'd1'); assert.deepEqual(w.listen, [true]); w.say('news', 'd2'); assert.equal(w.news, 1)
  w.say('out', 'd2'); assert.deepEqual(w.listen, [true, false]); r.news(); assert.equal(w.line.sent.length, 1)
  w.say('in', 'd3', 'bea'); w.drop(); assert.deepEqual(w.listen, [true, false, true, false], 'without a connection nobody hears'); r.leave()
})

test('news: a server of before would take them for nonsense, and never gets one', async () => {
  const w = new World(), r = w.join(); await settle(); w.say('here', [['d1', 'bea']]); r.news(); assert.deepEqual([w.line.sent, w.listen], [[], []])
  r.move(0.5, 0); await w.pass(200); assert.deepEqual(w.line.sent, ['[0.5,0]'], 'hands go on as before')
})

test('change: carried only by a server that says so, for who is there, with who says it as the server knows them', async () => {
  const w = new World(), seen: unknown[] = [], able: boolean[] = []; w.answer = () => Response.json({ ticket: `t${w.asked}`, seconds: 300, news: true, changes: true })
  const r = throughServer('https://server.example/', w.tools).join({ me: 'anna', pass: async () => ({ storage: 'x', pass: {} }), onHand() {}, onGone() {}, onNews() {}, onChange: (...x) => seen.push(x), onListeners: (_s, c) => able.push(c) }); await settle()
  r.change('aa'); assert.deepEqual(w.line.sent, []); w.say('here', [['d1', 'bea'], ['d2', 'anna']]); assert.deepEqual(able, [true]); r.change('aa'); r.change('a'.repeat(70_000)); assert.deepEqual(w.line.sent, ['["change","aa"]'])
  w.say('change', 'd1', 'bb'); w.say('change', 'd2', 'cc'); w.say('change', 'd9', 'dd'); w.say('change', 'd1', 5); assert.deepEqual(seen, [['bb', 'bea'], ['cc', 'anna']])
  const o = new World(); o.answer = () => Response.json({ ticket: 't', seconds: 300, news: true }); const q = o.join(); await settle(); o.say('here', [['d1', 'bea']]); q.change('aa'); assert.deepEqual(o.line.sent, [])
})
