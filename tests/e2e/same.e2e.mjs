// The same rules for everything on screen: tasks/006.
import { test, expect } from './hands.mjs'

const NOTE = 'la spiaggia giusta', choices = (page) => page.locator('#around > *')
const byType = async (hands, type) => (await hands.state()).items.filter((i) => i.type === type && i.in === 'Vacanza').at(-1)
/** Two quick taps, one after the other. */
const twice = async (hands, p) => { await hands.tap(p); await hands.tap(p) }
const files = (page) => page.locator('#file').setInputFiles([{ name: 'conti.txt', mimeType: 'text/plain', buffer: Buffer.from('1+1') }])
/** Pulls the handle so many times further from the middle. */
async function pull(hands, page, p, scale) {
  const k = await page.locator('#shape').boundingBox(), x = k.x + k.width / 2, y = k.y + k.height / 2
  await hands.drag({ x, y }, [{ x: p.x + (x - p.x) * scale, y: p.y + (y - p.y) * scale }], { grab: 0 })
}

test('same: every kind of thing, its choices in order', async ({ hands, page }) => {
  await hands.enter('Vacanza')
  const c = await byType(hands, 'calendar'); await hands.hold({ x: c.x, y: c.y - c.h * 0.42 }); await expect(choices(page)).toHaveText(['Elimina'])
  await hands.tap(await hands.emptySpot()); await files(page); await expect.poll(() => byType(hands, 'file')).toBeDefined()
  await hands.hold(await byType(hands, 'file')); await expect(choices(page)).toHaveText(['Scarica', 'Elimina'])
  await hands.tap(hands.button('Esci da Vacanza')); await hands.enter('Idee di Natale')
  await hands.hold(await hands.thing('Carta da pacchi con i timbri')); await expect(choices(page)).toHaveText(['Apri', 'Copia', 'Elimina'])
  await expect(choices(page).first()).toHaveAttribute('href', 'https://example.com')
})

test('same: two taps do the first choice', async ({ hands, page }) => {
  await hands.enter('Vacanza'); await twice(hands, await hands.thing(NOTE)); await expect(page.getByLabel('Testo della nota')).toBeFocused(); hands.within(2)
  await page.getByLabel('Testo della nota').blur(); await hands.settle(); await files(page); await expect.poll(() => byType(hands, 'file')).toBeDefined()
  const f = await byType(hands, 'file'); const [d] = await Promise.all([page.waitForEvent('download'), twice(hands, f)]); expect(d.suggestedFilename()).toBe('conti.txt')
})

test('same: everything can be made bigger, only pictures turn', async ({ hands, page }) => {
  const s = await hands.space('Idee di Natale'); await hands.hold(s); await expect(page.locator('#shape')).toHaveAttribute('aria-label', 'Ingrandisci')
  await pull(hands, page, s, 0.7); hands.within(2); expect((await hands.space('Idee di Natale')).r / s.r).toBeCloseTo(0.7, 1)
  await hands.tap(hands.button('Annulla')); expect((await hands.space('Idee di Natale')).r).toBeCloseTo(s.r, 1)
  await hands.enter('Vacanza'); const n = await hands.thing(NOTE); await hands.tap(n); await pull(hands, page, n, 1.4)
  const m = await hands.thing(NOTE); expect(m.w / n.w).toBeCloseTo(1.4, 1); expect(m.o.rot ?? 0).toBe(0)
  await hands.tap(hands.button('Annulla')); expect((await hands.thing(NOTE)).w).toBeCloseTo(n.w, 1)
})

test('same: undo brings back every kind of change', async ({ hands, page }) => {
  await hands.enter('Vacanza'); const undo = hands.button('Annulla'), a = await hands.thing(NOTE), to = await hands.emptySpot()
  await hands.drag(a, [to]); expect((await hands.thing(NOTE)).x).not.toBeCloseTo(a.x, 0)
  await hands.tap(undo); expect((await hands.thing(NOTE)).x).toBeCloseTo(a.x, 0); await expect(undo).toBeHidden()
  await hands.tap(await hands.thing(NOTE)); await hands.tap(hands.button('Modifica')); await page.keyboard.press('End'); await page.keyboard.type(' davvero'); await page.getByLabel('Testo della nota').blur(); await hands.settle()
  expect(await hands.thing(NOTE)).toBeUndefined(); await hands.tap(undo); expect(await hands.thing(NOTE)).toBeDefined()
  const before = (await hands.state()).items.length; await hands.tap(hands.button('Aggiungi')); await hands.tap(hands.button('Tris'))
  expect((await hands.state()).items.length).toBe(before + 1); await hands.tap(undo); expect((await hands.state()).items.length).toBe(before)
  await hands.tap(page.getByLabel('Nome dello spazio')); await page.keyboard.type('Mare'); await page.keyboard.press('Enter'); expect((await hands.state()).here).toBe('Mare')
  await hands.tap(undo); expect((await hands.state()).here).toBe('Vacanza')
  const { seen } = await hands.space('Vacanza'); await hands.tap(hands.button('Colore')); await hands.tap(hands.button('Colore 6')); expect((await hands.space('Vacanza')).seen).not.toBe(seen)
  await hands.tap(undo); expect((await hands.space('Vacanza')).seen).toBe(seen)
})

