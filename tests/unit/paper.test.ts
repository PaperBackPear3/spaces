import assert from 'node:assert/strict'
import test from 'node:test'
import { note } from '../../src/content/basic.ts'
import { wrap } from '../../src/content/paper.ts'
import type { Env } from '../../src/ports/content.ts'

/** A canvas that only measures and writes down: with `optical`, letters are a quarter wider when they are small, as those of some devices are. */
const canvas = (optical = false) => {
  const said: string[] = [], px = (f: string): number => Number(/([\d.]+)px/.exec(f)![1]), wide = (s: string, p: number): number => s.length * p * (optical && p < 100 ? 0.52 : 0.42)
  const c = new Proxy({ font: '' } as Record<string, unknown>, { get: (o, k) => (k === 'measureText' ? (s: string) => ({ width: wide(s, px(String(o['font']))) }) : k === 'fillText' ? (s: string) => said.push(s) : k in o ? o[k as string] : () => undefined), set: (o, k, v) => { o[k as string] = v; return true } })
  return { c: c as unknown as CanvasRenderingContext2D, said, wide }
}
const env = (textFont: string): Env => ({ theme: { textFont, palette: { ink: '#000', paper: '#fff' }, card: { round: 0, shadow: '#000' }, tint: (s: string) => s } }) as unknown as Env

test('paper: with letters that are wider when small, what is written stays inside', () => {
  const { c, wide } = canvas(true), size = 0.105, width = 0.82, text = 'la spiaggia giusta'
  for (const line of wrap(c, env('ui-serif,Georgia'), text, size, width, 14)) for (const w of [110, 160, 260]) assert.ok(wide(line, w * size) <= w * width + 0.01, `${line}, ${w}`)
})

test('paper: a word too long is broken, but a full stop is never left by itself', () => {
  const { c } = canvas(); for (let n = 8; n < 40; n++) for (const l of wrap(c, env('Figtree'), 'x'.repeat(n) + '.', 0.1, 0.45, 14)) assert.ok(l.length > 1, `${n}: ${l}`)
})

test('paper: a word as long as a book costs as much as a few lines', () => {
  let letters = 0
  const c = { font: '', measureText: (s: string) => { letters += s.length; return { width: s.length * 42 } } } as unknown as CanvasRenderingContext2D
  const out = wrap(c, env('Figtree'), 'a'.repeat(40_000), 0.105, 0.82, 14)
  assert.equal(out.length, 14); assert.equal(out[0], 'a'.repeat(19)); assert.ok(out[13]!.endsWith('…'))
  assert.ok(letters < 20_000, `${letters} letters measured`)
  letters = 0; wrap(c, env('Figtree'), '\n'.repeat(40_000) + 'a'.repeat(40_000), 0.105, 0.82, 14); assert.ok(letters < 20_000, `${letters} letters measured below many empty lines`)
})

test('paper: a family of emoji that fits is not cut, though half of it would be wider', () => {
  const family = '👨\u200d👩\u200d👧', c = { font: '', measureText: (s: string) => ({ width: 100 * (s.replaceAll(family, 'x').replace(/\u200d/g, '').match(/./gu)?.length ?? 0) }) } as unknown as CanvasRenderingContext2D
  assert.equal(wrap(c, env('Figtree'), 'abcdefg' + family + 'hij', 0.1, 0.8, 14)[0], 'abcdefg' + family)
})

test('paper: from outside one reads whole words', () => {
  for (const text of ['Fotografie, tante', 'Fotografie, tante altre parole', 'Il resto è contorno']) {
    const { c, said } = canvas(); note.glimpse!(c, { type: 'note', text } as never, 100, env('Figtree'))
    assert.ok(said.length); assert.ok(said.every((l) => !/^\S+…$/.test(l) || text.split(' ').includes(l.slice(0, -1))), said.join('|'))
  }
})
