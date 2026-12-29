import assert from 'node:assert/strict'
import { test } from 'node:test'
import { pack, unpack } from '../../src/live/card.ts'
import { Hands } from '../../src/live/hands.ts'
import { direct } from '../../src/live/index.ts'
import { notices } from '../../src/live/notices.ts'
import type { Hand, Room } from '../../src/ports/live.ts'
import { drive } from '../../src/storage/drive/index.ts'
import { Clock, newDoc, write } from '../../src/core/document.ts'
import { CONFIG, FakeBrowser, FakeDrive } from './fake-drive.ts'
import './italian.ts'
import { FakeBoard, FakeNet, FakeTime, PRINT, chrome } from './live-fake.ts'

/* ---------- people in a space ---------- */

interface Someone extends Room { readonly id: string; readonly hands: Map<string, Hand>; readonly heard: Hand[] }
function space(people = 0) {
  const board = new FakeBoard(), net = new FakeNet(), time = new FakeTime()
  const come = (me: string, skew = 0): Someone => {
    const hands = new Map<string, Hand>(), heard: Hand[] = [], id = (0xa0000000 + people++).toString(16)
    const room = direct({ Peer: net.Peer, now: () => time.t + skew, after: time.after, id: () => id })
      .join({ board, me, onHand: (h) => { hands.set(h.person, h); heard.push(h) }, onGone: (gone) => { for (const [k, h] of hands) if (h.id === gone) hands.delete(k) } })
    return { ...room, id, hands, heard }
  }
  return { board, net, time, come }
}
const seen = (p: Someone) => [...p.hands.values()].map((h) => [h.person, h.x, h.y]).sort()

test('alone: a sign on the board and nothing else', async () => {
  const { board, net, time, come } = space(), anna = come('anna')
  await time.pass(60_000)
  for (let i = 0; i < 100; i++) anna.move(i / 100, 0)
  await time.pass(1000)
  assert.equal(net.made.length, 0, 'no connection, so no address given to anybody')
  assert.equal(board.writes.length, 1)
  assert.ok(board.reads <= 20, `read ${board.reads} times in the first minute`)
  board.reads = 0; await time.pass(60_000)
  assert.ok(board.reads <= 12, `then ${board.reads}`)
})

test('two people who arrive in the same moment do not wait for the quiet rounds', async () => {
  const { time, come } = space(), a = come('a'), b = come('b'); a.move(0, 0); b.move(0, 0)
  await time.pass(5000)
  assert.deepEqual([a.hands.size, b.hands.size], [1, 1])
})

test('two people see each other within one quiet round and a bit, also when their hands are still', async () => {
  const { board, net, time, come } = space(), anna = come('anna')
  await time.pass(7000)
  anna.move(0.25, -0.5)
  const bea = come('bea'); bea.move(0.1, 0.2)
  await time.pass(7000)
  assert.deepEqual(seen(bea), [['anna', 0.25, -0.5]])
  assert.deepEqual(seen(anna), [['bea', 0.1, 0.2]])
  await time.pass(6000)
  assert.deepEqual(board.letters, [], 'addresses do not stay on the board')
  assert.equal(net.made.length, 2)
  anna.leave(); await time.pass(0)
  assert.deepEqual(seen(bea), [])
  assert.deepEqual(board.signs, [`h${bea.id}`])
  bea.leave(); await time.pass(60_000)
  assert.deepEqual(board.labels, { doc: 'space', kind: 'doc' }, 'the board is as it was found')
  assert.equal(time.waiting, 0, 'nothing goes on afterwards')
})

test('at most 20 positions a second, the last one always, silence when still', async () => {
  const { net, time, come } = space(), anna = come('anna'), bea = come('bea')
  await time.pass(10_000)
  net.sent = 0
  for (let i = 1; i <= 200; i++) { anna.move(i / 1000, 0); await time.pass(5) }
  assert.ok(net.sent >= 18 && net.sent <= 21, `${net.sent} in a second`)
  await time.pass(1000)
  assert.deepEqual(seen(bea), [['anna', 0.2, 0]])
  const before = net.sent
  anna.move(0.2, 0); await time.pass(60_000)
  assert.equal(net.sent, before)
})

test('the last position leaves twice, because it may get lost', async () => {
  const { net, time, come } = space(), a = come('a'); come('b')
  await time.pass(10_000); net.sent = 0
  a.move(0.4, 0); await time.pass(5000)
  assert.equal(net.sent, 2)
})

