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

test('new space: does not cover what is there', { tag: '@layout' }, async ({ hands }) => {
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
  await expect(page.locator('#around')).toBeHidden(); expect(await hands.space('Idee di Natale')).toBeDefined()
})

test('move space: hold and drag, one gesture', async ({ hands, page }) => {
  const a = await hands.space('Idee di Natale')
  await hands.drag(a, [{ x: a.x - 60, y: a.y + 40 }])
  const b = await hands.space('Idee di Natale')
  expect(b.x - a.x).toBeCloseTo(-60, 0); expect(b.y - a.y).toBeCloseTo(40, 0); hands.within(1)
  await expect(page.locator('#around')).toBeHidden()
})

const XMAS = 'Idee di Natale', insideOf = async (hands, path) => { const s = await hands.state(); return [...s.items.filter((i) => i.in === path).map((i) => i.text), ...s.spaces.filter((k) => k.path.startsWith(path + ' / ')).map((k) => k.name)].sort() }

test('move space: into another one, with everything inside', async ({ hands }) => {
  const before = await insideOf(hands, XMAS); expect(before.length).toBeGreaterThan(1)
  await hands.drag(await hands.space(XMAS), [() => hands.space('La città nebbiosa')]); hands.within(1)
  const now = `La città nebbiosa / ${XMAS}`
  await expect.poll(() => hands.space(now)).toBeDefined(); expect(await hands.space(XMAS), 'no copies left behind').toBeUndefined(); expect(await insideOf(hands, now)).toEqual(before)
  await hands.tap(hands.button('Annulla')); expect(await hands.space(now)).toBeUndefined(); expect(await insideOf(hands, XMAS)).toEqual(before)
})

test('move space: out on the map', async ({ hands }) => {
  await hands.drag(await hands.space(XMAS), [() => hands.space('La città nebbiosa')]); await expect.poll(() => hands.space(`La città nebbiosa / ${XMAS}`)).toBeDefined()
  const inside = await insideOf(hands, `La città nebbiosa / ${XMAS}`)
  await hands.enter('La città nebbiosa'); await hands.drag(await hands.space(`La città nebbiosa / ${XMAS}`), [{ x: 80, y: 38, wait: 1700 }, () => hands.emptySpot()]); hands.within(1)
  await expect.poll(() => hands.space(XMAS)).toBeDefined(); expect(await insideOf(hands, XMAS)).toEqual(inside); expect(await hands.space(`La città nebbiosa / ${XMAS}`)).toBeUndefined()
})

test('move space: a shared one stays where the others see it', async ({ hands, page }) => {
  await hands.drag(await hands.space('Vacanza'), [() => hands.space(XMAS)])
  await expect(page.locator('#toast')).toContainText('condiviso'); expect(await hands.space('Vacanza')).toBeDefined(); expect(await hands.space(`${XMAS} / Vacanza`)).toBeUndefined()
  await hands.enter('Vacanza'); await hands.drag(await hands.space('Vacanza / Itinerario'), [() => hands.space('Vacanza / Dove dormire')])
  await expect.poll(() => hands.space('Vacanza / Dove dormire / Itinerario'), 'inside the same one it moves').toBeDefined()
})

test('no: a shared space over another one says why, before and after', { tag: '@layout' }, async ({ hands, page }) => {
  const was = await hands.space('Vacanza'), xmas = await hands.space(XMAS), card = page.locator('#toast.no'); let early = false
  await hands.drag(was, [{ x: xmas.x, y: xmas.y, wait: 900 }, async () => { early = await card.isVisible(); return { x: xmas.x + 2, y: xmas.y } }])
  expect(early, 'it is said before letting go').toBe(true); await expect(card.locator('b')).toHaveText('Non si può'); await expect(card).toContainText('«Vacanza» è condiviso')
  const now = await hands.state(), back = now.spaces.find((s) => s.path === 'Vacanza'); expect(now.here).toBe(''); expect(back.x).toBeCloseTo(was.x, 0); expect(back.y).toBeCloseTo(was.y, 0)
  const box = await card.boundingBox(), { width, height } = page.viewportSize(); expect(box.x).toBeGreaterThanOrEqual(0); expect(box.x + box.width).toBeLessThanOrEqual(width); expect(box.y + box.height).toBeLessThanOrEqual(height)
  await expect(hands.button('Annulla')).toBeHidden() // nothing has happened: there is nothing to undo
})

test('no: what lives in a shared space does not leave it, and says why', async ({ hands, page }) => {
  await hands.enter('Vacanza'); await hands.drag(await hands.space('Vacanza / Dove dormire'), [{ x: page.viewportSize().width - 6, y: 380, wait: 1300 }, { x: page.viewportSize().width / 2, y: page.viewportSize().height - 130 }])
  await expect(page.locator('#toast.no')).toContainText('«Dove dormire» sta in «Vacanza», che è condiviso'); expect(await hands.space('Vacanza / Dove dormire')).toBeDefined()
})

test('no: what breaks says so', async ({ hands, page }) => {
  await page.evaluate(() => { navigator.clipboard.read = () => Promise.reject(new Error('no')) }); await hands.tap(page.locator('#paste')); await expect(page.locator('#toast.no b')).toHaveText('Non si può')
  await page.locator('#file').setInputFiles({ name: 'rotta.png', mimeType: 'image/png', buffer: Buffer.from('not a picture') }); await expect(page.locator('#toast.no b')).toHaveText('Non ci sono riuscito')
  // an ordinary line after it is ordinary again
  await hands.hold(await hands.thing('Ricette') ?? await hands.space('Ricette')); await hands.tap(page.locator('#around').getByRole('button', { name: /mappa/ })); await expect(page.locator('#toast.no')).toHaveCount(0)
})
