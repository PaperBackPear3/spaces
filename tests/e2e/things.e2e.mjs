import { test, expect } from './hands.mjs'

test('write: in place, no windows', async ({ hands, page }) => {
  await hands.enter('Vacanza')
  await hands.tap(hands.button('Aggiungi')); await hands.tap(hands.button('Scrivi')); hands.within(2)
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByLabel('Testo della nota')).toBeFocused()
  await page.keyboard.type('portare il cappello'); await page.getByLabel('Testo della nota').blur()
  expect((await hands.thing('portare il cappello')).in).toBe('Vacanza')
})

test('paste: one tap, no keyboard', async ({ hands, page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.evaluate(() => navigator.clipboard.writeText('testo copiato altrove'))
  await hands.enter('Vacanza'); await hands.tap(hands.button('Incolla dagli appunti')); hands.within(1)
  await expect.poll(async () => (await hands.thing('testo copiato altrove'))?.in).toBe('Vacanza'); await hands.keyboardNeverOpened()
})

test('dump: one tap to open it, always on an empty page', async ({ hands, page }) => {
  const open = hands.button('Apri il dump'), sheet = page.getByLabel('Scrivi nel dump')
  await hands.tap(open); hands.within(1); await hands.keyboardNeverOpened(); await expect(sheet).toHaveValue('')
  const before = (await hands.state()).dump
  await hands.tap(sheet); hands.within(2); await page.keyboard.type('pensiero al volo')
  await hands.tap(hands.button('Chiudi il dump'))
  expect((await hands.state()).dump).toBe(before + 1)
  await hands.tap(open); await expect(sheet).toHaveValue(''); await expect(page.locator('#grid button')).toHaveCount(0)
})

const openAll = async (hands, page) => { await hands.tap(hands.button('Apri il dump')); await hands.tap(page.getByRole('button', { name: /^Vedi tutto/ })) }
const DENTIST = 'chiamare il dentista'

test('dump: dragged onto the map', async ({ hands, page }) => {
  await openAll(hands, page)
  await hands.drag(hands.button(DENTIST), [async () => ({ ...(await hands.space('Ricette')), wait: 100 })]); hands.within(3)
  expect((await hands.thing(DENTIST)).in).toBe('Ricette'); await expect(page.locator('#dump')).toBeHidden()
  await hands.tap(hands.button('Annulla')); expect(await hands.thing(DENTIST)).toBeUndefined(); expect((await hands.state()).dump).toBe(2)
})

test('dump: the same choices, around the thing', async ({ hands, page }) => {
  await openAll(hands, page); const card = hands.button(DENTIST), choices = page.locator('#around > *')
  await hands.tap(card); await expect(choices).toHaveText(['Sposta', 'Modifica', 'Copia', 'Elimina'])
  await hands.tap(hands.button('Modifica')); await hands.tap(hands.button('Colore 4'))
  await hands.hold(card); await expect(choices).toHaveCount(4); await hands.tap(hands.button('Elimina')); expect((await hands.state()).dump).toBe(1)
  await hands.tap(hands.button('Annulla')); expect((await hands.state()).dump).toBe(2)
  await hands.tap(card); await hands.tap(hands.button('Sposta')); await hands.tap(await hands.space('Ricette')); expect((await hands.thing(DENTIST)).in).toBe('Ricette')
})

test('dump: dropped on its button, a thing goes in', async ({ hands }) => {
  await hands.enter('Vacanza')
  await hands.drag(await hands.thing('la spiaggia giusta'), [hands.button('Apri il dump')]); hands.within(1)
  expect(await hands.thing('la spiaggia giusta')).toBeUndefined(); expect((await hands.state()).dump).toBe(3)
  await hands.tap(hands.button('Annulla')); expect((await hands.thing('la spiaggia giusta')).in).toBe('Vacanza'); expect((await hands.state()).dump).toBe(2)
})

test('move: into an inner space, one gesture', async ({ hands }) => {
  await hands.enter('Vacanza')
  await hands.drag(await hands.thing('la spiaggia giusta'), [async () => ({ ...(await hands.space('Vacanza / Dove dormire')), wait: 1700 })])
  const s = await hands.state()
  expect(s.here).toBe('Vacanza / Dove dormire'); expect(s.held).toBeNull()
  expect((await hands.thing('la spiaggia giusta')).in).toBe('Vacanza / Dove dormire'); hands.within(1)
})

test('move: outside, stopping on the title, one gesture', async ({ hands }) => {
  await hands.enter('Vacanza')
  await hands.drag(await hands.thing('la spiaggia giusta'), [{ x: 80, y: 38, wait: 1700 }, () => hands.space('Idee di Natale')])
  expect((await hands.thing('la spiaggia giusta')).in).toBe('Idee di Natale'); hands.within(1)
  expect((await hands.state()).items.filter((i) => i.text === 'la spiaggia giusta').length, 'no copies left behind').toBe(1)
})

test('delete: no questions, it can be undone', async ({ hands }) => {
  await hands.enter('Vacanza')
  await hands.tap(await hands.thing('la spiaggia giusta')); await hands.tap(hands.button('Elimina')); hands.within(2)
  expect(await hands.thing('la spiaggia giusta')).toBeUndefined()
  await hands.tap(hands.button('Annulla'))
  expect((await hands.thing('la spiaggia giusta')).in).toBe('Vacanza')
})

test('draw: two taps and you draw', async ({ hands }) => {
  await hands.enter('Vacanza')
  await hands.tap(hands.button('Aggiungi')); await hands.tap(hands.button('Disegna')); hands.within(2)
  const v = await hands.space('Vacanza')
  await hands.drag({ x: v.x - 40, y: v.y - 20 }, [{ x: v.x + 40, y: v.y + 30 }], { grab: 0 }); await hands.tap(hands.button('Fatto'))
  expect((await hands.thing('disegno')).in).toBe('Vacanza')
})

test('draw: a quick stroke, then done', async ({ hands }) => {
  await hands.enter('Vacanza'); await hands.tap(hands.button('Aggiungi')); await hands.tap(hands.button('Disegna'))
  const v = await hands.space('Vacanza')
  await hands.fling({ x: v.x - 60, y: v.y }, { x: 0.6, y: 0 }); await hands.tap(hands.button('Fatto'))
  expect((await hands.thing('disegno')).in).toBe('Vacanza')
})