test('on a crowded board there is still room to say one is here, and nobody calls', async () => {
  const { board, net, time, come } = space(), t = (time.t - 60_000).toString(36)
  Object.assign(board.labels, { hcccccccc: `${t}.${t}.c`, hdddddddd: `${t}.${t}.d` })
  for (let i = 0; i < 17; i++) board.labels[`hccccccccdddddd${String(i).padStart(2, '0')}0`] = '1x'
  come('a'); await time.pass(5000)
  assert.ok(board.signs.includes('ha0000000'))
  assert.equal(net.made.length, 0)
})

test('five people: everybody sees everybody, whether they come together or one by one', async () => {
  for (const gap of [0, 9000]) {
    const { board, time, come } = space(), all: Someone[] = [], names = ['a', 'b', 'c', 'd', 'e']
    for (const [i, n] of names.entries()) { const p = come(n); all.push(p); p.move(i / 10, 0); await time.pass(gap) }
    await time.pass(120_000)
    for (const [i, p] of all.entries()) assert.deepEqual([...p.hands.keys()].sort(), names.filter((_, k) => k !== i), `${names[i]} with a gap of ${gap}`)
    assert.deepEqual(board.letters, [])
  }
})

test('nine people who arrive in the same moment do not jam the board', async () => {
  const { board, time, come } = space(), all = Array.from({ length: 9 }, (_, i) => come(`p${i}`))
  for (const p of all) p.move(0, 0)
  await time.pass(30_000)
  assert.deepEqual(all.map((p) => p.hands.size), all.map(() => 8))
  assert.deepEqual(board.letters, [])
})

test('whoever comes third is introduced: one letter on the board, not two', async () => {
  const { board, time, come } = space()
  come('a').move(0, 0); await time.pass(8000); come('b').move(0, 0); await time.pass(12_000)
  board.writes.length = 0
  const c = come('c'); c.move(0, 0); await time.pass(12_000)
  assert.deepEqual([...c.hands.keys()].sort(), ['a', 'b'])
  const calls = new Set(board.writes.flatMap((w) => Object.entries(w)).filter(([k, v]) => v && k.length === 18 && k.startsWith(`h${c.id}`)).map(([k]) => k.slice(9, 17)))
  assert.equal(calls.size, 1)
})

test('my other device is not another person', async () => {
  const { net, time, come } = space()
  come('anna'); come('anna'); await time.pass(30_000)
  assert.equal(net.made.length, 0)
})

test('a network that does not allow it: four attempts, then peace', async () => {
  const { board, net, time, come } = space()
  net.blocked = true
  const a = come('a'), b = come('b'); a.move(0, 0); b.move(0, 0)
  await time.pass(600_000)
  assert.equal(net.made.length, 8)
  assert.deepEqual([seen(a), seen(b), board.letters], [[], [], []])
  assert.ok(net.made.every((p) => p.connectionState === 'closed'))
})

test('a connection that drops comes back', async () => {
  const { net, time, come } = space(), a = come('a'), b = come('b')
  a.move(0, 0); b.move(0.3, 0); await time.pass(10_000)
  assert.equal(a.hands.size, 1)
  for (const p of [...net.made]) p.fail()
  assert.equal(a.hands.size, 0)
  await time.pass(15_000)
  assert.deepEqual(seen(a), [['b', 0.3, 0]])
})

test('whoever vanished without a word is not called for ever, and is tidied up', async () => {
  const { board, net, time, come } = space()
  const long = (time.t - 1000).toString(36)
  Object.assign(board.labels, { hdeadbeef: `${long}.${long}.gone`, hdeadbeefa00000000: '1oxx' })
  come('a'); await time.pass(1_200_000)
  assert.equal(net.made.length, 4)
  assert.deepEqual(board.signs, ['ha0000000'])
  assert.deepEqual(board.letters, [])
})

test('a board that does not answer: quiet, and it starts again by itself', async () => {
  const { board, time, come } = space()
  board.down = true
  const a = come('a'), b = come('b'); a.move(0, 0); b.move(0, 0)
  await time.pass(60_000)
  assert.ok(board.reads <= 10)
  board.down = false; await time.pass(30_000)
  assert.equal(a.hands.size, 1)
  board.down = true; a.move(0.5, 0.5); await time.pass(100)
  assert.deepEqual(seen(b), [['a', 0.5, 0.5]], 'who is connected does not need it any more')
})

