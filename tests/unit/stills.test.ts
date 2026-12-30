import assert from 'node:assert/strict'
import { beforeEach, test } from 'node:test'
import { Stills, type Wanted } from '../../src/map/stills.ts'

// a page whose canvases only say how many they are, and a clock that moves only when something is painted
let made = 0, painted: number[] = [], now = 0, cost = 0
const context = () => ({ setTransform() {}, clearRect() {}, drawImage() {}, globalAlpha: 1 }) as unknown as CanvasRenderingContext2D
beforeEach(() => {
  made = 0; painted = []; now = 0; cost = 0
  globalThis.document = { createElement: () => { made++; const c = context(); return { width: 0, height: 0, getContext: () => c } } } as unknown as Document
  Object.defineProperty(globalThis, 'performance', { configurable: true, value: { now: () => now } })
})
const want = (size: number, more: Partial<Wanted> = {}): Wanted => ({ key: 'a', stamp: ['a'], D: 2, size, frame: (s) => ({ left: -s, top: -s, right: s, bottom: s }), paint: (_c, s) => { painted.push(s); now += cost }, ...more })
const map = context()

test('while a finger zooms, it is drawn again only when it has become much bigger or smaller', () => {
  const s = new Stills()
  for (let k = 0; k <= 40; k++) { s.begin(); assert.ok(s.draw(map, want(20 * 2 ** (k / 40)), 0)) }
  assert.equal(painted.length, 3, 'twice as big, in forty frames: the first and two more')
  assert.equal(made, 1, 'always on the same canvas')
})
test('flying somewhere it is drawn once, as big as it will be', () => {
  const s = new Stills()
  s.begin(); s.draw(map, want(20), 3); for (let k = 0; k < 40; k++) { s.begin(); assert.ok(s.draw(map, want(20 * 6 ** (k / 40)), 3)) }
  assert.deepEqual(painted, [60])
})
test('when what it depends on changes, the old one is not shown', () => {
  const s = new Stills(), other = want(20, { stamp: ['b'] })
  s.begin(); s.draw(map, want(20), 0); s.begin(); assert.ok(s.draw(map, other, 0)); assert.equal(painted.length, 2)
  // nor when there is no time left to draw the new one
  cost = 50; s.begin(); s.draw(map, want(20, { key: 'slow' }), 0)
  assert.equal(s.draw(map, want(20), 0), false)
})
test('in one frame only a few are drawn again: the others stay, a bit soft', () => {
  const s = new Stills(), keys = Array.from({ length: 30 }, (_, i) => `k${i}`)
  for (const key of keys) { s.later(want(20, { key })) } while (s.prepare()) { /* the quiet moment */ }
  painted = []; cost = 1; s.begin()
  for (const key of keys) assert.ok(s.draw(map, want(40, { key }), 0))
  assert.equal(painted.length, 2)
})
test('what was got ready in a quiet moment is there at the first frame', () => {
  const s = new Stills()
  s.begin(); s.later(want(20)); assert.equal(painted.length, 0); s.prepare(); assert.equal(painted.length, 1)
  s.begin(); s.later(want(21)); assert.equal(s.prepare(), false, 'nothing to do for so little'); assert.equal(painted.length, 1)
  s.begin(); assert.ok(s.draw(map, want(20), 0)); assert.equal(painted.length, 1)
})
test('memory stays within its budget: those not seen for longest go, those on the screen do not', () => {
  const s = new Stills(1e6)
  for (let k = 0; k < 40; k++) { s.begin(); s.begin(); s.draw(map, want(50, { key: `k${k}` }), 0); assert.ok(s.size <= 1e6) }
  s.begin(); const there = Array.from({ length: 40 }, (_, k) => s.draw(map, want(50, { key: `n${k}` }), 0))
  assert.ok(there[0] && !there.at(-1) && s.size <= 1e6, 'what does not fit is drawn as it is')
  s.clear(); assert.equal(s.size, 0)
})
test('what would fill the screen has none', () => { const s = new Stills(); s.begin(); assert.equal(s.draw(map, want(400), 0), false); assert.equal(painted.length, 0) })
