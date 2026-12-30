import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Clock } from '../../src/core/document.ts'
import { Store } from '../../src/core/store.ts'
import { memory } from '../../src/storage/memory.ts'
import { trail, type Mark } from '../../src/ui/trail.ts'
// @ts-expect-error a script, without types
import { quiet, told, trips } from '../../scripts/trail.mjs'
import './italian.ts'

test('trail: what one does is followed until the other sees it, by object, and never what it says', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'], now: 1_800_000_000_000 })
  const pass = async (ms: number) => { for (let i = 0; i < ms; i += 50) { t.mock.timers.tick(50); for (let k = 0; k < 40; k++) await null; await new Promise((ok) => setImmediate(ok)) } }
  const far = { ...memory(), pace: { rest: 5_000, longest: 15_000, look: 15_000, all: 180_000, together: { rest: 250, longest: 2_000, fresh: 1_000 } } }, marks: Mark[] = [], stop: (() => void)[] = []
  const start = async (me: string) => { const s = new Store(memory(), new Clock(me)); await s.open(); s.connect(far); void s.sync(); await pass(300); stop.push(trail(s, me, () => 's', { send: (l) => { marks.push(...l) }, draw: (f) => { setTimeout(f, 50) }, hidden: () => false })); return s }
  const a = await start('a'); a.change('s', 's', { type: 'space', name: 'segreto' }); await a.flush(); await a.sync(); const b = await start('b'); void b.sync(); await pass(500); void b.load('s'); await pass(200)
  a.together = b.together = 's'; a.onSent = (id) => { setTimeout(() => void b.heard(id), 100) }; await pass(1_000)
  a.change('s', 'n', { type: 'note', text: 's' }); a.typing = () => true
  for (const text of ['se', 'seg', 'segreto']) { await pass(100); a.change('s', 'n', { text }) }
  // closing the note writes the same again
  await pass(500); a.change('s', 'n', { text: 'segreto' })
  await pass(4_000); a.typing = () => false; a.change('s', 'n', { x: 3, y: 4 }); await pass(4_000)
  // nobody is told: it is never seen
  a.onSent = () => {}; a.together = null; a.change('s', 'g', { type: 'game' }); await pass(3_000); stop.forEach((f) => f())

  assert.equal(JSON.stringify(marks).includes('segreto'), false)
  const list = trips(marks) as { id: string; kind: string; changes: number; first?: number; last?: number; wait: number; write: number; word: number; read: number }[]
  assert.deepEqual(list.map((x) => [x.id, x.kind, x.changes, x.last === undefined]), [['n', 'new note', 1, false], ['n', 'note, writing', 3, false], ['n', 'note, moving', 1, false], ['g', 'new game', 1, true]])
  assert.deepEqual((quiet(marks) as { by: string; why: string }[]).map((q) => [q.by, q.why]), [['a', 'alone'], ['b', 'alone'], ['a', 'alone']], 'both before they meet, and then who is left')
  for (const x of list.slice(0, 3)) { assert.ok(x.last! >= 100 && x.last! < 2_000, String(x.last)); if (x.wait !== undefined) assert.equal(x.wait + x.write + x.word + x.read, x.last) }
  assert.equal(list[2]!.word, 100); assert.match(told(list), /new game \(not live\)[^]*never seen on the other side: 1 of 4/)
})

test('trail: a save that ends in the instant the next begins is not taken for it', () => {
  const made = (at: number, text: string) => ({ at, me: 'a', what: 'made', doc: 's', things: [{ id: 'n', type: 'note', fields: { text } }] }), step = (at: number, me: string, what: string) => ({ at, me, what, doc: 's' })
  const marks = [step(0, 'a', 'write'), made(100, '2-a'), step(500, 'a', 'sent'), step(500, 'a', 'write'), step(501, 'b', 'heard'), step(2_000, 'a', 'sent'), step(2_010, 'b', 'heard'), { ...made(2_800, '2-a'), me: 'b', what: 'drawn' }]
  const [x] = trips(marks) as Record<string, unknown>[]; assert.deepEqual([x!['last'], x!['wait'], x!['write'], x!['word'], x!['read']], [2_700, 400, 1_500, 10, 790])
})
