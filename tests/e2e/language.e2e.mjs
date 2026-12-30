import { test, expect } from './hands.mjs'

/** Everything written on the page or said by a screen reader, hidden panels included. */
const words = (page) => page.evaluate(() => [document.body, ...document.body.querySelectorAll('*')].flatMap((e) => [
  ...[...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent), ...['aria-label', 'title', 'placeholder'].map((a) => e.getAttribute(a)),
]).map((s) => s?.trim()).filter(Boolean))
const PROFILE = /^(Profilo e impostazioni|Profile and settings)$/

test('language: it opens in the language of the browser', async ({ fresh, page }) => {
  await expect(page.locator('html')).toHaveAttribute('lang', 'it'); await expect(fresh.button('Aggiungi')).toBeVisible()
})

test.describe(() => {
  test.use({ locale: 'fr-FR' })
  test('language: one that is not there becomes English', async ({ fresh, page }) => {
    await expect(page.locator('html')).toHaveAttribute('lang', 'en'); await expect(fresh.button('Add')).toBeVisible()
  })
})

test('language: two taps to change it, and it stays', async ({ hands, page }) => {
  await hands.enter('Vacanza'); await page.evaluate(() => { window.__same = true })
  await hands.tap(page.getByRole('button', { name: PROFILE })); await hands.tap(hands.button('English')); hands.within(2)
  await expect(hands.button('English')).toHaveAttribute('aria-pressed', 'true'); await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await hands.keyboardNeverOpened()
  await hands.tap(hands.button('Close settings'))
  expect((await hands.state()).here, 'I stay where I was').toBe('Vacanza'); expect(await page.evaluate(() => window.__same), 'without a reload').toBe(true)
  await expect(hands.button('Leave Vacanza')).toBeVisible()
  await hands.tap(hands.button('Add')); await expect(hands.button('New space')).toBeVisible()
  await page.reload(); await hands.settle(); await expect(hands.button('Add')).toBeVisible()
  await hands.tap(page.getByRole('button', { name: PROFILE })); await hands.tap(hands.button('Italiano')); await expect(hands.button('Chiudi le impostazioni')).toBeVisible()
})

test('language: games and calendar speak it too', async ({ hands, page }) => {
  await hands.enter('Vacanza')
  const calendar = async () => (await hands.state()).items.find((i) => i.type === 'calendar').text
  expect(await calendar()).toContain('nessun giorno segnato')
  await hands.tap(page.getByRole('button', { name: PROFILE })); await hands.tap(hands.button('English')); await hands.tap(hands.button('Close settings'))
  expect(await calendar()).toContain(new Intl.DateTimeFormat('en', { month: 'long', year: 'numeric' }).format(new Date())); expect(await calendar()).toContain('no days marked')
  expect((await hands.state()).items.find((i) => i.type === 'game').text).toBe('Tic-tac-toe')
})

test.describe(() => {
  test.use({ locale: 'en-US' })

  test('language: in English nothing is left in Italian', async ({ hands, page }) => {
    const seen = new Set(), look = async () => { for (const w of await words(page)) seen.add(w); const s = await hands.state(); for (const i of [...s.items.map((i) => i.text), ...s.spaces.map((k) => k.name)]) seen.add(i) }
    await look()
    await hands.hold(await hands.emptySpot()); await look()
    await hands.tap(hands.button('Undo')); await look()
    const pencil = async () => { await hands.tap(page.locator('#crayon')); await look(); await hands.tap(hands.button('Done')) }
    await pencil()
    await hands.tap(await hands.space('Holiday')); await pencil()
    await hands.tap(hands.button('Add')); await hands.tap(hands.button('Draw')); await look(); await hands.tap(hands.button('Done'))
    await hands.tap(await hands.thing('the right beach')); await look(); await pencil(); await hands.tap(hands.button('Delete')); await look()
    await hands.tap(hands.button('Open the dump')); await hands.tap(page.getByRole('button', { name: /^See all/ })); await look(); await hands.tap(hands.button('Close the dump'))
    await hands.tap(page.getByRole('button', { name: PROFILE })); await look()
    await hands.tap(hands.button('How it works')); await look()
    // words that Italian cannot do without, and English does not have
    const italian = [...seen].filter((s) => s !== 'Italiano' && /[àèéìòù]|\b(il|lo|la|gli|le|un|una|di|da|del|della|che|non|per|con|sono|questo|questa|tuo|tua|tuoi|tocca|spazio|colore|foto|nota|disegno|calendario|annulla|elimina|chiudi|apri|scrivi)\b/i.test(s))
    expect(italian).toEqual([]); expect(seen.size).toBeGreaterThan(60)
  })

  test('language: buttons fit in English too', { tag: '@layout' }, async ({ hands, page }) => {
    const { width, height } = page.viewportSize()
    for (const open of ['Add', 'Profile and settings']) {
      await hands.tap(hands.button(open))
      const b = []
      for (const k of await page.locator(open === 'Add' ? 'button:visible:not(#nav button)' : '#settings button:visible, #settings a:visible').all()) b.push(await k.boundingBox())
      for (const k of b) {
        expect(Math.min(k.width, k.height)).toBeGreaterThanOrEqual(44)
        expect(k.x >= 0 && k.x + k.width <= width).toBe(true); if (open === 'Add') expect(k.y >= 0 && k.y + k.height <= height).toBe(true)
      }
      b.forEach((p, i) => b.slice(i + 1).forEach((q) => expect(p.x < q.x + q.width && q.x < p.x + p.width && p.y < q.y + q.height && q.y < p.y + p.height, 'overlapping buttons').toBe(false)))
    }
  })
})
