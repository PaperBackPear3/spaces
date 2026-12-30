import { test, expect } from './hands.mjs'

test('first open: nothing is there', async ({ fresh, page }) => {
  const s = await fresh.state()
  expect(s.spaces).toEqual([]); expect(s.items).toEqual([]); expect(s.dump).toBe(0)
  await expect(page.locator('#toast')).toBeHidden()
  await expect(page.locator('button:visible')).toHaveCount(5) // me, paste, +, dump, and how it works
  await fresh.keyboardNeverOpened()
})

test('first open: what is created is still there after a reload', async ({ fresh, page }) => {
  await fresh.hold(await fresh.emptySpot())
  await fresh.tap(page.getByLabel('Nome dello spazio')); await page.keyboard.type('Orto'); await page.keyboard.press('Enter')
  await page.locator('#file').setInputFiles({ name: 'pomodori.png', mimeType: 'image/png', buffer: await page.screenshot() })
  await expect.poll(async () => (await fresh.thing('pomodori.png'))?.in).toBe('Orto')
  await page.evaluate(() => window.spaces.flush()); await page.reload(); await fresh.settle()
  expect((await fresh.state()).spaces.map((k) => k.path)).toEqual(['Orto'])
  expect((await fresh.thing('pomodori.png')).in).toBe('Orto')
})

test('first open: works without a network from the second time', async ({ fresh, page, context }) => {
  await page.waitForFunction(async () => { const c = await caches.open('spaces'); const f = await (await fetch('files.json')).json(); return (await c.keys()).length > f.length })
  await fresh.hold(await fresh.emptySpot()); await page.evaluate(() => window.spaces.flush())
  await context.setOffline(true); await page.reload(); await fresh.settle()
  expect((await fresh.state()).spaces.length).toBe(1)
  await fresh.tap(fresh.button('Aggiungi')); await fresh.tap(fresh.button('Forza 4')) // never opened before
  await expect.poll(async () => { const g = await fresh.thing('Forza 4'); return g.h / g.w }).toBeLessThan(1.05)
  await context.setOffline(false)
})
