import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as fflate from 'fflate'
import { plain } from '../../src/readers/plain.ts'
import { unpack } from '../../src/readers/unpack.ts'

Object.assign(globalThis, { fflate })
const pack = (files: Record<string, string | Uint8Array>): ArrayBuffer => fflate.zipSync(Object.fromEntries(Object.entries(files).map(([n, v]) => [n, typeof v === 'string' ? fflate.strToU8(v) : v]))).slice().buffer
const names = (b: Uint8Array) => Object.keys(fflate.unzipSync(b)).sort()

test('unpack: what is needed to look at a document, already unpacked', () => {
  const b = unpack(pack({ 'word/document.xml': '<a/>', 'word/vbaProject.bin': 'x', 'word/embeddings/a.xlsx': 'x', 'word/activeX/a.bin': 'x', 'xl/worksheets/sheet1.bin': 'data', 'word/media/i.png': 'x' }))
  assert.deepEqual(names(b), ['word/document.xml', 'word/media/i.png', 'xl/worksheets/sheet1.bin'])
  // nothing is compressed: what is in there is as big as it looks
  let packed = 0; fflate.unzipSync(b, { filter: (e) => { packed += e.compression; return false } }); assert.equal(packed, 0)
})

test('unpack: too much, or too many, is refused before it is unpacked', () => {
  const start = performance.now()
  const all: Record<string, string | Uint8Array>[] = [{ 'a.xml': new Uint8Array(31e6) }, { 'a.png': new Uint8Array(121e6) }, Object.fromEntries(Array.from({ length: 5001 }, (_, i) => [`${i}.png`, 'x']))]
  for (const files of all) assert.throws(() => unpack(pack(files)), /too big/)
  assert.ok(performance.now() - start < 8000)
})

test('unpack: lying about the size gives no more than what was said', () => {
  const b = new Uint8Array(pack({ 'a.png': new Uint8Array(50e6) })), v = new DataView(b.buffer)
  for (let i = 0; i < b.length - 30; i++) { const m = v.getUint32(i, true); if (m === 0x04034b50) v.setUint32(i + 22, 1000, true); if (m === 0x02014b50) v.setUint32(i + 24, 1000, true) }
  let out: Uint8Array | null = null
  try { out = unpack(b.buffer) } catch { /* refused: better still */ }
  if (out) assert.ok(out.length < 2000, String(out.length))
})

test('unpack: words that multiply are refused, however they are written', () => {
  const doc = '<?xml version="1.0"?><!DOCTYPE a [<!ENTITY b "c">]><a>&b;</a>', wide = new Uint8Array(new Uint16Array([0xfeff, ...[...doc].map((c) => c.charCodeAt(0))]).buffer)
  for (const x of [doc, wide]) assert.throws(() => unpack(pack({ 'word/document.xml': x })), /not one of these/)
})

test('libraries: a module becomes a plain script', () => {
  const g = globalThis as unknown as { made?: { a: number; Bee: number; at: string } }
  ;(0, eval)(plain('const a=1,b=2,u=import.meta.url;export{a,b as Bee,u as at};\n', 'made'))
  assert.deepEqual({ ...g.made }, { a: 1, Bee: 2, at: '' }); assert.throws(() => plain('const a=1', 'x'))
})
