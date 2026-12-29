import { readFile } from 'node:fs/promises'
import { test, expect } from './hands.mjs'

test('profile: name and color stay after a reload', async ({ fresh, page }) => {
  await fresh.tap(fresh.button('Profilo e impostazioni')); fresh.within(1); await fresh.keyboardNeverOpened()
  await fresh.tap(page.getByLabel('Il tuo nome')); await page.keyboard.type('Ada'); await page.keyboard.press('Enter')
  await fresh.tap(fresh.button('Il mio colore 6')); await fresh.tap(fresh.button('Chiudi le impostazioni'))
  await expect(page.locator('#me span')).toHaveText('A')
  await page.evaluate(() => window.spaces.flush()); await page.reload(); await fresh.settle()
  await expect(page.locator('#me span')).toHaveText('A')
})

test('backup: a copy brings everything back on another device', async ({ fresh, page, browser, baseURL }) => {
  await fresh.hold(await fresh.emptySpot())
  await fresh.tap(page.getByLabel('Nome dello spazio')); await page.keyboard.type('Orto'); await page.keyboard.press('Enter')
  await page.locator('#file').setInputFiles({ name: 'semi.png', mimeType: 'image/png', buffer: await page.screenshot() })
  await expect.poll(async () => (await fresh.thing('semi.png'))?.in).toBe('Orto')
  await fresh.tap(page.getByRole('button', { name: /^Esci da/ })); await fresh.tap(fresh.button('Profilo e impostazioni'))
  const [copy] = await Promise.all([page.waitForEvent('download'), fresh.tap(fresh.button('Scarica una copia'))])
  const buffer = await readFile(await copy.path())

  const other = await (await browser.newContext()).newPage()
  await other.goto(baseURL + '/'); await other.waitForFunction(() => window.spaces); await other.click('#me')
  const [chooser] = await Promise.all([other.waitForEvent('filechooser'), other.getByRole('button', { name: 'Riprendi una copia' }).click()])
  await chooser.setFiles({ name: 'copy.json', mimeType: 'application/json', buffer })
  await expect.poll(() => other.evaluate(() => window.spaces.state().items.map((i) => `${i.in}/${i.text}`))).toEqual(['Orto/semi.png'])
  await other.context().close()
})

test('sync: with nothing connected there is nothing to tell', async ({ fresh, page }) => {
  await fresh.tap(fresh.button('Profilo e impostazioni')); await expect(page.locator('#dataText')).toBeVisible(); await expect(page.locator('#sync')).toBeHidden()
})

test('drive hint: only where drive can be connected', async ({ hands, page }) => {
  await hands.tap(hands.button('Profilo e impostazioni')); await expect(page.locator('#dataText')).toBeVisible(); await expect(page.locator('#connectHint')).toBeHidden(); await expect(page.locator('#used')).toBeHidden()
})

test('settings: nothing moves from under the finger', async ({ fresh, page }) => {
  // a slow device: the number comes long after the page
  await page.evaluate(() => { navigator.storage.estimate = () => new Promise((ok) => setTimeout(() => ok({ usage: 4_200_000 }), 400)) })
  await page.waitForFunction(() => [...document.fonts].filter((f) => f.status === 'loaded').length >= 3) // by itself, before anybody opens the page
  await fresh.tap(fresh.button('Profilo e impostazioni')); const top = () => fresh.button('Scarica una copia').boundingBox().then((b) => b.y), before = await top()
  await expect(page.locator('#used')).toHaveText('Spazio usato qui: 4,2 MB'); expect(await top()).toBe(before)
})
