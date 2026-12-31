// Spaces are read only when one gets near them, and what breaks stops nothing but itself.
import { Hands } from './hands.mjs'
import { doc, expect, fields, NAMES, nine, test } from './saved.mjs'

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
  await hands.drag(await hands.thing('nota Cinque'), [{ x: 80, y: 38, wait: 1700 }, () => hands.space('Due')])
  await expect.poll(async () => (await hands.state()).items.filter((i) => i.in === 'Due').map((i) => i.text).sort()).toEqual(['nota Cinque', 'nota Due'])
  await page.evaluate(() => window.spaces.flush()); await page.reload(); await hands.settle(); await hands.tap(await hands.space('Due'))
  await expect.poll(async () => (await hands.state()).items.filter((i) => i.in === 'Due').length).toBe(2)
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
  await hands.tap(await hands.thing('contenuto danneggiato')); await hands.tap(hands.button('Elimina'))
  expect(await hands.thing('contenuto danneggiato')).toBeUndefined()
})

test('failures: a note of 40,000 letters without a space opens like any other', async ({ visit, page }) => {
  const docs = nine(), text = 'a'.repeat(40_000); docs[5].objects['Cinque-note'] = fields({ type: 'note', parent: 'Cinque', x: 0.15, y: 0.2, w: 0.3, z: 5, bg: 1, text })
  // the longest the page has been stuck, whatever the pace of this computer: it was over twenty seconds
  await page.addInitScript(() => { window.__stuck = 0; let last = performance.now(); setInterval(() => { const t = performance.now(); window.__stuck = Math.max(window.__stuck, t - last); last = t }, 20) })
  const hands = await visit(docs)
  await hands.tap(await hands.space('Cinque')); await expect.poll(async () => (await hands.thing(text))?.in).toBe('Cinque')
  await hands.twice(await hands.thing(text)); await expect(page.locator('textarea:visible')).toHaveValue(text)
  await page.keyboard.press('Escape'); await hands.settle()
  expect(await page.evaluate(() => window.__stuck)).toBeLessThan(2000)
})

test('failures: without storage on the device the app still works, and says so', async ({ page, hasTouch }) => {
  await page.addInitScript(() => { indexedDB.open = () => { throw new Error('not here') } })
  await page.goto('/')
  const hands = new Hands(page, await page.context().newCDPSession(page), !!hasTouch); await hands.settle()
  await expect(page.locator('#toast')).toContainText('non posso salvare')
  await hands.hold(await hands.emptySpot()); expect((await hands.state()).here).toBe('da nominare')
})

test('spaces: one brought back before being read has its name at once', async ({ visit, page }) => {
  // a device that takes its time
  await page.addInitScript(() => { const get = IDBObjectStore.prototype.get; IDBObjectStore.prototype.get = function (k) { const r = get.call(this, k); if (window.__slow) { let done = null; Object.defineProperty(r, 'onsuccess', { set(f) { done = f } }); r.addEventListener('success', (e) => setTimeout(() => done?.call(r, e), 1500)) } return r } })
  const hands = await visit(nine()); await page.evaluate(() => { window.__slow = true }); await hands.hold(await hands.space('Uno')); await hands.tap(hands.button('Elimina')); await hands.tap(hands.button('Annulla')); expect((await hands.state()).read).not.toContain('Uno'); expect(await names(hands)).toContain('Uno')
})

test('spaces: one deleted before being read comes back whole', async ({ visit, page }) => {
  const hands = await visit(nine())
  await hands.hold(await hands.space('Uno')); await hands.tap(hands.button('Elimina')); expect(await names(hands)).not.toContain('Uno')
  await hands.tap(hands.button('Annulla')); expect(await names(hands)).toContain('Uno')
  await page.evaluate(() => window.spaces.flush()); await page.reload(); await hands.settle(); await hands.tap(await hands.space('Uno'))
  await expect.poll(async () => (await hands.thing('nota Uno'))?.in).toBe('Uno')
})
