import assert from 'node:assert/strict'
import { test } from 'node:test'
import { OVER, SEATS, Table, type Line, type Seat } from '../src/hands/table.ts'

/** A room with pretend connections and pretend time. */
function room() {
  const lines: (Line & { heard: unknown[]; closed: number })[] = [], next = new Map<string, { person: string; until: number }>()
  const table = new Table(() => lines.filter((l) => !l.closed), async (t) => next.get(t) ?? null)
  return { table, next, come(person: string, now = 0, until = now + 300) {
    let seat: Seat = { id: `d${lines.length}`, person, until }
    const l = { get seat() { return seat }, heard: [] as unknown[], closed: 0, send(t: string) { l.heard.push(JSON.parse(t)) }, close(c: number) { l.closed ||= c }, sit(s: Seat) { seat = s } }
    if (!table.free(person, now)) return null; lines.push(l); table.enter(l, now); return l
  } }
}

test('time is up: who has not shown a new ticket hears nothing more, even if they never say a word', async () => {
  const r = room(), anna = r.come('anna')!, bea = r.come('bea')!
  r.next.set('t', { person: 'anna', until: 540 }); await r.table.hear(anna, '["stay","t"]', 240)
  await r.table.hear(anna, '[0,0]', 299); assert.deepEqual(bea.heard.at(-1), ['at', 'd0', 0, 0])
  await r.table.hear(anna, '[0.5,0]', 301); assert.equal(bea.closed, OVER); assert.deepEqual(bea.heard.at(-1), ['at', 'd0', 0, 0], 'the last one was not for them')
  assert.deepEqual(anna.heard.at(-1), ['out', 'd1']); assert.equal(anna.closed, 0)
})

test('time is up: a new person is not told about who should be gone, and who should be gone cannot speak', async () => {
  const r = room(), bea = r.come('bea')!, carlo = r.come('carlo', 10)!; await r.table.hear(bea, '[0,0]', 301); assert.equal(bea.closed, OVER); assert.equal(carlo.heard.filter((h) => (h as string[])[0] === 'at').length, 0)
  assert.deepEqual(r.come('anna', 305)!.heard, [['here', [['d1', 'carlo']]]]); assert.deepEqual(r.come('dario', 400)!.heard, [['here', [['d2', 'anna']]]]); assert.equal(carlo.closed, OVER)
})

test('full: one more does not come in, and the others do not notice', () => {
  const r = room(), all = Array.from({ length: SEATS }, (_, i) => r.come(`p${i}`, i)!), n = all[0]!.heard.length
  assert.equal(r.come('late', 20), null); assert.equal(all[0]!.heard.length, n)
  assert.ok(r.come('later', 301), 'a seat whose time is up is free')
})

test('ten positions a second always pass, for as long as one likes', async () => {
  const r = room(), anna = r.come('anna')!, bea = r.come('bea', 0, 1e9)!, at = () => bea.heard.filter((h) => (h as string[])[0] === 'at').length
  for (let i = 0; i < 2000; i++) await r.table.hear(anna, '[0,0]', i / 10)
  assert.equal(at(), 2000); assert.equal(anna.closed, 0)
})

test('news: the others hear that there are some, not what they are, and who says it hears nothing', async () => {
  const r = room(), anna = r.come('anna')!, bea = r.come('bea')!, late = r.come('carlo', 0, 5)!; const n = anna.heard.length
  await r.table.hear(anna, '["news"]', 10); assert.deepEqual(bea.heard.at(-1), ['news', 'd0']); assert.ok(!late.heard.some((h) => (h as string[])[0] === 'news'), 'whose time is up hears nothing')
  assert.ok(!anna.heard.slice(n).some((h) => (h as string[])[0] === 'news')); assert.equal(anna.closed, 0)
  await r.table.hear(anna, '["news","a secret"]', 11); assert.notEqual(anna.closed, 0, 'there is no room for anything else in it'); assert.ok(!JSON.stringify(bea.heard).includes('secret'))
})

test('news: they count like everything else one says', async () => {
  const r = room(), anna = r.come('anna')!, bea = r.come('bea')!; for (let i = 0; i < 500 && !anna.closed; i++) await r.table.hear(anna, '["news"]', 1)
  assert.ok(bea.heard.filter((h) => (h as string[])[0] === 'news').length <= 24); assert.notEqual(anna.closed, 0)
})

test('change: it is passed on as it is, with who says it, and only letters', async () => {
  const r = room(), anna = r.come('anna')!, bea = r.come('bea')!, late = r.come('carlo', 0, 5)!, n = anna.heard.length
  await r.table.hear(anna, '["change","aB-_9"]', 10); assert.deepEqual(bea.heard.at(-1), ['change', 'd0', 'aB-_9']); assert.equal(late.heard.filter((h) => (h as string[])[0] === 'change').length, 0); assert.ok(!anna.heard.slice(n).some((h) => (h as string[])[0] === 'change'))
  for (const bad of ['["change","a b"]', '["change",""]', '["change","a","b"]', '["change","<b>"]', '["change","a"', `["change","${'a'.repeat(65_536)}"]`]) { const x = r.come('dario', 11)!, heard = bea.heard.length; await r.table.hear(x, bad, 11); assert.notEqual(x.closed, 0, bad.slice(0, 30)); assert.ok(!bea.heard.slice(heard).some((h) => (h as string[])[0] === 'change')) }
  await r.table.hear(bea, '["change","aa"]', 301); assert.notEqual(bea.closed, 0, 'whose time is up says nothing'); assert.notEqual((anna.heard.at(-1) as string[])[0], 'change')
})

test('change: ten a second always pass, next to ten positions; more are dropped, and who insists is out', async () => {
  const r = room(), anna = r.come('anna', 0, 1e9)!, bea = r.come('bea', 0, 1e9)!, seen = (k: string) => bea.heard.filter((h) => (h as string[])[0] === k).length
  for (let i = 0; i < 1000; i++) { await r.table.hear(anna, '[0,0]', i / 10); await r.table.hear(anna, '["change","aa"]', i / 10) } assert.deepEqual([seen('at'), seen('change'), anna.closed], [1000, 1000, 0])
  for (let i = 0; i < 100; i++) await r.table.hear(anna, `["change","${'a'.repeat(60_000)}"]`, 200); assert.ok(seen('change') - 1000 <= 4, 'nor too much at once')
  for (let i = 0; i < 500 && !anna.closed; i++) await r.table.hear(anna, '["change","aa"]', 200); assert.notEqual(anna.closed, 0)
})
