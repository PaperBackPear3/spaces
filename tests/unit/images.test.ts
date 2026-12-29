import assert from 'node:assert/strict'
import { beforeEach, test } from 'node:test'
import { Images } from '../../src/map/images.ts'

// a browser that prepares pictures of 1600 x 1200 and says what it was asked for
let asked: (number | undefined)[] = [], closed = 0
beforeEach(() => {
  asked = []; closed = 0
  globalThis.createImageBitmap = (async (_b: Blob, o?: ImageBitmapOptions) => { const width = o?.resizeWidth ?? 1600; asked.push(o?.resizeWidth); return { width, height: width * 0.75, close: () => { closed++ } } }) as typeof createImageBitmap
})
const settle = () => new Promise((ok) => setTimeout(ok, 5))
const blob = async () => new Blob(['x'])

test('a picture is prepared as big as it is seen, and again only when it is seen bigger', async () => {
  const i = new Images(blob, () => {})
  for (const px of [100, 200, 90, 500, 200, 2000, 300]) { i.frame(); i.get('d', 'r', px); await settle() }
  assert.deepEqual(asked, [256, 640, undefined])
  assert.equal(closed, 2, 'the smaller ones are let go')
  assert.equal(i.get('d', 'r', 100)!.width, 1600)
})

test('while a bigger one is prepared the smaller one stays', async () => {
  const i = new Images(blob, () => {})
  i.get('d', 'r', 100); await settle()
  assert.equal(i.get('d', 'r', 2000)!.width, 256)
  await settle()
})

test('a few at a time, and not those that left the screen', async () => {
  const waiting: (() => void)[] = [], seen: string[] = []
  const i = new Images((_d, r) => { seen.push(r); return new Promise((ok) => waiting.push(() => ok(new Blob(['x'])))) }, () => {})
  i.frame(); for (let k = 0; k < 10; k++) i.get('d', `r${k}`, 100)
  assert.deepEqual(seen, ['r0', 'r1', 'r2'])
  i.frame(); i.frame(); i.get('d', 'r9', 100)
  waiting.splice(0).forEach((f) => f()); await settle()
  assert.deepEqual(seen, ['r0', 'r1', 'r2', 'r9'])
})

test('one that cannot be read does not hold back the others, and is tried again only when asked', async () => {
  let there = false, tries = 0, ready = 0
  const i = new Images(async (_d, r) => { if (r !== 'bad') return new Blob(['x']); tries++; if (!there) throw new Error('no'); return new Blob(['x']) }, () => { ready++ })
  for (let k = 0; k < 3; k++) { i.frame(); for (const r of ['bad', 'a', 'b', 'c', 'd']) i.get('d', r, 100); await settle() }
  assert.ok(['a', 'b', 'c', 'd'].every((r) => i.get('d', r, 100)))
  assert.equal(tries, 1); assert.equal(ready, 5)
  there = true; i.retry(); i.get('d', 'bad', 100); await settle()
  assert.ok(i.get('d', 'bad', 100))
})

test('memory stays within the budget, but never at the expense of what is on screen', async () => {
  const one = 256 * 192 * 4, i = new Images(blob, () => {}, one * 4)
  for (let k = 0; k < 12; k++) { i.frame(); i.get('d', `r${k}`, 100); await settle() }
  assert.ok(i.size <= one * 4)
  assert.ok(i.get('d', 'r11', 100))
  i.frame(); for (let k = 20; k < 30; k++) i.get('d', `r${k}`, 100)
  await settle()
  assert.ok(Array.from({ length: 10 }, (_, k) => i.get('d', `r${k + 20}`, 100)).every(Boolean))
})

test('what only flies past is shown if it is there, and not prepared', async () => {
  const i = new Images(blob, () => {})
  assert.equal(i.get('d', 'r', 0), undefined); await settle()
  assert.deepEqual(asked, [])
  i.get('d', 'r', 100); await settle()
  assert.ok(i.get('d', 'r', 0))
})

test('looked for only on this device, it is asked for elsewhere as soon as it may be', async () => {
  const asks: boolean[] = [], i = new Images(async (_d, _r, far) => { asks.push(far); return far ? new Blob(['x']) : null }, () => {})
  for (let k = 0; k < 4; k++) { i.frame(); i.get('d', 'r', 100, false); await settle() }
  assert.deepEqual(asks, [false], 'once, and nobody else is asked')
  i.frame(); i.get('d', 'r', 100); await settle(); assert.ok(i.get('d', 'r', 100)); assert.deepEqual(asks, [false, true])
  // and when it is opened while the device is still looking
  const slow: (() => void)[] = [], j = new Images((_d, _r, far) => new Promise((ok) => slow.push(() => ok(far ? new Blob(['x']) : null))), () => {})
  j.frame(); j.get('d', 'r', 100, false); j.get('d', 'r', 100); slow.shift()!(); await settle(); slow.shift()!(); await settle(); assert.ok(j.get('d', 'r', 100))
})

test('the same reference in two documents is two pictures: a card of one never shows, or spoils, that of the other', async () => {
  const asks: string[] = [], i = new Images(async (d, r) => { asks.push(`${d} ${r}`); return d === 'mine' ? new Blob(['x']) : null }, () => {})
  i.frame(); i.get('theirs', 'r', 100); i.get('mine', 'r', 100); await settle()
  assert.deepEqual(asks, ['theirs r', 'mine r']); assert.ok(i.get('mine', 'r', 100)); assert.equal(i.get('theirs', 'r', 100), undefined)
})
