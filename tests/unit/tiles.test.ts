import assert from 'node:assert/strict'
import test from 'node:test'
import { pack, type Groups, type Part, type Rect } from '../../src/map/pack.ts'
import { wear, type Space, type Thing } from '../../src/map/scene.ts'
import { Tiles, byOrder, orders, SIZES, type Setting } from '../../src/map/tiles.ts'

/** The five screens of the browser tests, and the phones on their side. */
const SCREENS = [[390, 844], [412, 990], [780, 860], [820, 1180], [1440, 900], [844, 390], [990, 412]] as const
/** Always the same numbers: a test that changes every time proves nothing. */
const dice = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647
const mix = (n: number, roll: () => number): Part[] => Array.from({ length: n }, (_, i) => ({ id: `s${i}`, size: SIZES[Math.floor(roll() * 3)]! }))
const apart = (a: Rect, b: Rect): number => Math.max(a.x - b.x - b.w, b.x - a.x - a.w, a.y - b.y - b.h, b.y - a.y - a.h)
const near = (a: number, b: number, why: string): void => assert.ok(Math.abs(a - b) < 0.01, `${why}: ${a} instead of ${b}`)

/** A map with those tiles, laid on a screen. */
function lay(parts: readonly Part[], W: number, H: number, gap: number, tiles = new Tiles(), order = (i: number) => i): Space[] {
  const root = { id: 'map', parent: null, spaces: [], things: [], ready: true, X: 0, Y: 0, R: 1 } as unknown as Space
  parts.forEach((p, i) => root.spaces.push({ ...p, parent: root, spaces: [], things: [], ready: true, order: order(i), X: 0, Y: 0, R: 1, tile: null } as unknown as Space))
  const set: Setting = { W, H, full: Math.max(0.52 * H, 0.45 * W), top: 76, bottom: 88, gap: () => gap, ratio: () => 1, calm: true }
  tiles.lay(root, set)
  return root.spaces
}
/** On the screen, whose top left corner is 0, 0. */
const seen = (l: readonly Space[], W: number, H: number): Rect[] => l.map((s) => ({ x: s.X - s.tile!.hw + W / 2, y: s.Y - s.tile!.hh + H / 2, w: 2 * s.tile!.hw, h: 2 * s.tile!.hh }))

test('tiles: any mix of sizes fits together', () => {
  const roll = dice(11)
  for (const [W, H] of SCREENS) for (const wide of [0, 12]) for (let n = 2; n <= 12; n++) for (let k = 0; k < 12; k++) {
    const parts = mix(n, roll), r = seen(lay(parts, W, H, wide), W, H), gap = wide * Math.min(1, Math.min(W, H) / 470), what = `${W}x${H} ${parts.map((p) => p.size)}`
    // each with half of the space around it: together they are the whole screen, and none is over another
    near(r.reduce((t, q) => t + (q.w + gap) * (q.h + gap), 0), (W - gap) * (H - gap), `${what}: no holes`)
    r.forEach((a, i) => {
      assert.ok(a.x > gap - 0.01 && a.y > gap - 0.01 && a.x + a.w < W - gap + 0.01 && a.y + a.h < H - gap + 0.01, `${what}: on the screen`)
      const near = r.filter((_, j) => j !== i).map((b) => apart(a, b)); assert.ok(near.every((d) => d > gap - 0.01), `${what}: none over another`); assert.ok(Math.min(...near) < gap + 0.01, `${what}: the same space between all`)
    })
    // twice the size is twice the room
    const one = ((r[0]!.w + gap) * (r[0]!.h + gap)) / parts[0]!.size
    r.forEach((q, i) => near(((q.w + gap) * (q.h + gap)) / parts[i]!.size / one, 1, `${what}: in proportion`))
  }
})

test('tiles: after turning the device too', () => {
  const roll = dice(5), tiles = new Tiles()
  for (let k = 0; k < 40; k++) { const parts = mix(7, roll); for (const [W, H] of [[390, 844], [844, 390], [412, 990], [780, 860], [390, 844]] as const) near(seen(lay(parts, W, H, 0, tiles), W, H).reduce((t, q) => t + q.w * q.h, 0), W * H, `${W}x${H}`) }
})

test('tiles: from one to twenty, each can be touched', () => {
  const roll = dice(3)
  for (const [W, H] of SCREENS) for (const gap of [0, 12]) for (let n = 1; n <= 20; n++) for (let k = 0; k < 40; k++) {
    const parts = mix(n, roll); for (const q of seen(lay(parts, W, H, gap), W, H)) assert.ok(Math.min(q.w, q.h) >= 44, `${W}x${H} ${parts.map((p) => p.size)}: ${q.w} x ${q.h}`)
  }
  const [only] = seen(lay([{ id: 'a', size: 1 }], 390, 844, 0), 390, 844); assert.ok(only!.w < 390 && only!.w > 250, 'one alone leaves some room around, or going into it would not be seen')
})

