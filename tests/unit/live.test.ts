import assert from 'node:assert/strict'
import { test } from 'node:test'
import { signs } from '../../src/live/index.ts'
import { drive } from '../../src/storage/drive/index.ts'
import { Clock, newDoc, write } from '../../src/core/document.ts'
import { CONFIG, FakeBrowser, FakeDrive } from './fake-drive.ts'
import './italian.ts'
import { FakeBoard, FakeTime } from './live-fake.ts'

function place() {
  const board = new FakeBoard(), time = new FakeTime()
  let n = 0
  /** `ahead`: how wrong the clock of this device is. */
  const enter = (me: string, ahead = 0, on: FakeBoard = board) => {
    const id = (++n).toString(16).padStart(8, '0'), sees: string[][] = []
    const leave = signs({ id: () => id, now: () => time.now() + ahead, after: time.after }).join({ board: on, me, onPeople: (l) => { sees.push([...l]) } })
    return { id, leave, get sees() { return sees.at(-1) ?? [] }, times: () => sees.length }
  }
  return { board, time, enter }
}

test('alone: one sign on the board, now and then, and nobody to show', async () => {
  const { board, time, enter } = place(), a = enter('anna')
  await time.pass(60_000 * 10)
  assert.equal(board.signs.length, 1); assert.deepEqual(a.sees, []); assert.equal(a.times(), 0)
  assert.ok(board.writes.length <= 11, `${board.writes.length} writes in ten minutes`)
})

test('two people see each other within one round, and who leaves is gone within one round', async () => {
  const { board, time, enter } = place(), a = enter('anna'); await time.pass(3000); const b = enter('bea')
  await time.pass(10_000)
  assert.deepEqual([a.sees, b.sees], [['bea'], ['anna']])
  await time.pass(60_000 * 20); assert.deepEqual([a.times(), b.times()], [1, 1], 'told once, not at every round')
  b.leave(); await time.pass(10_000)
  assert.deepEqual(a.sees, []); assert.equal(board.signs.length, 1)
})

test('my other device is not somebody else, and two devices of one person are one', async () => {
  const { time, enter } = place(), a = enter('anna'), a2 = enter('anna'); enter('bea'); enter('bea')
  await time.pass(20_000)
  assert.deepEqual([a.sees, a2.sees], [['bea'], ['bea']])
})

test('whoever vanished without a word stops showing, and is tidied up', async () => {
  const { board, time, enter } = place(), dead = Object.assign(new FakeBoard(), { labels: board.labels }), a = enter('anna'); enter('bea', 0, dead)
  await time.pass(20_000); assert.deepEqual(a.sees, ['bea'])
  dead.down = true
  await time.pass(180_000); assert.deepEqual(a.sees, [])
  await time.pass(900_000); assert.equal(board.signs.length, 1)
})

test('who comes in later does not see a sign left there half an hour ago', async () => {
  const { board, time, enter } = place(); board.labels['h0000abcd'] = `${(time.now() - 1_800_000).toString(36)}.old`
  const a = enter('anna'); await time.pass(0)
  assert.deepEqual(a.sees, []); assert.deepEqual(board.signs, [`h${a.id}`])
})

test('clocks two minutes apart are not a problem', async () => {
  const { time, enter } = place(), a = enter('anna'), b = enter('bea', 120_000), c = enter('carla', -120_000)
  await time.pass(20_000)
  for (let i = 0; i < 30; i++) { await time.pass(20_000); assert.deepEqual([a.sees, b.sees, c.sees], [['bea', 'carla'], ['anna', 'carla'], ['anna', 'bea']], `after ${i * 20} s`) }
})

test('a board that does not answer: nobody is shown, and it starts again by itself', async () => {
  const { board, time, enter } = place(), a = enter('anna'); enter('bea')
  await time.pass(20_000); board.down = true; await time.pass(20_000); assert.deepEqual(a.sees, [])
  board.down = false; await time.pass(20_000); assert.deepEqual(a.sees, ['bea'])
})

test('leaving while the sign is on its way: it does not stay behind', async () => {
  const { board, time, enter } = place(); enter('anna').leave(); await time.pass(120_000)
  assert.deepEqual(board.signs, []); assert.equal(time.waiting, 0)
})

test('what other people write is not trusted, and a full board is left alone', async () => {
  const { board, time, enter } = place(), now = time.now().toString(36)
  Object.assign(board.labels, { h00000a01: 'nonsense', h00000a02: `${now}.<b>x</b>`, h00000a03: `${now}.${'x'.repeat(90)}`, hzz: `${now}.dan` })
  const a = enter('anna'); await time.pass(20_000); assert.deepEqual(a.sees, [])
  const full = place(); for (let i = 0; i < 28; i++) full.board.labels[`h${(0xf00000 + i).toString(16).padStart(8, '0')}`] = `${now}.p${i}`
  const b = full.enter('bea'); await full.time.pass(20_000); assert.equal(b.sees.length, 28); assert.equal(full.board.writes.length, 0)
})

test('on Drive: two people meet on the labels of the file, no address is written, and the document does not notice', async () => {
  const google = new FakeDrive(), time = new FakeTime(), d = newDoc('trip'), sees: (readonly string[])[] = []
  const [anna, bea] = ['anna', 'bea'].map((who) => drive(CONFIG, new FakeBrowser(google, who))) as [ReturnType<typeof drive>, ReturnType<typeof drive>]
  await anna.prepare(); await anna.signIn(); await bea.prepare(); await bea.signIn()
  write(d, new Clock('test'), 'trip', { type: 'space', name: 'Trip' })
  await anna.write(d)
  for (const id of google.files.keys()) { google.share(id, 'bea'); google.grant(id, 'bea') }
  const file = [...google.files.values()].find((f) => f.appProperties['kind'] === 'doc')!, before = await bea.list(), labels = { ...file.appProperties }
  google.log.length = 0
  const leave = [anna, bea].map((s, i) => signs({ now: time.now, after: time.after, id: () => `${i}`.repeat(8) }).join({ board: s.board!('trip'), me: `p${i}`, onPeople: (l) => { sees[i] = l } }))
  await time.pass(20_000)
  assert.deepEqual(sees, [['p1'], ['p0']])
  for (const [k, v] of Object.entries(file.appProperties)) if (!(k in labels)) assert.match(`${k}=${v}`, /^h[01]{8}=[0-9a-z]+\.p[01]$/, 'only who and when')
  assert.ok(google.log.every((l) => /^(GET|PATCH) \/drive\/v3\/(files\/\w+|about)$/.test(l)), 'contents are neither sent nor downloaded')
  assert.deepEqual(await bea.list(), before)
  leave.forEach((f) => f()); await time.pass(0)
  assert.deepEqual(file.appProperties, labels)
})
