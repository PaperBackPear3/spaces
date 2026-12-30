import assert from 'node:assert/strict'
import { test } from 'node:test'
import { arriving } from '../../src/content/arriving.ts'
import { linesOf } from '../../src/content/lines.ts'
import type { Obj } from '../../src/core/document.ts'
import './italian.ts'

const lines = (h: string) => { const o = arriving(h); return linesOf({ id: 'l', ...o } as unknown as Obj) }

test('arriving: a title with lines is a list, alone it is a note', () => {
  const o = arriving('#add=Prove&line=la+prima&line=la%20seconda')!; assert.equal(o['type'], 'todo'); assert.equal(o['title'], 'Prove')
  const l = lines('#add=Prove&line=la+prima&line=la%20seconda'); assert.deepEqual(l.map((k) => [k.text, k.todo, k.done]), [['la prima', true, null], ['la seconda', true, null]])
  assert.deepEqual(arriving('#add=ciao%0Acome+va'), { type: 'note', text: 'ciao\ncome va' })
})
test('arriving: the other links are not for here, and an empty one brings nothing', () => {
  for (const h of ['', '#', '#settings', '#look=drive.a.b', '#invite=x', '#line=sola', '#add=', '#add=%20&line=%20']) assert.equal(arriving(h), null, h)
})
test('arriving: whatever is in it stays text, and within limits', () => {
  const o = arriving(`#add=${'t'.repeat(999)}&${Array.from({ length: 900 }, () => `line=${'x'.repeat(2000)}`).join('&')}&type=space&parent=map&url=https://example.com`)!
  assert.equal(String(o['title']).length, 60); assert.equal(o['type'], 'todo'); assert.ok(!('parent' in o) && !('url' in o))
  const l = linesOf({ id: 'l', ...o } as unknown as Obj); assert.equal(l.length, 200); assert.ok(l.every((k) => k.text.length === 500))
  assert.deepEqual(arriving('#add=https://example.com'), { type: 'note', text: 'https://example.com' }) // not a link: its preview would ask that site
  assert.doesNotThrow(() => arriving('#add=%E0%A4%A&line=%'))
})