test('tiles: the same order for everybody', () => {
  const roll = dice(9)
  // one after the other in bands, and in each band in piles, on every screen
  for (const [W, H] of SCREENS) for (let k = 0; k < 40; k++) {
    const parts = mix(2 + k % 11, roll), { rects, groups } = pack(parts, W, H), tall = H >= W, at = (r: Rect) => (tall ? [r.y, r.x] : [r.x, r.y]) as [number, number]
    parts.slice(1).forEach((p, i) => {
      const [band, pile] = groups.get(p.id)!, [b, q] = groups.get(parts[i]!.id)!, [u, v] = at(rects[i]!), [x, y] = at(rects[i + 1]!)
      if (band !== b) assert.ok(x > u, 'the next band is after'); else if (pile !== q) assert.ok(y > v, 'the next pile is after'); else assert.ok(x > u && Math.abs(y - v) < 0.01, 'in a pile, one after the other')
    })
  }
  // only what is written of each says where it goes: whoever has the same space, sees the same order, whatever their documents were read in
  const parts = mix(6, roll), a = lay(parts, 390, 844, 0, new Tiles(), (i) => 6 - i); assert.deepEqual([...a].sort(byOrder).map((s) => s.id), ['s5', 's4', 's3', 's2', 's1', 's0'])
  assert.deepEqual([...a].reverse().sort(byOrder).map((s) => s.id), [...a].sort(byOrder).map((s) => s.id))
  const s = (order: number) => ({ order }) as Space
  assert.deepEqual(orders(s(1), s(2), 3), [1.25, 1.5, 1.75]); assert.ok(orders(undefined, s(1), 2).every((v) => v < 1)); assert.ok(orders(s(4), undefined, 2).every((v) => v > 4))
})

/** It has changed place when the middle of it is where another one was, and the other way round. */
const moved = (a: Rect, b: Rect): boolean => { const has = (p: Rect, q: Rect) => { const x = q.x + q.w / 2, y = q.y + q.h / 2; return x >= p.x && x <= p.x + p.w && y >= p.y && y <= p.y + p.h }; return !has(a, b) && !has(b, a) }

test('tiles: few of them move', () => {
  // measured when this was written, on 300 mixes for each screen: the share of the others that change place. Without remembering how they were it would be a third
  const most = { size: 0.012, last: 0.12, between: 0.085, away: 0.085 }, count = { size: [0, 0], last: [0, 0], between: [0, 0], away: [0, 0] }, roll = dice(7)
  for (const [W, H] of SCREENS) for (let k = 0; k < 300; k++) {
    const parts = mix(2 + Math.floor(roll() * 11), roll), was = pack(parts, W, H), i = Math.floor(roll() * parts.length), other = { id: 'new', size: 2 }
    const after = { size: parts.map((p, j) => (j === i ? { ...p, size: p.size === 4 ? 2 : p.size * 2 } : p)), last: [...parts, other], between: [...parts.slice(0, i), other, ...parts.slice(i)], away: parts.filter((_, j) => j !== i) }
    for (const how of Object.keys(after) as (keyof typeof after)[]) {
      const now = pack(after[how], W, H, was.groups), c = count[how]
      after[how].forEach((p, j) => { const o = parts.findIndex((q) => q.id === p.id); if (o < 0 || (how === 'size' && o === i)) return; c[1]!++; if (moved(was.rects[o]!, now.rects[j]!)) c[0]!++ })
    }
  }
  for (const how of Object.keys(most) as (keyof typeof most)[]) { const share = count[how][0]! / count[how][1]!; assert.ok(share <= most[how], `${how}: ${share.toFixed(3)}`) }
})

test('tiles: the one that changes size stays where it was', () => {
  const roll = dice(21); let gone = 0, all = 0
  for (const [W, H] of SCREENS) for (let k = 0; k < 300; k++) {
    const parts = mix(2 + Math.floor(roll() * 11), roll), i = Math.floor(roll() * parts.length); let was: { rects: Rect[]; groups: Groups } = pack(parts, W, H)
    for (const size of SIZES) { const next = parts.map((p, j) => (j === i ? { ...p, size } : p)), now = pack(next, W, H, was.groups); all++; if (moved(was.rects[i]!, now.rects[i]!)) gone++; was = now }
  }
  assert.ok(gone / all < 0.003, `${gone} of ${all}`)
})