test('clocks two minutes apart are not a problem', async () => {
  const { time, come } = space(), a = come('a', 120_000), b = come('b')
  a.move(0, 0); b.move(0, 0); await time.pass(20_000)
  assert.deepEqual([a.hands.size, b.hands.size], [1, 1])
})

test('what other people send is not trusted', async () => {
  const { board, net, time, come } = space(), a = come('a'), b = come('b')
  a.move(0, 0); b.move(0, 0); await time.pass(10_000)
  const [words, moves] = net.made.find((p) => p.connectionState === 'connected')!.channels, count = [a.heard.length, b.heard.length]
  const raw = (n: number, x: number, y: number) => { const v = new DataView(new ArrayBuffer(20)); v.setUint32(0, n); v.setFloat64(4, x); v.setFloat64(12, y); return v.buffer }
  for (const bad of [raw(9e6, NaN, 0), raw(9e6, Infinity, 0), raw(9e6, 5, 5), raw(0, 0.1, 0.1), new ArrayBuffer(3), new ArrayBuffer(1e5), 'text', null]) moves!.send(bad)
  for (const bad of ['', '=', '=<b>x</b>', '=mallory', '>', '>zzzz', '<', `<${a.id}o00junk`, `<${b.id}o00junk`, '<ffffffffo00junk', 'x'.repeat(1e5), new ArrayBuffer(4)]) words!.send(bad)
  await time.pass(100)
  assert.deepEqual([a.heard.length, b.heard.length], count)
  Object.assign(board.labels, { hffffffff: 'junk', heeeeeeee: '0.0.<script>', [`hffffffff${a.id}0`]: '9junk', hello: 'x' })
  await time.pass(30_000)
  assert.deepEqual([seen(a).length, seen(b).length], [1, 1])
  assert.equal(board.labels['hello'], 'x', 'labels of others are left alone')
})

test('outside the space nothing leaves', async () => {
  const { net, time, come } = space(), a = come('a'); come('b')
  await time.pass(10_000); net.sent = 0
  a.move(3, 0); a.move(NaN, 0); await time.pass(1000)
  assert.equal(net.sent, 0)
})

test('without WebRTC the space works as before', () => { const r = direct().join({ board: new FakeBoard(), me: 'a', onHand() {}, onGone() {} }); r.move(0, 0); r.leave() })

/* ---------- the card ---------- */

test('a description becomes a card of two labels, and back', () => {
  const card = pack(chrome('Ab+/', 'actpass'))
  assert.ok(card.length <= 209, `${card.length} characters`)
  const d = unpack(card)!
  assert.equal(d.type, 'offer')
  for (const line of ['a=ice-ufrag:Ab+/', 'a=ice-pwd:asd88fgpdd777uzjYhagZgab', `a=fingerprint:sha-256 ${PRINT}`, 'a=setup:actpass']) assert.ok(d.sdp!.includes(`${line}\r\n`), line)
  assert.match(d.sdp!, / 203\.0\.113\.7 61000 typ srflx /)
  assert.match(d.sdp!, / 1b0dbd2c-6a7c-4d6e-9b0a-0f3b0c1d2e3f\.local 54321 typ host/)
  assert.ok(!d.sdp!.includes('tcp'))
  assert.equal(pack(d.sdp!), card, 'nothing gets lost on the way')
  assert.equal(unpack(pack(chrome('abcd', 'active')))!.type, 'answer')
})

test('a card somebody has tampered with is refused', () => {
  const good = pack(chrome('abcd', 'actpass'))
  for (const bad of ['', 'o', good.slice(1), good.replace('abcd', 'ab\r\na=x'), good.replace('abcd', 'ab d'), `${good},h1@evil.example.com`, `${good},x1@1.2.3.4`, good + ',h1@1.2.3.4'.repeat(9)]) assert.equal(unpack(bad), null, bad)
})

/* ---------- the board ---------- */

