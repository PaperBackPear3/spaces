import assert from 'node:assert/strict'
import { test } from 'node:test'
import './italian.ts'
import { gameCard } from '../../src/content/game-card.ts'
import { Clock, merge, newDoc, read, write, type Json, type Obj } from '../../src/core/document.ts'
import { Registry } from '../../src/core/registry.ts'
import tictactoe from '../../src/games/tictactoe.ts'
import type { Env } from '../../src/ports/content.ts'
import type { Game } from '../../src/ports/game.ts'

const games = new Registry<Game>('games'); games.add({ id: 'tictactoe', load: async () => tictactoe as unknown as Game }); await games.get('tictactoe')

/** Somebody at the board: they touch a cell, and what is written goes in their own copy. */
function player(ids: [string, ...string[]], people: () => number | undefined, d = newDoc('s'), author = ids[0]) {
  const clock = new Clock(author), card = gameCard(games, () => {}, people); let told = ''
  const env = { me: ids.at(-1), mine: () => ids, playing: () => false, play() {}, change(id: string, f: Record<string, Json>) { write(d, clock, id, f) }, notify(t: string) { told = t } } as unknown as Env
  return { d, start() { write(d, clock, 'g', { type: 'game', game: 'tictactoe' }) }, get o() { return read(d, 'g') as Obj }, get moves() { return Object.keys(this.o).filter((k) => /^m\d+_/.test(k)).length },
    /** True when the move was taken. */
    play(i: number) { const n = this.moves; told = ''; card.tap!(this.o, 0.06 + (0.88 * (i % 3 + 0.5)) / 3, 0.06 + (0.88 * (Math.floor(i / 3) + 0.5)) / 3, env); return this.moves === n + 1 },
    again() { card.choices!(this.o, env).at(-1)!.act!() }, get told() { return told } }
}
const both = (a: { d: ReturnType<typeof newDoc> }, b: { d: ReturnType<typeof newDoc> }): void => { merge(a.d, structuredClone(b.d)); merge(b.d, structuredClone(a.d)) }

test('two people play in turn, also when the app of both calls them the same way', () => {
  // the map of one was copied into the account of the other: only what the storage calls them is different
  const a = player(['p-anna', 'same'], () => 2), b = player(['p-bea', 'same'], () => 2); a.start(); both(a, b)
  assert.ok(a.play(0)); assert.ok(!a.play(1)); assert.match(a.told, /altra persona/); both(a, b)
  assert.ok(b.play(4)); assert.ok(!b.play(5)); both(a, b); assert.ok(a.play(1)); both(a, b); assert.ok(b.play(8)); both(a, b); assert.ok(a.play(2))
})

test('a match begun when I was known by another name goes on', () => {
  const a = player(['old-anna'], () => 2), b = player(['old-bea'], () => 2); a.start(); both(a, b); a.play(0); both(a, b); b.play(4); both(a, b)
  const now = player(['p-anna', 'old-anna'], () => 2, a.d, 'x'), her = player(['p-bea', 'old-bea'], () => 2, b.d, 'y')
  assert.ok(!her.play(5)); assert.ok(now.play(1)); both(now, her); assert.ok(!now.play(7)); assert.ok(her.play(5))
})

test('both start at the same moment: one move stays, and the match goes on', () => {
  const a = player(['a'], () => 2), b = player(['b'], () => 2); a.start(); both(a, b); assert.ok(a.play(0)); assert.ok(b.play(8)); both(a, b)
  assert.deepEqual(a.o, b.o); assert.equal(a.moves, 1)
  const [first, second] = a.o['s0_0'] === 'a' ? [a, b] : [b, a]; assert.ok(!first.play(4)); assert.ok(second.play(4)); both(a, b); assert.ok(first.play(1))
})

test('both want another match at the same moment: it is one, and anybody starts', () => {
  const a = player(['a'], () => 2), b = player(['b'], () => 2); a.start(); both(a, b); a.play(0); both(a, b); b.play(4); both(a, b); a.again(); b.again(); both(a, b)
  assert.equal(a.o['match'], 1); assert.ok(b.play(0)); both(a, b); assert.ok(!b.play(1)); assert.ok(a.play(1))
})

test('alone the phone is passed around; not knowing who is here, nobody plays for somebody else', () => {
  const a = player(['a'], () => 1); a.start(); assert.ok(a.play(0)); assert.ok(a.play(1)); assert.equal(a.o['s0_0'], undefined)
  let people: number | undefined = 2; const c = player(['c'], () => people), d = player(['d'], () => 2); c.start(); both(c, d); assert.ok(c.play(0))
  people = undefined; assert.ok(!c.play(1), 'without a network the seat of the other is still theirs'); both(c, d); assert.ok(d.play(1)); both(c, d); assert.ok(c.play(2), 'and mine is mine')
})

test('a match already stuck between two accounts with the same map: another one, and it goes', () => {
  const a = player(['p-anna', 'same'], () => 2), b = player(['p-bea', 'same'], () => 2); a.start(); write(a.d, new Clock('old'), 'g', { m0_0: 0, s0_0: 'same' }); both(a, b)
  assert.ok(!a.play(1)); assert.ok(!b.play(1)); b.again(); both(a, b); assert.ok(b.play(4)); both(a, b); assert.ok(!b.play(0)); assert.ok(a.play(0))
})