test('tiles: going back finds exactly what there was', () => {
  const tiles = new Tiles(), roll = dice(2), at = (l: Space[]) => l.map((s) => [s.id, s.X, s.Y, s.tile!.hw, s.tile!.hh])
  for (let k = 0; k < 60; k++) { const parts = mix(8, roll), before = at(lay(parts, 390, 844, 0, tiles)); lay(parts.slice(1), 390, 844, 0, tiles); lay(parts.map((p) => ({ ...p, size: 4 })), 390, 844, 0, tiles); assert.deepEqual(at(lay(parts, 390, 844, 0, tiles)), before) }
  // tomorrow too: what is kept is how they were grouped
  const parts = mix(9, roll); lay(parts.slice(2), 390, 844, 0, tiles); const today = at(lay(parts, 390, 844, 0, tiles)), again = new Tiles(); again.load(tiles.save()); assert.deepEqual(at(lay(parts, 390, 844, 0, again)), today)
  again.load('{"broken'); again.load('null'); again.load('[["map 0",3]]')
})

test('tiles: only in the space that wants them', () => {
  const W = 390, H = 844, full = Math.max(0.52 * H, 0.45 * W), round = { edge: () => 1, turns: () => [0, 1, 2, 3, 4, 5, 6] }
  const space = (id: string, parent: Space | null, x = 0, y = 0, r = 100): Space => { const s = { id, parent, spaces: [], things: [], ready: true, order: 0, size: 1, seed: 1, x, y, r, X: 0, Y: 0, R: 1, tile: null, bloom: 1, out: round, wear: round } as unknown as Space; parent?.spaces.push(s); return s }
  const make = (only: string) => {
    const root = space('map', null), a = space('a', root, 50, 20, 150), b = space('b', root, 400, 20, 150), a1 = space('a1', a, 0.2, 0, 0.3), a2 = space('a2', a, -0.4, 0, 0.3)
    new Tiles().lay(root, { W, H, full, top: 0, bottom: 0, gap: (s) => (s.id === only ? 0 : null), ratio: () => 1, calm: true })
    return { root, a, b, a1, a2 }
  }
  // tiles in a free map: nobody on the map moves, and those inside are as wide as the screen when one is in it
  const inner = make('a'), px = inner.a.R / full
  assert.deepEqual([inner.a, inner.b].map((s) => [s.X, s.Y, s.R, s.tile]), [[50, 20, 150, null], [400, 20, 150, null]])
  near([inner.a1, inner.a2].reduce((t, s) => t + 4 * s.tile!.hw * s.tile!.hh, 0), W * px * H * px, 'they are the whole screen')
  assert.ok(inner.a.bloom > 1 && inner.b.bloom === 1, 'it grows as it opens, or the corners of its tiles would be out of it')
  assert.ok(inner.a.bloom * full > Math.hypot(W, H) / 2, 'as far as the corners of the screen')
  // free in a map of tiles: inside they are where they were put
  const outer = make('map')
  assert.ok(outer.a.tile && outer.b.tile && !outer.a1.tile && !outer.a2.tile)
  near((outer.a1.X - outer.a.X) / outer.a.R, 0.2, 'x'); near(outer.a1.R / outer.a.R, 0.3, 'size')
})

test('here: whose look and whose shape', () => {
  type T = Parameters<typeof wear>[1]
  const mine = { id: 'mine' } as T, hers = { id: 'hers' } as T, other = { id: 'other' } as T
  const space = (id: string, parent: Space | null, dress: unknown = null): Space => { const s = { id, parent, spaces: [], things: [], brief: null, dress } as unknown as Space; parent?.spaces.push(s); return s }
  const root = space('map', null), a = space('a', root, {}), a1 = space('a1', a), a2 = space('a2', a, {}), a21 = space('a21', a2), b = space('b', root, {}), b1 = space('b1', b), seen = (s: Space): string[] => [s.wear.id, s.out.id]
  wear(root, mine, (k) => ((k as Space).id === 'a' ? hers : (k as Space).id === 'a2' ? other : null)) // the one of b is not wanted, or cannot be read
  assert.deepEqual([root, a, a1, a2, a21, b, b1].map(seen), [['mine', 'mine'], ['hers', 'mine'], ['hers', 'hers'], ['other', 'hers'], ['other', 'other'], ['mine', 'mine'], ['mine', 'mine']])
  // cards: their own, or what is around them, also when that is not the look of the map
  const card = (s: Space, dress: unknown): Thing => { const t = { dress, doc: 'd' } as Thing; s.things.push(t); return t }, own = card(root, {}), plain = card(root, null), inA = card(a, null), ownInA = card(a, {})
  wear(root, mine, (k) => (k === a ? hers : k === own || k === ownInA ? other : null)); assert.deepEqual([own, plain, inA, ownInA].map((t) => t.wear.id), ['other', 'mine', 'hers', 'other'])
})
