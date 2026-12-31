// A computer: the hands are already on the keyboard, and nobody should have to look for a button.
import { test, expect } from './hands.mjs'

test.skip(({ hasTouch }) => !!hasTouch, 'only with a mouse and a keyboard')

const note = (page) => page.getByLabel('Testo della nota')

test('keyboard: typing starts a note where the mouse is', async ({ hands, page }) => {
  await hands.enter('Vacanza'); const at = await hands.emptySpot({ inside: true }); await page.mouse.move(at.x, at.y)
  const where = (await hands.state()).spaces.find((s) => s.path === 'Vacanza'), rel = { x: (at.x - where.x) / where.r, y: (at.y - where.y) / where.r }
  await page.keyboard.type('però porto io la chitarra'); await expect(note(page)).toHaveValue('però porto io la chitarra'); hands.within(0)
  await page.keyboard.press('Escape'); await hands.settle()
  const t = await hands.thing('però porto io la chitarra'); expect(t.in).toBe('Vacanza'); expect(Math.hypot(t.o.x - rel.x, t.o.y - rel.y)).toBeLessThan(0.02)
  await page.keyboard.press('ControlOrMeta+z'); expect(await hands.thing('però porto io la chitarra')).toBeUndefined()
})

test('keyboard: paste goes where the mouse is', async ({ hands, page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']); await page.evaluate(() => navigator.clipboard.writeText('incollato qui'))
  await hands.enter('Vacanza'); const at = await hands.emptySpot({ inside: true }); await page.mouse.move(at.x, at.y)
  await page.keyboard.press('ControlOrMeta+v'); await expect.poll(async () => (await hands.thing('incollato qui'))?.in).toBe('Vacanza'); hands.within(0)
  const t = await hands.thing('incollato qui'); expect(Math.hypot(t.x - at.x, t.y - at.y)).toBeLessThan(60)
})

test('keyboard: shortcuts do not write', async ({ hands, page }) => {
  const before = (await hands.state()).items.length
  for (const k of ['ControlOrMeta+c', 'ArrowLeft', '+', '-', 'Shift', 'Tab', 'F2', ' ']) await page.keyboard.press(k)
  await hands.settle(); expect((await hands.state()).items.length).toBe(before); await hands.keyboardNeverOpened()
})

test('keyboard: on the dump it writes there, in the settings nothing happens', async ({ hands, page }) => {
  await hands.tap(hands.button('Apri il dump')); await page.keyboard.type('pensiero'); await expect(page.getByLabel('Scrivi nel dump')).toHaveValue('pensiero')
  await hands.tap(hands.button('Chiudi il dump')); const before = (await hands.state()).items.length
  await hands.tap(hands.button('Profilo e impostazioni')); await page.keyboard.type('ciao'); await hands.tap(hands.button('Chiudi le impostazioni')); expect((await hands.state()).items.length).toBe(before)
})

test('keyboard: delete takes away what is chosen', async ({ hands, page }) => {
  await hands.enter('Vacanza'); const t = await hands.thing('la spiaggia giusta')
  await hands.hold(t); await page.keyboard.press('Delete'); expect(await hands.thing('la spiaggia giusta')).toBeUndefined()
  await hands.tap(hands.button('Annulla')); await hands.hold(await hands.thing('la spiaggia giusta')); await hands.tap(hands.button('Scegline altre')); await page.keyboard.press('Delete'); expect(await hands.thing('la spiaggia giusta')).toBeUndefined()
})
