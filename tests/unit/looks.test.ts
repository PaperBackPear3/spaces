import assert from 'node:assert/strict'
import test from 'node:test'
import { Clock, merge, newDoc, read, write } from '../../src/core/document.ts'
import { noteColor } from '../../src/content/basic.ts'
import cutouts from '../../src/themes/cutouts.ts'
import { looks as engine, themeOf } from '../../src/themes/engine.ts'
import { deepen, lighten } from '../../src/themes/color.ts'
import { shapeOf } from '../../src/themes/hand.ts'
import { CRAYONS, depth, FILLS, heaviest, PALETTES, SHEETS } from '../../src/themes/ingredients.ts'
import mosaic from '../../src/themes/mosaic.ts'
import notebook from '../../src/themes/notebook.ts'
import pastel from '../../src/themes/pastel.ts'
import { colorsFrom } from '../../src/themes/photo.ts'
import type { Recipe } from '../../src/ports/theme.ts'

const looks = { pastel, cutouts }, all = { ...looks, mosaic, notebook }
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
  const { layout, ...before } = cutouts; assert.equal(themeOf(before), themeOf(cutouts), `a look saved before the tiles is ${layout}`); assert.equal(themeOf({ ...pastel, layout: 'piled' }).tiles, null)
  const { closed, ...older } = pastel; assert.equal(themeOf(older), usual, `one saved before spaces could be seen into shows only the ${closed}`)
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

/** Every colour a word can be on, in that look: the ground of a space, its heaviest stroke, the glow, a note, the sheet, the paper of the cards. */
function read4(recipe: Recipe): void {
  const t = themeOf(recipe), { ink, muted, paper } = t.palette, f = FILLS[recipe.fill], on = (what: string, ground: string, letters = ink) => assert.ok(contrast(letters, ground) >= 4.5, `${t.id}, ${what}: ${letters} on ${ground} is ${contrast(letters, ground).toFixed(2)}`)
  on('small words on paper', paper, muted); on('words on paper', paper)
  for (const s of SHEETS) on('sheet', t.tint(s))
  for (const c of CRAYONS) { const k = t.tint(c); on('a space', lighten(k, f.base)); on('its heaviest stroke', heaviest(k, f, depth(k, f, ink))); on('behind a name', t.halo(c)); on('a note', noteColor({ id: 'n', type: 'note', color: c }, t)) }
}

test('looks: words can be read on the colours that are drawn, tiles too', () => { for (const recipe of Object.values(all)) read4(recipe) })

test('recipe: the dice only throws what can be read', () => {
  let look: Recipe = pastel; const seen = new Set<string>()
  for (let i = 0; i < 3000; i++) { const next = engine.random(look); assert.notEqual(themeOf(next), themeOf(look), 'never the same twice in a row'); assert.equal(next.layout === 'free', next.shape !== 'square', 'only squares fit one against the other'); read4(next); seen.add(themeOf(next).id); look = next }
  assert.ok(seen.size > 500, `${seen.size} different ones`)
  // by hand one can also put together what the dice never would
  for (const fill of engine.parts.fill) for (const palette of Object.keys(PALETTES)) read4({ ...pastel, fill, palette: palette as Recipe['palette'] })
})

test('recipe: whatever the picture, words can be read', () => {
  let q = 9; const rnd = () => (q = (q * 16807) % 2147483647) / 2147483647
  const flat = (r: number, g: number, b: number) => () => [r, g, b], pictures = [flat(0, 0, 0), flat(255, 255, 255), flat(20, 0, 90), flat(255, 255, 0), flat(90, 0, 0), () => [rnd() * 255, rnd() * 255, rnd() * 255], () => [rnd() * 40, rnd() * 40, 60 + rnd() * 40], () => (rnd() < 0.5 ? [10, 60, 20] : [250, 120, 0])]
  for (const pixel of pictures) {
    const d = new Uint8ClampedArray(48 * 48 * 4).fill(255); for (let i = 0; i < d.length; i += 4) d.set(pixel(), i)
    const colors = colorsFrom(d); assert.ok(new Set(colors.crayons).size > 5, 'ten crayons that can be told apart')
    for (const fill of engine.parts.fill) { const r = { ...pastel, fill, palette: 'photo', colors } as Recipe; assert.equal(engine.read(r).palette, 'photo', 'what the photo gives is accepted when it comes back'); read4(r) }
  }
})

test('recipe: a broken drawing or palette becomes pastel', () => {
  const usual = themeOf(pastel), radii = shapeOf(Array.from({ length: 40 }, (_, i) => [Math.cos(i / 6.4) * 80, Math.sin(i / 6.4) * 60]))!, colors = colorsFrom(new Uint8ClampedArray(48 * 48 * 4).fill(120))
  assert.notEqual(themeOf({ ...pastel, shape: 'mine', radii }), usual); assert.notEqual(themeOf({ ...pastel, palette: 'photo', colors }), usual)
  for (const bad of [undefined, 'x', [], radii.slice(1), radii.map(() => 9), radii.map(() => NaN), radii.map(String), { length: 72 }]) assert.equal(themeOf({ ...pastel, shape: 'mine', radii: bad }), usual)
  for (const bad of [undefined, 7, {}, { ...colors, crayons: colors.crayons.slice(1) }, { ...colors, ink: 'red' }, { ...colors, sheet: 'url(https://example.com)' }, { ...colors, ink: '#ffffff' }, { ...colors, crayons: colors.crayons.map(() => '#101010') }]) assert.equal(themeOf({ ...pastel, palette: 'photo', colors: bad }), usual)
  // one part wrong does not take the others away
  assert.equal(themeOf({ ...cutouts, shape: 'mine', radii: [1] }).palette.ink, themeOf(cutouts).palette.ink)
})
