import { test, expect } from './hands.mjs'

// #nav holds the links for people who use a keyboard: they show only when focused
const BUTTONS = 'button:visible:not(#nav button)'

test('map: opening it shows only the spaces', { tag: '@layout' }, async ({ hands, page }) => {
  const s = await hands.state()
  expect(s.here).toBe('')
  expect(s.spaces.filter((k) => !k.path.includes(' / ')).every((k) => k.open < 0.5), 'no space is already open').toBe(true)
  await hands.keyboardNeverOpened()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  // these and no others: one more has to be wanted, and written here
  expect(await page.locator(BUTTONS).evaluateAll((l) => l.map((b) => b.id)), 'visible buttons').toEqual(['crayon', 'me', 'agenda', 'paste', 'plus', 'toDump'])
})

test('map: in and out with one tap', async ({ hands, page }) => {
  await hands.tap(await hands.space('Vacanza'))
  expect((await hands.state()).here).toBe('Vacanza'); hands.within(1)
  await hands.tap(await hands.space('Vacanza / Itinerario'))
  expect((await hands.state()).here).toBe('Vacanza / Itinerario'); hands.within(2)
  await hands.tap(page.getByRole('button', { name: /^Esci da/ })); expect((await hands.state()).here).toBe('Vacanza')
  await hands.tap(page.getByRole('button', { name: /^Esci da/ })); expect((await hands.state()).here).toBe('')
})

test('map: in and out with a pinch', async ({ hands }) => {
  const v = await hands.space('Vacanza')
  await hands.pinch(v, 5); expect((await hands.state()).here).toBe('Vacanza'); hands.within(1)
  await hands.pinch(v, 1 / 5); expect((await hands.state()).here).toBe('')
})

test('map: moving the space one is in does not throw one out', async ({ hands }) => {
  const r = await hands.space('Ricette'), to = await hands.emptySpot()
  await hands.drag(r, [{ ...to, wait: 200 }])
  expect(Math.hypot((await hands.space('Ricette')).x - r.x, (await hands.space('Ricette')).y - r.y), 'it has been moved').toBeGreaterThan(20)
  await hands.tap(await hands.space('Ricette')); expect((await hands.state()).here).toBe('Ricette')
  const inside = await hands.space('Ricette')
  await hands.tap(hands.button('Annulla')) // it goes back where it was, and so does who is in it
  const after = await hands.space('Ricette')
  expect((await hands.state()).here).toBe('Ricette')
  for (const k of ['x', 'y', 'r']) expect(after[k]).toBeCloseTo(inside[k], 1)
})

test('map: opening or closing a foldable keeps the place', async ({ hands, page }) => {
  await hands.enter('Vacanza')
  for (const [width, height] of [[400, 900], [780, 860], [860, 780], [594, 368], [400, 900]]) {
    await page.setViewportSize({ width, height }); await hands.settle()
    expect((await hands.state()).here).toBe('Vacanza')
  }
})

test('map: buttons are big, on screen and never overlap', { tag: '@layout' }, async ({ hands, page }) => {
  for (const where of ['', 'Vacanza', '+']) {
    if (where === '+') await hands.tap(hands.button('Aggiungi')); else if (where) await hands.enter(where)
    const { width, height } = page.viewportSize(), b = []
    for (const k of await page.locator(BUTTONS).all()) b.push(await k.boundingBox())
    for (const k of b) {
      expect(Math.min(k.width, k.height)).toBeGreaterThanOrEqual(44)
      expect(k.x >= 0 && k.y >= 0 && k.x + k.width <= width && k.y + k.height <= height).toBe(true)
    }
    b.forEach((p, i) => b.slice(i + 1).forEach((q) => expect(p.x < q.x + q.width && q.x < p.x + p.width && p.y < q.y + q.height && q.y < p.y + p.height, 'overlapping buttons').toBe(false)))
  }
})

test('map: the profile is always in sight, at any depth', async ({ hands, page }) => {
  const me = hands.button('Profilo e impostazioni'), where = await me.boundingBox()
  for (const path of ['Vacanza', 'Vacanza / Itinerario']) {
    await hands.tap(await hands.space(path)); expect((await hands.state()).here).toBe(path)
    expect(await me.boundingBox(), 'always in the same place').toEqual(where)
  }
  hands.count = 0; await hands.tap(me); hands.within(1); await expect(page.getByLabel('Il tuo nome')).toBeVisible()
  await hands.tap(hands.button('Chiudi le impostazioni')); expect((await hands.state()).here, 'closing it leaves me where I was').toBe('Vacanza / Itinerario')
})
