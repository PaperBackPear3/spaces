import assert from 'node:assert/strict'
import test from 'node:test'
import { Clock, merge, newDoc, read, write } from '../../src/core/document.ts'
import { noteColor } from '../../src/content/basic.ts'
import cutouts from '../../src/themes/cutouts.ts'
import { themeOf } from '../../src/themes/engine.ts'
import { deepen, lighten } from '../../src/themes/grain.ts'
import { CRAYONS, FILLS, SHEETS } from '../../src/themes/ingredients.ts'
import pastel from '../../src/themes/pastel.ts'

const looks = { pastel, cutouts }
const light = (h: string): number => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)) as [number, number, number]; return 0.2126 * r + 0.7152 * g + 0.0722 * b }
const contrast = (a: string, b: string): number => { const [x, y] = [light(a), light(b)]; return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05) }

test('looks: words can be read in every look', () => {
  for (const [name, recipe] of Object.entries(looks)) {
    const t = themeOf(recipe), { ink, muted, paper } = t.palette, { base, deep } = FILLS[recipe.fill as keyof typeof FILLS]
    const on = (what: string, ground: string, letters = ink) => assert.ok(contrast(letters, ground) >= 4.5, `${name}, ${what}: ${letters} on ${ground} is ${contrast(letters, ground).toFixed(2)}`)
    on('small words on paper', paper, muted)
    for (const s of SHEETS) on('sheet', t.tint(s))
    for (const c of CRAYONS) {
      on('a space', lighten(t.tint(c), base)); on('where the colour is heaviest', deepen(t.tint(c), deep)); on('behind a name', t.halo(c))
      on('a note', noteColor({ id: 'n', type: 'note', color: c }, t))
    }
    for (const bg of [0, 1, 2, 3, 99]) on('an old note', noteColor({ id: 'n', type: 'note', bg }, t))
  }
})

test('looks: a broken recipe becomes pastel, value by value', () => {
  const usual = themeOf(pastel)
  for (const bad of [undefined, null, 'cutouts', 7, [], {}, { shape: 'constructor', fill: '__proto__', edge: 3, palette: ['tempera'], letters: null }]) assert.equal(themeOf(bad), usual)
  const mixed = themeOf({ ...cutouts, shape: 'from the future', extra: { a: 1 } })
  assert.equal(mixed.edge(1, 2), usual.edge(1, 2)); assert.equal(mixed.palette.ink, themeOf(cutouts).palette.ink); assert.equal(mixed.titleFont, themeOf(cutouts).titleFont)
  assert.equal(themeOf({ ...cutouts }), themeOf(cutouts), 'the same recipe is the same look, whoever wrote it')
})

test('looks: an older version leaves the new fields alone', () => {
  const mine = newDoc('map'), now = new Clock('new', () => 1000), old = new Clock('old', () => 2000)
  write(mine, now, 'me', { type: 'me', name: 'Ada', theme: { ...cutouts } })
  // the older one reads the document, changes what it knows and gives it back
  const there = JSON.parse(JSON.stringify(mine)); write(there, old, 'me', { name: 'Ada B.' })
  merge(mine, there)
  assert.equal(read(mine, 'me')?.['name'], 'Ada B.'); assert.equal(themeOf(read(mine, 'me')?.['theme']), themeOf(cutouts))
})
