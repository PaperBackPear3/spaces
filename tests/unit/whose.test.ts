import assert from 'node:assert/strict'
import { test } from 'node:test'
import './italian.ts'
import { Clock, newId } from '../../src/core/document.ts'
import { Store } from '../../src/core/store.ts'
import { NOBODY, Whose, half, unfinished } from '../../src/core/whose.ts'
import { memory } from '../../src/storage/memory.ts'

const ANNA = 'drive:p-anna', BEA = 'drive:p-bea'
/** A device: what is on it, the notes of the versions, and the files of my map as the storage has written them on it. */
async function device({ note = '', notes = [] as string[], maps = [] as string[], signs = false, start = true } = {}) {
  const near = memory(), s = new Store(near, new Clock('a')), id = newId(), kept = new Map(notes.map((k) => [`spaces.known.${k === 'space' ? id : k}`, 'drive:v1']))
  s.onError = (e) => { throw e }; await s.open('map')
  if (note) s.change(id, 'n', { type: 'note', text: note })
  maps.forEach((by, i) => s.change('map', `at_file${i}`, { type: 'at', doc: 'map', kind: 'doc', by }))
  await s.save(); s.notes = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => void kept.set(k, v), removeItem: (k) => void kept.delete(k) }
  const w = new Whose(s, 'map'); if (start) await w.start(signs)
  return { near, s, w, id, whose: () => near.label!.read() }
}

test('whose: things never connected become of the first account, and then of no other', async () => {
  const { w, whose } = await device({ note: 'mia' }); assert.equal(await whose(), NOBODY); assert.equal(await w.where(), undefined)
  assert.equal(await w.lets(ANNA), true); assert.equal(await whose(), ANNA); assert.equal(await w.where(), 'drive')
  assert.equal(await w.lets(BEA), false); assert.equal(await w.lets('other:p-anna'), false, 'the same name in another storage is another account'); assert.equal(await w.lets(ANNA), true); assert.equal(await whose(), ANNA); assert.equal(await w.known(), true)
})

test('whose: an account with nothing here is still an account: another tab may have something of theirs to save', async () => {
  const { w } = await device(); assert.equal(await w.lets(ANNA), true); assert.equal(await w.lets(BEA), false)
})

test('whose: a device already in use, with any sign of a storage, is not of the first who comes', async () => {
  for (const o of [{ signs: true }, { notes: ['space'] }, { notes: ['map'], maps: ['p-anna', 'p-bea'] }]) {
    const { w } = await device({ note: 'di Anna', ...o }); assert.equal(await w.lets(BEA), false, JSON.stringify(o)); assert.equal(await w.lets(ANNA), false, 'nothing says it is theirs'); assert.equal(await w.known(), false)
  }
})

test('whose: a device already in use is of whoever its map says, and of no other', async () => {
  const { w, whose } = await device({ note: 'di Anna', maps: ['p-anna', 'p-anna'], signs: true })
  assert.equal(await w.known(), true); assert.equal(await w.lets(BEA), false); assert.equal(await w.lets('drive:anna'), false, 'the whole of it, not its end'); assert.equal(await w.lets(ANNA), true); assert.equal(await whose(), ANNA)
})

test('whose: a map that names two people proves nothing for either', async () => {
  const { w } = await device({ note: 'mescolate', maps: ['p-anna', 'p-bea'] }); assert.equal(await w.lets(ANNA), false); assert.equal(await w.lets(BEA), false); assert.equal(await w.known(), false)
})

test('whose: signs left on a device with nothing on it are of nobody', async () => {
  const { w, whose } = await device({ signs: true, notes: ['map'] }); assert.equal(await whose(), NOBODY); assert.equal(await w.lets(BEA), true)
})

test('whose: the app of before connects in another tab without writing it down, and it is noticed', async () => {
  const { s, w, id } = await device({ note: 'mia' }); s.notes!.setItem(`spaces.known.${id}`, 'drive:v1'); assert.equal(await w.lets(BEA), false)
  const other = await device({ note: 'mia' }); other.s.change('map', 'at_f', { type: 'at', doc: 'map', kind: 'doc', by: 'p-anna' }); assert.equal(await other.w.lets(BEA), false); assert.equal(await other.w.lets(ANNA), true)
})

test('whose: a big file or a space of somebody else on the map says nothing of whose the map is', async () => {
  const { s, w } = await device({ note: 'mia', signs: true }); s.change('map', 'at_f', { type: 'at', doc: 'ab12cd34ef56a7b8c9d0', kind: 'doc', by: 'p-bea' }); assert.equal(await w.lets(BEA), false)
})

test('whose: two tabs, two accounts at the same time: only one gets in', async () => {
  const { s, w, near, whose } = await device({ note: 'mia' }), other = new Whose(s, 'map'), read = near.label!.read
  // the second looks before the first has written
  let first = true; (near.label as { read: () => Promise<string | null> }).read = async () => { const now = await read(); if (first) { first = false; assert.equal(await other.lets(ANNA), true) } return now }
  assert.equal(await w.lets(BEA), false); assert.equal(await whose(), ANNA)
})

test('whose: while everything is going away nobody comes in, and it is known what was left halfway', async () => {
  const { s, w, near } = await device({ note: 'mia' }); s.close(); await s.empty(half(NOBODY)); assert.equal(unfinished(await near.label!.read()), NOBODY); assert.equal(await w.lets(ANNA), false)
  assert.equal(unfinished(half(ANNA)), ANNA); assert.equal(unfinished(ANNA), null); assert.equal(unfinished(null), null)
  await near.label!.write(NOBODY, half(NOBODY)); assert.equal(await near.label!.write(ANNA, 'something else'), NOBODY, 'only if it is what one thought'); assert.equal(await w.start(true), undefined); assert.equal(await near.label!.read(), NOBODY, 'written once')
})