test('same: a note emptied by mistake comes back', async ({ hands, page }) => {
  await hands.enter('Vacanza'); await hands.tap(await hands.thing(NOTE)); await hands.tap(hands.button('Modifica'))
  await page.getByLabel('Testo della nota').fill(''); await page.getByLabel('Testo della nota').blur(); await hands.settle()
  expect(await hands.thing(NOTE)).toBeUndefined(); await hands.tap(hands.button('Annulla')); expect((await hands.thing(NOTE)).in).toBe('Vacanza')
  const n = (await hands.state()).items.length; await hands.tap(hands.button('Aggiungi')); await hands.tap(hands.button('Scrivi')); await page.getByLabel('Testo della nota').blur(); await hands.settle()
  expect((await hands.state()).items.length, 'a new one left empty leaves nothing').toBe(n); await expect(hands.button('Annulla')).toBeHidden()
})

test('same: a finished match starts again only when asked', async ({ hands, page }) => {
  await hands.enter('Idee di Natale'); await hands.tap(hands.button('Aggiungi')); await hands.tap(hands.button('Tris'))
  const game = async () => (await hands.state()).items.filter((i) => i.type === 'game' && i.in === 'Idee di Natale').at(-1), cell = async (i) => { const g = await game(); await hands.tap({ x: g.x - g.w / 2 + g.w * (0.06 + (0.88 * ((i % 3) + 0.5)) / 3), y: g.y - g.h / 2 + g.w * (0.06 + (0.88 * (Math.floor(i / 3) + 0.5)) / 3) }) }
  await expect(async () => { await cell(0); expect((await game()).o.m0_0).toBeDefined() }).toPass({ timeout: 4000 })
  for (const i of [3, 1, 4, 2]) await cell(i)
  await cell(8); expect((await game()).o.match ?? 0).toBe(0); await expect(choices(page)).toHaveText(['Rigioca', 'Elimina'])
  await hands.tap(hands.button('Rigioca')); expect((await game()).o.match).toBe(1)
})

test('same: the colour of a note is chosen, not guessed', async ({ hands, page }) => {
  await hands.enter('Vacanza'); await hands.tap(await hands.thing(NOTE)); await hands.tap(hands.button('Colora')); await hands.tap(hands.button('Colore 6')); hands.within(3)
  expect((await hands.thing(NOTE)).o.color).toBe('#b3def5'); await expect(hands.button('Colore 6')).toHaveAttribute('aria-pressed', 'true')
  await hands.tap(hands.button('Annulla')); expect((await hands.thing(NOTE)).o.color).toBeUndefined()
})

test('same: a space is renamed from outside', async ({ hands, page }) => {
  await hands.hold(await hands.space('Idee di Natale')); await hands.tap(hands.button('Rinomina')); hands.within(2)
  await expect(page.locator('#rename')).toBeFocused(); await page.keyboard.type('Regali'); await page.keyboard.press('Enter')
  expect(await hands.space('Regali')).toBeDefined(); expect((await hands.state()).here).toBe(''); await hands.keyboardClosed()
  await hands.tap(hands.button('Annulla')); expect(await hands.space('Idee di Natale')).toBeDefined()
})

test('twice: two taps on an empty spot open the menu there', async ({ hands, page }) => {
  await hands.enter('Vacanza'); const p = await hands.emptySpot({ inside: true }); await twice(hands, p); hands.within(2)
  await expect(page.locator('#menu > *')).toHaveCount(9)
  await hands.tap(hands.button('Scrivi')); await page.keyboard.type('nata qui'); await page.getByLabel('Testo della nota').blur(); await hands.settle()
  const n = await hands.thing('nata qui'), s = await hands.space('Vacanza'); expect(n.in).toBe('Vacanza')
  // the view has moved to write: what counts is where it is inside the space
  await hands.tap(hands.button('Esci da Vacanza')); await hands.enter('Vacanza')
  const m = await hands.thing('nata qui'); expect(Math.hypot(m.x - p.x, m.y - p.y), 'where it was touched').toBeLessThan(3)
})

