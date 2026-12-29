import assert from 'node:assert/strict'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'
import type { Reader } from '../../src/ports/viewer.ts'
import archive from '../../src/readers/archive.ts'
import document from '../../src/readers/document.ts'
import drawing from '../../src/readers/drawing.ts'
import { inside } from '../../src/readers/inside.ts'
import markdown from '../../src/readers/markdown.ts'
import { audio, video } from '../../src/readers/media.ts'
import pdf from '../../src/readers/pdf.ts'
import photo from '../../src/readers/photo.ts'
import sheet from '../../src/readers/sheet.ts'
import text from '../../src/readers/text.ts'

test('readers: each one is whole when sent as text', () => {
  for (const [name, r] of Object.entries<Reader>({ drawing, audio, video, text, pdf, photo, document, sheet, markdown, archive })) {
    const skill = runInNewContext(`(${r.skill})()`) as Record<string, unknown>
    assert.equal(typeof skill['show'], 'function', name)
    if (r.draws) assert.equal(typeof skill['cover'], 'function', name)
  }
})

test('readers: what goes in the page of the room does not close its own script', () => assert.ok(!/<\/script|<!--/i.test(String(inside))))
