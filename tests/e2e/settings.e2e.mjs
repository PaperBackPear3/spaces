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
  const [chooser] = await Promise.all([other.waitForEvent('filechooser'), other.getByRole('button', { name: 'Carica una copia', exact: true }).click()])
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

test('example: a practice drive shows how it works', async ({ hands, page }) => {
  const out = []; page.on('request', (r) => { if (/google/.test(r.url())) out.push(r.url()) })
  await page.evaluate(() => localStorage.setItem('spaces.far', 'drive')) // the real one, connected on my own map
  await hands.tap(hands.button('Profilo e impostazioni')); const row = page.locator('#yourSpaces li').filter({ hasText: 'Vacanza' })
  await expect(row).toContainText('Condiviso con Marco, Giulia e Luca'); await expect(row).not.toContainText('incronizza')
  await hands.tap(hands.button('Collega Drive di prova')); await expect(page.locator('#account')).toHaveText('Collegato come nome@example.com'); await expect(row).toContainText('Da sincronizzare')
  await page.evaluate(() => { window.__wrong = 0; new MutationObserver(() => { if (document.getElementById('yourSpaces').textContent.includes('non occupa')) window.__wrong++ }).observe(document.getElementById('yourSpaces'), { subtree: true, childList: true, characterData: true }) })
  await expect(page.locator('#sync')).toHaveText('Tutto sincronizzato, ora', { timeout: 10_000 }); await expect(row).toContainText('Sincronizzato · Condiviso con'); await expect(page.locator('#used')).toContainText('Su Drive di prova:')
  expect(await page.evaluate(() => window.__wrong), 'they are all mine, also before their size is known').toBe(0)
  expect(out).toEqual([]); expect(await page.evaluate(() => Object.entries(localStorage).filter(([k]) => k === 'spaces.far' || k.startsWith('spaces.known')))).toEqual([['spaces.far', 'drive']])
})

test('leaving: a storage that cannot sign out is left all the same', async ({ hands, page }) => {
  await hands.tap(hands.button('Profilo e impostazioni')); await hands.tap(hands.button('Collega Drive di prova')); await expect(page.locator('#account')).toHaveText('Collegato come nome@example.com')
  const n = (await hands.state()).spaces.length
  await hands.tap(hands.button('Esci dall’account')); await expect(page.locator('#account')).toBeHidden(); await expect(page.locator('#sync')).toBeHidden(); expect((await hands.state()).spaces.length).toBe(n); await hands.tap(hands.button('Collega Drive di prova')); await expect(page.locator('#sync')).toHaveText('Tutto sincronizzato, ora', { timeout: 10_000 })
})

test('invite by email: in the example nothing leaves', async ({ hands, page }) => {
  const out = []; page.on('request', (r) => { if (/google/.test(r.url())) out.push(r.url()) })
  await hands.tap(hands.button('Profilo e impostazioni')); await hands.tap(hands.button('Collega Drive di prova')); await expect(page.locator('#sync')).toHaveText('Tutto sincronizzato, ora', { timeout: 10_000 }); await hands.tap(hands.button('Chiudi le impostazioni'))
  await hands.tap(await hands.space('Idee di Natale')); await hands.tap(hands.button('Condividi')); await page.keyboard.type('luisa@example.com'); await page.keyboard.press('Enter'); await expect(page.locator('#toast')).toContainText('non parte nessuna email')
  await expect.poll(async () => (await hands.space('Idee di Natale')).shared).toBe(true); await hands.tap(hands.button('Profilo e impostazioni')); await expect(page.locator('#yourSpaces li').filter({ hasText: 'Idee di Natale' })).toContainText('Condiviso con luisa'); expect(out).toEqual([])
})

test('settings: opened before the storage has loaded, they show it as soon as it is there', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, locale: 'it-IT', serviceWorkers: 'block' }), page = await context.newPage(); let go; const held = new Promise((ok) => { go = ok })
  await page.route('**/assets/drive-*.js', async (r) => { await held; await r.continue() })
  await page.goto('/'); await page.waitForFunction(() => window.spaces); await page.getByRole('button', { name: 'Profilo e impostazioni' }).click()
  const connect = page.locator('#settings').getByRole('button', { name: 'Collega Google Drive' }); await expect(page.locator('#settings')).toBeVisible(); await expect(connect).toHaveCount(0)
  go(); await expect(connect).toBeVisible(); await context.close()
})
