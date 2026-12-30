import assert from 'node:assert/strict'
import test from 'node:test'
import { drawing } from '../../src/content/basic.ts'
import type { Obj } from '../../src/core/document.ts'
import { arrange, biggest, shorten, summary, MOST, type Inside } from '../../src/map/glimpse.ts'
import type { Space, Thing } from '../../src/map/scene.ts'

/** With no look of its own. */
const BARE = { dress: null, own: null, worn: null, wear: null as unknown as Thing['wear'] }
const thing = (id: string, x: number, y: number, w: number): Thing => ({ o: { id, type: 'note', text: id }, doc: 'd', x, y, w, ...BARE })
const space = (id: string, x: number, y: number, r: number): Space => ({ id, x, y, r, name: id, color: '#ffb9b0', look: id }) as unknown as Space
const ratio = (o: Obj): number => (o.id.startsWith('tall') ? 1.4 : 0.5), ids = (l: readonly { id: string }[]) => l.map((i) => i.id)
const dice = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647

test('glimpse: the biggest, and at least one of each kind', () => {
  const inside: Inside = { things: [thing('a', 0, 0, 0.2), thing('b', 0, 0, 0.6), thing('c', 0, 0, 0.4)], spaces: [space('s', 0, 0, 0.05), space('t', 0, 0, 0.04)] }
  assert.deepEqual(ids(biggest(inside, 3, ratio)), ['b', 'c', 's']); assert.deepEqual(ids(biggest(inside, 2, ratio)), ['b', 's']); assert.deepEqual(ids(biggest(inside, 9, ratio)).length, 5)
  assert.deepEqual(ids(biggest({ ...inside, spaces: [space('s', 0, 0, 0.5), space('t', 0, 0, 0.5), space('u', 0, 0, 0.5)] }, 3, ratio)), ['s', 't', 'b'])
  assert.deepEqual(ids(biggest(inside, 3, ratio, new Set(['b']))), ['c', 'a', 's'], 'what is in the hand is not there any more'); assert.deepEqual(biggest({ things: [], spaces: [] }, 3, ratio), [])
})

test('glimpse: as they are inside, only closer', () => {
  const roll = dice(4)
  for (let k = 0; k < 800; k++) {
    const n = 1 + k % 4, l = biggest({ things: Array.from({ length: n }, (_, i) => thing(`${roll() > 0.5 ? 'tall' : 'n'}${i}`, roll() * 2 - 1, roll() * 2 - 1, 0.1 + roll() * 0.4)), spaces: [] }, n, ratio), box = { x: 10, y: 20, w: 60 + roll() * 300, h: 60 + roll() * 300 }, r = arrange(l, box)
    assert.ok(Math.abs(r.reduce((t, q) => t + q.w * q.h, 0) - box.w * box.h) < 0.01, 'each has its share, and together they are the box')
    r.forEach((a, i) => {
      assert.ok(a.x > box.x - 0.01 && a.y > box.y - 0.01 && a.x + a.w < box.x + box.w + 0.01 && a.y + a.h < box.y + box.h + 0.01, 'inside')
      r.slice(i + 1).forEach((b, j) => {
        const beside = Math.max(a.x - b.x - b.w, b.x - a.x - a.w), over = Math.max(a.y - b.y - b.h, b.y - a.y - a.h); assert.ok(Math.max(beside, over) > -0.01, 'none over another')
        // whoever is only beside another is on the side where it is inside
        const p = l[i]!, q = l[i + 1 + j]!; if (over < -0.01) assert.equal(a.x < b.x, p.x < q.x); if (beside < -0.01) assert.equal(a.y < b.y, p.y < q.y)
      })
    })
  }
})

test('glimpse: the summary is small, whatever is inside', () => {
  const roll = dice(8), long = { id: 'long', type: 'note', text: 'parola '.repeat(9000) }, huge = { id: 'huge', type: 'drawing', aspect: 1, strokes: Array.from({ length: 300 }, () => ['#ffb9b0', ...Array.from({ length: 800 }, roll)]) }, odd = { id: 'odd', type: 'calendar', ...Object.fromEntries(Array.from({ length: 3000 }, (_, i) => [`d_${i}`, '#ffb9b0'])), other: 'x'.repeat(9000) }
  const at = (o: object, i: number): Thing => ({ o: o as Obj, doc: 'd', x: i, y: 0, w: 1, ...BARE }), s = { ...space('s', 0, 0, 1), things: [long, huge, odd, { ...long, id: 'again' }, { ...long, id: 'more' }].map(at), spaces: [space('inner', 0, 0, 0.01)] } as unknown as Space
  const kept = summary(s, () => 1, (o) => (o.type === 'drawing' ? drawing.brief!(o) : o)), size = JSON.stringify(kept).length
  assert.equal(kept.things.length + kept.spaces.length, MOST); assert.equal(kept.spaces.length, 1); assert.ok(size < 4 * 2600, `${size} letters`)
  const line = drawing.brief!(huge as unknown as Obj)['strokes'] as unknown[][]; assert.ok(line.length > 5 && line.every((l) => l.length % 2 === 1 && l.length >= 5), 'still lines')
  // what is needed to find it and to put it in its place is always there
  for (const o of kept.things) for (const k of ['id', 'type']) assert.ok(k in o); assert.equal(shorten({ id: 'p', type: 'photo', ref: 'r'.repeat(300) } as Obj)['ref'], 'r'.repeat(300))
})