test('twice: one tap, or two on different things, do nothing', async ({ hands, page }) => {
  const p = await hands.emptySpot(); await hands.tap(p); await expect(page.locator('#menu')).toBeHidden()
  await page.waitForTimeout(450); await hands.tap(p); await expect(page.locator('#menu')).toBeHidden()
  await page.waitForTimeout(450); await hands.hold(await hands.space('Idee di Natale')); await twice(hands, p); await expect(page.locator('#menu'), 'the first one only takes the buttons away').toBeHidden()
})

/** The page of the settings is longer than a phone: one scrolls to what one is looking for. */
const pickFor = async (hands, page, gesture, name) => { const b = page.locator(`#${gesture}`).getByRole('button', { name, exact: true }); await b.scrollIntoViewIfNeeded(); await hands.tap(b) }
const choose = async (hands, page, gesture, name) => { await hands.tap(hands.button('Profilo e impostazioni')); await pickFor(hands, page, gesture, name) }
const chosen = (page, gesture) => page.locator(`#${gesture} button[aria-pressed=true]`)

test('twice: the settings say what it does', async ({ hands, page }) => {
  await hands.tap(hands.button('Profilo e impostazioni')); await expect(chosen(page, 'twice')).toHaveText('Fammi scegliere'); await expect(chosen(page, 'longPress')).toHaveText('Nuovo spazio')
  await pickFor(hands, page, 'twice', 'Nuovo spazio'); hands.within(2)
  await expect(chosen(page, 'longPress'), 'the other one takes what this one no longer does').toHaveText('Fammi scegliere')
  await hands.tap(hands.button('Chiudi le impostazioni')); await hands.hold(await hands.emptySpot()); await expect(page.locator('#menu > *')).toHaveCount(9)
  await page.keyboard.press('Escape'); await twice(hands, await hands.emptySpot()); expect((await hands.state()).here).toBe('da nominare'); await hands.keyboardNeverOpened()
})

test('hold: the same as two taps, when chosen on purpose', async ({ hands, page }) => {
  await choose(hands, page, 'twice', 'Nuovo spazio'); await pickFor(hands, page, 'longPress', 'Nuovo spazio')
  await expect(chosen(page, 'twice')).toHaveText('Nuovo spazio'); await expect(chosen(page, 'longPress')).toHaveText('Nuovo spazio')
})

test('hold: with the menu, one gesture is enough', async ({ hands, page }) => {
  await choose(hands, page, 'longPress', 'Fammi scegliere'); await expect(chosen(page, 'twice')).toHaveText('Nuovo spazio'); await hands.tap(hands.button('Chiudi le impostazioni'))
  await hands.enter('Vacanza'); await hands.drag(await hands.emptySpot({ inside: true }), [hands.button('Calendario')]); hands.within(1)
  expect((await hands.state()).items.filter((i) => i.type === 'calendar' && i.in === 'Vacanza').length).toBe(2)
})

test('hold: what needs the keyboard comes when letting go', async ({ hands, page }) => {
  await choose(hands, page, 'longPress', 'Scrivi'); await hands.tap(hands.button('Chiudi le impostazioni')); await hands.enter('Vacanza')
  await hands.hold(await hands.emptySpot({ inside: true })); await expect(page.getByLabel('Testo della nota')).toBeFocused(); hands.within(1)
})

test('settings: words can be selected, on the map they cannot', async ({ hands, page }) => {
  await hands.tap(hands.button('Profilo e impostazioni'))
  const select = (s) => page.locator(s).first().evaluate((e) => getComputedStyle(e).userSelect)
  expect([await select('#news'), await select('#version'), await select('#dataText')]).toEqual(['text', 'text', 'text']); expect(await select('#languages button')).toBe('none'); expect(await select('#map')).toBe('none')
})

test('settings: the way out is always in sight', { tag: '@layout' }, async ({ hands, page }) => {
  await hands.tap(hands.button('Profilo e impostazioni')); await page.locator('#news li').last().scrollIntoViewIfNeeded()
  await expect(hands.button('Chiudi le impostazioni')).toBeInViewport({ ratio: 1 }); await hands.tap(hands.button('Chiudi le impostazioni')); await expect(page.locator('#settings')).toBeHidden()
})
