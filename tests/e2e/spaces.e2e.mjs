import { test, expect } from './hands.mjs'

const born = async (hands, page, where) => {
  expect((await hands.state()).here).toBe(where ? `${where} / da nominare` : 'da nominare')
  await expect(page.getByLabel('Nome dello spazio')).toHaveAttribute('placeholder', 'da nominare')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await hands.keyboardNeverOpened()
}

test('new space: holding an empty spot, one gesture', async ({ hands, page }) => {
  await hands.hold(await hands.emptySpot()); await born(hands, page, ''); hands.within(1)
})

test('new space: sliding from the +, one gesture', async ({ hands, page }) => {
  await hands.enter('Vacanza')
  await hands.drag(hands.button('Aggiungi'), [hands.button('Nuovo spazio')], { grab: 80 })
  await born(hands, page, 'Vacanza'); hands.within(1)
})

test('new space: undone with one tap', async ({ hands }) => {
  const before = (await hands.state()).spaces.length
  await hands.hold(await hands.emptySpot()); await hands.tap(hands.button('Annulla'))
  const s = await hands.state(); expect(s.spaces.length).toBe(before); expect(s.here).toBe('')
})

test('new space: does not cover what is there', async ({ hands }) => {
  await hands.enter('Vacanza')
  await hands.tap(hands.button('Aggiungi')); await hands.tap(hands.button('Nuovo spazio')); hands.within(2)
  const s = await hands.state(), k = s.spaces.find((x) => x.path === 'Vacanza / da nominare')
  for (const o of s.spaces.filter((x) => /^Vacanza \/ [^/]+$/.test(x.path) && x !== k)) expect(Math.hypot(o.x - k.x, o.y - k.y)).toBeGreaterThan(o.r + k.r)
  for (const i of s.items.filter((x) => x.in === 'Vacanza')) expect(Math.hypot(i.x - k.x, i.y - k.y), i.text).toBeGreaterThan(k.r)
})

test('name: one tap on the title and you write', async ({ hands, page }) => {
  await hands.hold(await hands.emptySpot()); hands.count = 0
  await hands.tap(page.getByLabel('Nome dello spazio')); await page.keyboard.type('Orto'); await page.keyboard.press('Enter')
  hands.within(1); expect((await hands.state()).here).toBe('Orto'); await hands.keyboardClosed()
})

test('delete space: hold it, then one tap', async ({ hands }) => {
  await hands.hold(await hands.space('Idee di Natale'))
  expect((await hands.state()).here, 'holding does not go in').toBe('')
  await hands.tap(hands.button('Elimina')); hands.within(2)
  expect(await hands.space('Idee di Natale')).toBeUndefined()
  await hands.tap(hands.button('Annulla'))
  expect(await hands.space('Idee di Natale')).toBeDefined()
})

test('delete space: also a space inside another one', async ({ hands }) => {
  await hands.enter('Vacanza')
  await hands.hold(await hands.space('Vacanza / Itinerario')); await hands.tap(hands.button('Elimina')); hands.within(2)
  expect(await hands.space('Vacanza / Itinerario')).toBeUndefined(); expect((await hands.state()).here).toBe('Vacanza')
})

test('delete space: a shared one only leaves my map', async ({ hands }) => {
  await hands.hold(await hands.space('Vacanza')); await hands.tap(hands.button('Togli dalla mia mappa'))
  expect(await hands.space('Vacanza')).toBeUndefined()
})

test('delete space: touching elsewhere takes the button away', async ({ hands, page }) => {
  await hands.hold(await hands.space('Idee di Natale')); await expect(hands.button('Elimina')).toBeVisible()
  await hands.tap(await hands.emptySpot())
  await expect(page.locator('#deleteSpace')).toBeHidden(); expect(await hands.space('Idee di Natale')).toBeDefined()
})

test('move space: hold and drag, one gesture', async ({ hands, page }) => {
  const a = await hands.space('Idee di Natale')
  await hands.drag(a, [{ x: a.x - 60, y: a.y + 40 }])
  const b = await hands.space('Idee di Natale')
  expect(b.x - a.x).toBeCloseTo(-60, 0); expect(b.y - a.y).toBeCloseTo(40, 0); hands.within(1)
  await expect(page.locator('#deleteSpace')).toBeHidden()
})