test('letters are cut, put together and taken away; a full board says so', async () => {
  const board = new FakeBoard(), n = notices(board), [a, b] = ['aaaaaaaa', 'bbbbbbbb'] as const
  const text = 'x'.repeat(250)
  assert.ok(n.send({ from: a, to: b, text })); await n.flush()
  assert.deepEqual((await n.read()).letters, [{ from: a, to: b, text }])
  assert.ok(n.send({ from: a, to: b, text: 'short' })); await n.flush()
  assert.deepEqual(board.letters, [`h${a}${b}0`])
  for (let i = 0; i < 9; i++) assert.ok(n.send({ from: a, to: `0000000${i}`, text }))
  assert.equal(n.send({ from: a, to: '0000000f', text }), false)
  await n.flush()
  n.clear(a); await n.flush()
  assert.deepEqual(board.labels, { doc: 'space', kind: 'doc' })
  board.down = true; n.sign(a, { since: 1, beat: 1, person: 'a' }); await assert.rejects(n.flush())
  board.down = false; await n.flush()
  assert.equal(board.signs.length, 1, 'what did not leave goes with the next trip')
})

test('on Drive: two people meet on the labels of the file, and the document does not notice', async () => {
  const google = new FakeDrive(), net = new FakeNet(), time = new FakeTime(), d = newDoc('trip'), hands: Record<string, Hand> = {}
  const [anna, bea] = ['anna', 'bea'].map((who) => drive(CONFIG, new FakeBrowser(google, who))) as [ReturnType<typeof drive>, ReturnType<typeof drive>]
  await anna.prepare(); await anna.signIn(); await bea.prepare(); await bea.signIn()
  write(d, new Clock('test'), 'trip', { type: 'space', name: 'Trip' })
  await anna.write(d)
  for (const id of google.files.keys()) { google.share(id, 'bea'); google.grant(id, 'bea') }
  const file = [...google.files.values()].find((f) => f.appProperties['kind'] === 'doc')!, before = await bea.list(), labels = { ...file.appProperties }
  google.log.length = 0
  const rooms = [anna, bea].map((s, i) => direct({ Peer: net.Peer, now: time.now, after: time.after, id: () => `${i}`.repeat(8) }).join({ board: s.board!('trip'), me: `p${i}`, onHand: (h) => { hands[i] = h }, onGone() {} }))
  rooms.forEach((r, i) => r.move(i / 10, 0))
  await time.pass(20_000)
  assert.deepEqual([hands[0]?.person, hands[1]?.person], ['p1', 'p0'])
  assert.ok(google.log.every((l) => /^(GET|PATCH) \/drive\/v3\/(files\/\w+|about)$/.test(l)), 'contents are neither sent nor downloaded')
  assert.deepEqual(await bea.list(), before)
  for (const r of rooms) r.leave()
  await time.pass(0)
  assert.deepEqual(file.appProperties, labels)
})

/* ---------- the movement ---------- */

const hand = (x: number, y = 0): Hand => ({ id: 'd', person: 'p', x, y })

test('between two messages the hand moves without stopping, turning back or going beyond', () => {
  for (const fps of [30, 60, 120]) {
    const h = new Hands(); let last = 0, stops = 0
    h.put(hand(0), 0)
    for (let t = 0, sent = 0; t < 1000; t += 1000 / fps) {
      if (t - sent >= 50) { sent = t; h.put(hand(t / 1000), t) }
      const { x } = h.at(t)[0]!
      assert.ok(x >= last && x <= t / 1000 + 1e-9)
      if (t > 150 && x === last) stops++
      last = x
    }
    assert.equal(stops, 0, `${fps} frames a second`)
    assert.ok(last > 0.85, `it stays close: ${last}`)
  }
})

test('the first message after a pause starts a movement, not a jump', () => {
  const h = new Hands(); h.put(hand(0), 0); h.at(0); h.at(3000)
  h.put(hand(1), 5000)
  const { x } = h.at(5016)[0]!
  assert.ok(x > 0 && x < 0.5, String(x))
})

test('it arrives exactly, then asks for nothing until it fades and goes away', () => {
  const h = new Hands(); h.put(hand(0), 0); h.at(0); h.put(hand(0.7), 100)
  assert.equal(h.next(100), 0)
  assert.equal(h.at(800)[0]!.x, 0.7)
  assert.equal(h.next(800), 9300)
  assert.equal(h.at(10_050)[0]!.alpha, 1)
  const a = h.at(10_400)[0]!.alpha
  assert.ok(a > 0 && a < 1); assert.equal(h.next(10_400), 0)
  assert.deepEqual(h.at(10_700), []); assert.equal(h.next(10_700), Infinity)
})

test('coming back it appears where it is, without flying across', () => {
  const h = new Hands(); h.put(hand(0), 0); h.at(0); h.put(hand(1), 20_000)
  assert.equal(h.at(20_000)[0]!.x, 1)
  h.drop('d'); assert.deepEqual(h.at(20_001), [])
})
