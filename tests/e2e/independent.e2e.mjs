// Spaces are read only when one gets near them, and what breaks stops nothing but itself.
import { test as base, expect } from '@playwright/test'
import { Hands } from './hands.mjs'

const S = '000000001-0000-test', fields = (v) => Object.fromEntries(Object.entries(v).map(([k, x]) => [k, [x, S]]))
const doc = (id, objects) => ({ format: 1, id, objects: Object.fromEntries(Object.entries(objects).map(([k, v]) => [k, fields(v)])) })
const NAMES = ['Uno', 'Due', 'Tre', 'Quattro', 'Cinque', 'Sei', 'Sette', 'Otto', 'Nove']
const nine = () => [
  doc('map', { me: { type: 'me', who: 'test' }, ...Object.fromEntries(NAMES.map((n, i) => [n, { type: 'place', x: (i % 3) * 320, y: Math.floor(i / 3) * 320, r: 140 }])) }),
  ...NAMES.map((n) => doc(n, { [n]: { type: 'space', name: n, color: '#b3def5' }, [`${n}-note`]: { type: 'note', parent: n, x: 0.15, y: 0.2, w: 0.3, z: 5, bg: 1, text: `nota ${n}` } })),
]

const test = base.extend({
  /** Opens the app on these documents. The first visit learns names and colours, the second is the one of every day. */
  visit: async ({ page, hasTouch }, use) => {
    await use(async (docs, visits = 2) => {
      await page.goto('/'); await page.waitForFunction(() => window.spaces)
      await page.evaluate(async (docs) => {
        const db = await new Promise((ok) => { const r = indexedDB.open('spaces'); r.onsuccess = () => ok(r.result) }), t = db.transaction('docs', 'readwrite')
        for (const d of docs) t.objectStore('docs').put({ doc: d, v: 1 }, d.id)
        await new Promise((ok) => { t.oncomplete = ok }); db.close()
      }, docs)
      const hands = new Hands(page, await page.context().newCDPSession(page), !!hasTouch)
      for (let i = 0; i < visits; i++) { await page.reload(); await hands.settle(); await page.waitForTimeout(150) }
      return hands
    })
  },
})
const names = async (hands) => (await hands.state()).spaces.map((s) => s.name)

test('spaces: opening the map reads none of them, going in reads that one', async ({ visit }) => {
  const hands = await visit(nine()), s = await hands.state()
  expect(s.read).toEqual(['map']); expect(s.spaces.map((k) => k.name)).toEqual(NAMES)
  await hands.tap(await hands.space('Cinque'))
  await expect.poll(async () => (await hands.thing('nota Cinque'))?.in).toBe('Cinque')
  expect((await hands.state()).read.sort()).toEqual(['Cinque', 'map'])
})

test('spaces: dropping something on one not read yet keeps what was inside', async ({ visit, page }) => {
  const hands = await visit(nine())
  await hands.tap(await hands.space('Cinque')); await expect.poll(() => hands.thing('nota Cinque')).toBeDefined()
  await hands.tap(await hands.thing('nota Cinque')); await page.evaluate(() => document.getElementById('exit').click()); await hands.settle()
  await hands.tap(await hands.space('Uno'))
  await expect.poll(async () => (await hands.state()).items.filter((i) => i.in === 'Uno').map((i) => i.text).sort()).toEqual(['nota Cinque', 'nota Uno'])
  await page.evaluate(() => window.spaces.flush()); await page.reload(); await hands.settle(); await hands.tap(await hands.space('Uno'))
  await expect.poll(async () => (await hands.state()).items.filter((i) => i.in === 'Uno').length).toBe(2)
})

test('failures: a space that cannot be read leaves the others working', async ({ visit, page }) => {
  const docs = nine(); docs[1] = { format: 1, id: 'Uno', objects: { Uno: 'rovinato' } }
  const hands = await visit(docs)
  expect((await names(hands)).length).toBe(9)
  await expect(page.locator('#toast')).toContainText('Il resto funziona')
  await hands.tap(await hands.space('Cinque')); await expect.poll(async () => (await hands.thing('nota Cinque'))?.in).toBe('Cinque')
  await hands.hold(await hands.emptySpot()); expect((await hands.state()).here).toMatch(/da nominare$/)
})

test('failures: a thing that cannot be drawn is still there, and the rest is drawn', async ({ visit, page }) => {
  const docs = nine(); docs[5].objects['bad'] = fields({ type: 'drawing', parent: 'Cinque', x: -0.2, y: -0.1, w: 0.3, z: 1, strokes: [null] })
  const hands = await visit(docs)
  await hands.tap(await hands.space('Cinque')); await expect.poll(() => hands.thing('nota Cinque')).toBeDefined()
  // the colour of the note, drawn after the broken thing: near its bottom right corner, where there is no text
  const colour = async () => { const n = await hands.thing('nota Cinque'); return page.evaluate(({ x, y }) => { const c = document.getElementById('map'), k = c.width / innerWidth; return [...c.getContext('2d').getImageData(x * k, y * k, 1, 1).data.slice(0, 3)] }, { x: n.x + n.w * 0.46, y: n.y + n.h * 0.44 }) }
  await expect.poll(colour).toEqual([255, 239, 184])
  await hands.tap(await hands.thing('contenuto rovinato')); await hands.tap(hands.button('Elimina'))
  expect(await hands.thing('contenuto rovinato')).toBeUndefined()
})

test('failures: without storage on the device the app still works, and says so', async ({ page, hasTouch }) => {
  await page.addInitScript(() => { indexedDB.open = () => { throw new Error('not here') } })
  await page.goto('/')
  const hands = new Hands(page, await page.context().newCDPSession(page), !!hasTouch); await hands.settle()
  await expect(page.locator('#toast')).toContainText('non posso salvare')
  await hands.hold(await hands.emptySpot()); expect((await hands.state()).here).toBe('da nominare')
})

test('spaces: one deleted before being read comes back whole', async ({ visit, page }) => {
  const hands = await visit(nine())
  await hands.hold(await hands.space('Uno')); await hands.tap(page.locator('#deleteSpace')); expect(await names(hands)).not.toContain('Uno')
  await hands.tap(hands.button('Annulla')); expect(await names(hands)).toContain('Uno')
  await page.evaluate(() => window.spaces.flush()); await page.reload(); await hands.settle(); await hands.tap(await hands.space('Uno'))
  await expect.poll(async () => (await hands.thing('nota Uno'))?.in).toBe('Uno')
})
