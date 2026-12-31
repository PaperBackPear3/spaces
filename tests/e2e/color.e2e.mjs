import { test, expect } from './hands.mjs'

test('color: for everybody in two taps', async ({ hands }) => {
  await hands.enter('Vacanza'); const before = await hands.space('Vacanza')
  await hands.tap(hands.page.locator('#crayon')); await hands.tap(hands.button('Colore 4')); hands.within(2)
  const s = await hands.space('Vacanza')
  expect(s.colAll).not.toBe(before.colAll); expect(s.colMine).toBeNull(); expect(s.seen).toBe(s.colAll)
})

test('color: only for me does not change what others see', async ({ hands }) => {
  await hands.enter('Vacanza'); const before = await hands.space('Vacanza')
  await hands.tap(hands.page.locator('#crayon')); await hands.tap(hands.button('Solo per me')); await hands.tap(hands.button('Colore 4')); hands.within(3)
  const s = await hands.space('Vacanza')
  expect(s.colAll).toBe(before.colAll); expect(s.colMine).not.toBeNull(); expect(s.seen).toBe(s.colMine)
})

test('color: back to everybody shows the shared one again', async ({ hands }) => {
  await hands.enter('Vacanza'); const before = await hands.space('Vacanza')
  await hands.tap(hands.page.locator('#crayon')); await hands.tap(hands.button('Solo per me')); await hands.tap(hands.button('Colore 4')); await hands.tap(hands.button('Per tutti'))
  const s = await hands.space('Vacanza'); expect(s.colMine).toBeNull(); expect(s.seen).toBe(before.colAll)
})

test('color: a space of my own does not ask for whom', async ({ hands }) => {
  await hands.hold(await hands.emptySpot()); await hands.tap(hands.page.locator('#crayon'))
  await expect(hands.button('Colore 1')).toBeVisible()
  await expect(hands.button('Solo per me')).toHaveCount(0)
})

test('color: with the looks, and nothing else to choose', async ({ hands, page }) => {
  const names = async () => (await page.locator('#look button').evaluateAll((b) => b.filter((k) => k.checkVisibility()).map((k) => k.getAttribute('aria-label') ?? k.textContent))).filter((n) => !/^Colore \d+$/.test(n))
  await hands.hold(await hands.space('Vacanza')); await hands.tap(hands.button('Modifica')); await expect(hands.button('Colore 1')).toBeVisible(); const all = ['Modifica la selezione', 'Modifica tutto', 'Come il resto', 'Mattonelle', 'Ritagli', 'Quaderno', 'Modifica', 'A caso', 'Per tutti', 'Solo per me', 'Fatto']; expect(await names()).toEqual(all)
  // from inside it is the same
  await page.keyboard.press('Escape'); await page.keyboard.press('Escape'); await hands.settle(); await hands.enter('Vacanza'); await hands.tap(hands.page.locator('#crayon')); expect(await names()).toEqual(all)
})

test('color: a change from elsewhere does not replace the buttons under the finger', async ({ hands, page }) => {
  await hands.enter('Vacanza'); await hands.tap(hands.page.locator('#crayon'))
  await page.evaluate(() => { window.__first = document.querySelector('#colors button') })
  await page.locator('#file').setInputFiles({ name: 'mare.png', mimeType: 'image/png', buffer: await page.screenshot() })
  await expect.poll(async () => (await hands.thing('mare.png'))?.in).toBe('Vacanza')
  await page.waitForTimeout(100)
  expect(await page.evaluate(() => window.__first === document.querySelector('#colors button'))).toBe(true)
})
