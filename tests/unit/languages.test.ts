import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { choose } from '../../src/core/words.ts'
import en from '../../src/languages/en.ts'
import it from '../../src/languages/it.ts'
import type { Language } from '../../src/ports/language.ts'

// that no text is missing is checked by the compiler: here is what it cannot see
const LANGUAGES: Language[] = [it, en]
const page = readFileSync(new URL('../../index.html', import.meta.url), 'utf8')

for (const l of LANGUAGES) {
  test(`${l.id}: every text the page asks for is there, and none is empty`, () => {
    const asked = [...page.matchAll(/\sdata-(?:text|label|title|hint)="([^"]*)"/g)].map((m) => m[1]!)
    assert.ok(asked.length > 20)
    for (const k of asked) assert.equal(typeof (l.words as unknown as Record<string, unknown>)[k], 'string', k)
    for (const [k, v] of Object.entries(l.words)) if (typeof v === 'string') assert.ok(v.trim(), k)
    // each button of a look says something of its own, also from one row to the next
    const names = [...Object.values(l.words.ingredients).flatMap((p) => Object.values(p)), l.words.pastel, l.words.cutouts, l.words.myLook, l.words.changeIt, l.words.anyLook]
    assert.ok(names.every((n) => n.trim())); assert.equal(new Set(names).size, names.length)
  })

  test(`${l.id}: texts with something inside do show it`, () => {
    const w = l.words
    for (const f of [w.leaveSpace, w.movedInto, w.cannotOpen, w.connectTo, w.savedAlsoOn, w.unknownThing, w.mapPictures, w.spaceFile]) assert.match(f('Orto'), /Orto/)
    for (const f of [w.color, w.crayon, w.sheet, w.myColor, w.seeAll]) assert.match(f(7), /7/)
    assert.ok(w.cannotOpen('').trim())
    assert.match(w.calendarBest('May', 1, [5]), /May.*5/); assert.match(w.calendarBest('May', 3, [5, 9]), /3.*5, 9/)
  })

  test(`${l.id}: the example map has the same things in every language`, async () => {
    const shape = (x: unknown): unknown => (typeof x === 'string' ? 'text' : Array.isArray(x) ? x.map(shape) : Object.fromEntries(Object.entries(x as object).map(([k, v]) => [k, shape(v)])))
    assert.deepEqual(shape(await l.example()), shape(await it.example()))
  })
}

test('the page has no words of its own', () => {
  const body = page.slice(page.indexOf('<body>')).replace(/<[^>]*>/g, '').trim()
  assert.equal(body, '')
  assert.deepEqual(page.match(/\s(aria-label|title|placeholder)="/g), null)
})

test('the language is the first one wanted that exists, whatever the country', () => {
  const all = ['it', 'en']
  assert.equal(choose(['it-CH', 'en'], all, 'en'), 'it')
  assert.equal(choose(['fr-FR', 'EN-gb', 'it'], all, 'it'), 'en')
  assert.equal(choose(['fr', 'ita'], all, 'en'), 'en')
  assert.equal(choose([], all, 'en'), 'en')
})
