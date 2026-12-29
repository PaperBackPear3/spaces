import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ending, kindOf } from '../../src/core/kinds.ts'

test('kinds: from the name, whatever its letters', () => {
  for (const [name, kind] of [['canzone.mp3', 'audio'], ['Mare.MP4', 'video'], ['logo.svg', 'drawing'], ['lista.txt', 'text'], ['pagina.html', 'text'], ['dati.v2.json', 'text'], ['README', 'text'], ['.gitignore', 'text'], ['Libro.PDF', 'pdf'], ['IMG_1.HEIC', 'photo'], ['lettera.docx', 'document'], ['spese.xlsx', 'sheet'], ['vecchio.xls', 'sheet'], ['lista.csv', 'sheet'], ['leggimi.md', 'markdown'], ['cose.zip', 'archive']] as const) assert.equal(kindOf(name), kind, name)
})

test('kinds: what is not known is only downloaded', () => {
  // names come from other people too: those of what every object has are names like any other
  for (const name of ['lezione.pptx', 'lettera.doc', 'archivio.rar', 'senza', '', 'punto.', 'mp3', 'a.constructor', '__proto__', 'finto.txt.exe', 'cartella.txt/x']) assert.equal(kindOf(name), undefined, name)
})

test('kinds: the end of a name is short', () => {
  assert.equal(ending('Lezione.PPTX'), 'pptx'); assert.equal(ending('una frase. e poi altro'), ''); assert.equal(ending('x.unafinelunghissima'), '')
})
