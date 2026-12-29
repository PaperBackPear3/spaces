import { test, expect } from './hands.mjs'

const NOTE = 'la spiaggia giusta'
const choices = (page) => page.locator('#around > *')
/** Lets go while still going fast towards the outside, as a hand does. */
const throwAway = (hands, from) => hands.fling(from, { x: from.x < hands.page.viewportSize().width / 2 ? 1 : -1, y: 0 })

test('around: a tap shows what can be done, next to the thing', async ({ hands, page }) => {
  await hands.enter('Vacanza')
  const before = await hands.thing(NOTE); await hands.tap(before); hands.within(1)
  await expect(choices(page)).toHaveText(['Modifica', 'Colora', 'Elimina'])
  for (const b of await choices(page).all()) { const k = await b.boundingBox(); expect(Math.hypot(k.x + k.width / 2 - before.x, k.y + k.height / 2 - before.y)).toBeLessThan(Math.max(before.w, before.h) / 2 + 130) }
  const after = await hands.thing(NOTE); expect([after.x, after.y, after.in]).toEqual([before.x, before.y, 'Vacanza'])
  await hands.tap(await hands.emptySpot()); await expect(page.locator('#around')).toBeHidden(); await hands.keyboardNeverOpened()
})

test('around: holding does the same, and nothing moves', async ({ hands, page }) => {
  await hands.enter('Vacanza'); const before = await hands.thing(NOTE)
  await hands.hold(before); await expect(choices(page)).toHaveText(['Modifica', 'Colora', 'Elimina'])
  const after = await hands.thing(NOTE); expect([after.x, after.y]).toEqual([before.x, before.y])
})

test('around: a space held down can be opened, coloured or deleted', async ({ hands, page }) => {
  const name = 'Idee di Natale'
  await hands.hold(await hands.space(name)); await expect(choices(page)).toHaveText(['Apri', 'Colora', 'Elimina'])
  await hands.tap(hands.button('Colora')); const before = (await hands.space(name)).seen
  const crayon = page.locator('#colors button[aria-pressed=false]').first(); await hands.tap(crayon); hands.within(3)
  expect((await hands.space(name)).seen).not.toBe(before); expect((await hands.state()).here, 'without going in').toBe('')
  await hands.tap(await hands.emptySpot())
  await hands.hold(await hands.space(name)); await hands.tap(hands.button('Apri')); expect((await hands.state()).here).toBe(name)
})

test('around: always on the screen, never one over the other', async ({ hands, page }) => {
  const { width, height } = page.viewportSize(), check = async () => {
    const b = []; for (const k of await page.locator('#around > *, .dock:not([hidden]) > *, #bar button, #undo').all()) if (await k.isVisible()) b.push(await k.boundingBox())
    for (const k of b) expect(k.x >= 0 && k.y >= 0 && k.x + k.width <= width && k.y + k.height <= height).toBe(true)
    b.forEach((p, i) => b.slice(i + 1).forEach((q) => expect(p.x < q.x + q.width && q.x < p.x + p.width && p.y < q.y + q.height && q.y < p.y + p.height, 'overlapping buttons').toBe(false)))
  }
  for (const s of (await hands.state()).spaces.filter((s) => !s.path.includes(' / '))) { await hands.hold(s); await expect(choices(page)).toHaveCount(3); await page.waitForTimeout(180); await check() }
  await hands.tap(hands.button('Elimina').or(hands.button('Togli dalla mia mappa'))); await hands.tap(await hands.emptySpot())
  await hands.enter((await hands.state()).spaces[0].path)
  for (const i of (await hands.state()).items.filter((i) => i.type === 'note' && i.w > 40 && i.x > 0 && i.x < width && i.y > 80 && i.y < height - 90)) { await hands.hold(i); await page.waitForTimeout(180); await check() }
})

test('around: dragging takes them away and moves the thing', async ({ hands, page }) => {
  await hands.enter('Vacanza'); const a = await hands.thing(NOTE), to = await hands.emptySpot()
  await hands.drag(a, [{ ...to, wait: 200 }]); await expect(page.locator('#around')).toBeHidden(); hands.within(1)
  const b = await hands.thing(NOTE); expect(Math.hypot(b.x - to.x, b.y - to.y)).toBeLessThan(3)
})

test('around: with a mouse, drag at once and right click', async ({ hands, page }) => {
  test.skip(hands.touch, 'there is no mouse')
  const a = await hands.space('Idee di Natale')
  await hands.drag(a, [{ x: a.x - 60, y: a.y + 40 }, { x: a.x - 60, y: a.y + 40, wait: 150 }], { grab: 0 })
  const b = await hands.space('Idee di Natale'); expect(b.x - a.x).toBeCloseTo(-60, 0); expect(b.y - a.y).toBeCloseTo(40, 0)
  await page.mouse.click(b.x, b.y, { button: 'right' }); await expect(choices(page)).toHaveCount(3); expect((await hands.state()).here).toBe('')
})

test('around: every kind of thing has its own', async ({ hands, page }) => {
  await hands.enter('Vacanza'); await page.evaluate(() => { Math.random = () => 0.5 }) // not tilted
  await page.locator('#file').setInputFiles([{ name: 'mare.png', mimeType: 'image/png', buffer: await page.screenshot() }])
  await expect.poll(async () => (await hands.thing('mare.png'))?.in).toBe('Vacanza')
  await hands.tap(await hands.thing('mare.png')); await expect(choices(page)).toHaveText(['Avvicina', 'Elimina'])
  const w = (await hands.thing('mare.png')).w; await hands.tap(hands.button('Avvicina')); expect((await hands.thing('mare.png')).w).toBeGreaterThan(w * 1.3)
  await hands.tap(await hands.thing('mare.png')); await hands.tap(hands.button('Elimina'))
  await hands.tap(hands.button('Esci da Vacanza')); await hands.enter('Vacanza')
  await page.locator('#file').setInputFiles([{ name: 'conti.txt', mimeType: 'text/plain', buffer: Buffer.from('1+1') }])
  await expect.poll(async () => (await hands.thing('conti.txt'))?.in).toBe('Vacanza')
  await hands.tap(await hands.thing('conti.txt')); await expect(choices(page)).toHaveText(['Scarica', 'Elimina'])
  const [d] = await Promise.all([page.waitForEvent('download'), hands.tap(hands.button('Scarica'))]); expect(d.suggestedFilename()).toBe('conti.txt')
  const bg = async () => (await hands.thing(NOTE)).o.bg, before = await bg()
  await hands.tap(await hands.thing(NOTE)); await hands.tap(hands.button('Colora')); expect(await bg()).not.toBe(before)
  await hands.tap(hands.button('Modifica')); await expect(page.getByLabel('Testo della nota')).toBeFocused()
})

test('throw: a thing thrown away is deleted', async ({ hands }) => {
  await hands.enter('Vacanza')
  await throwAway(hands, await hands.thing(NOTE)); hands.within(1); expect(await hands.thing(NOTE)).toBeUndefined()
  await hands.tap(hands.button('Annulla')); hands.within(2); expect((await hands.thing(NOTE)).in).toBe('Vacanza')
})

test('throw: let go gently near the edge, it stays', async ({ hands, page }) => {
  await hands.enter('Vacanza'); const { width } = page.viewportSize(), a = await hands.thing(NOTE)
  await hands.drag(a, [{ x: width - 40, y: a.y, wait: 160 }]); expect(await hands.thing(NOTE)).toBeDefined()
})

test('throw: a space too', async ({ hands }) => {
  const a = await hands.space('Idee di Natale')
  await throwAway(hands, a); hands.within(1); expect(await hands.space('Idee di Natale')).toBeUndefined()
  await hands.tap(hands.button('Annulla')); const b = await hands.space('Idee di Natale')
  expect(Math.hypot(a.x - b.x, a.y - b.y), 'it comes back where it was').toBeLessThan(2)
})

test('undo: thirty seconds, one thing at a time', async ({ hands, page }) => {
  await page.clock.install(); await hands.enter('Vacanza')
  const [a, b] = (await hands.state()).items.filter((i) => i.in === 'Vacanza' && i.type === 'note').map((i) => i.text), undo = hands.button('Annulla')
  for (const t of [a, b]) { await hands.tap(await hands.thing(t)); await hands.tap(hands.button('Elimina')) }
  await hands.tap(undo); expect(await hands.thing(b)).toBeDefined(); expect(await hands.thing(a)).toBeUndefined()
  await hands.tap(undo); expect(await hands.thing(a)).toBeDefined(); await expect(undo).toBeHidden()
  await hands.tap(await hands.thing(a)); await hands.tap(hands.button('Elimina'))
  const k = await undo.boundingBox(); expect(Math.max(k.width, k.height)).toBeLessThanOrEqual(64)
  await page.clock.fastForward(27_000); await expect(undo).toBeVisible()
  await page.clock.fastForward(4_000); await expect(undo).toBeHidden(); expect(await hands.thing(a)).toBeUndefined()
})

/** A picture in the space one is in, twice as wide as it is tall, as tilted as asked. */
async function picture(hands, page, name = 'mare.png') {
  await page.locator('#file').setInputFiles([{ name, mimeType: 'image/png', buffer: Buffer.from(await page.evaluate(() => { const c = document.createElement('canvas'); c.width = 400; c.height = 200; const g = c.getContext('2d'); g.fillStyle = '#7bc4e8'; g.fillRect(0, 0, 400, 200); return c.toDataURL().split(',')[1] }), 'base64') }])
  await expect.poll(async () => (await hands.thing(name))?.in).toBe('Vacanza')
  return hands.thing(name)
}
const handle = (page) => page.locator('#shape')
/** Pulls the handle to that angle and that many times the distance. */
async function pull(hands, page, p, scale, angle) {
  const k = await handle(page).boundingBox(), x = k.x + k.width / 2, y = k.y + k.height / 2, d = Math.hypot(x - p.x, y - p.y) * scale, a = Math.atan2(y - p.y, x - p.x) + angle
  await hands.drag({ x, y }, [{ x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d }], { grab: 0 })
  return hands.thing('mare.png')
}

test('shape: straighten shows only on what is tilted', async ({ hands, page }) => {
  await hands.enter('Vacanza'); await page.evaluate(() => { Math.random = () => 0.9 })
  const p = await picture(hands, page); expect(p.o.rot).not.toBe(0)
  await hands.tap(p); await expect(choices(page)).toHaveText(['Avvicina', 'Allinea', 'Elimina'])
  await hands.tap(hands.button('Allinea')); hands.within(2); expect((await hands.thing('mare.png')).o.rot).toBe(0)
  await expect(choices(page)).toHaveText(['Avvicina', 'Elimina'])
})

test('shape: one gesture on the handle makes it bigger and turns it', async ({ hands, page }) => {
  await hands.enter('Vacanza'); await page.evaluate(() => { Math.random = () => 0.5 })
  const p = await picture(hands, page); await hands.tap(p); await expect(handle(page)).toBeVisible()
  const q = await pull(hands, page, p, 1.4, 0.5); hands.within(2)
  expect(q.w / p.w).toBeCloseTo(1.4, 1); expect(q.o.rot).toBeCloseTo(0.5, 1); expect(Math.hypot(q.x - p.x, q.y - p.y), 'it stays in its place').toBeLessThan(1)
  await expect(choices(page)).toHaveText(['Avvicina', 'Allinea', 'Elimina'])
  expect((await pull(hands, page, p, 0.8, -0.47)).o.rot, 'nearly straight becomes straight').toBe(0)
  await hands.tap(await hands.emptySpot()); await hands.tap(await hands.thing(NOTE)); await expect(handle(page), 'a note has nothing to turn').toBeHidden()
})

test('shape: two fingers on a picture just touched', async ({ hands, page }) => {
  test.skip(!hands.touch, 'there are no fingers')
  await hands.enter('Vacanza'); const p = await picture(hands, page), zoom = async () => (await hands.state()).zoom, before = await zoom()
  await hands.tap(p); await hands.pinch(p, 1.5); hands.within(2)
  expect((await hands.thing('mare.png')).w / p.w).toBeCloseTo(1.5, 1); expect(await zoom()).toBe(before)
  await hands.tap(await hands.emptySpot()); await hands.pinch(p, 1.5)
  expect(await zoom(), 'otherwise they are for the map').toBeGreaterThan(before * 1.2)
})

test('shape: a turned picture is touched where it is seen', async ({ hands, page }) => {
  await hands.enter('Vacanza'); await page.evaluate(() => { Math.random = () => 0.5 })
  const p = await picture(hands, page); await hands.tap(p); const q = await pull(hands, page, p, 1.5, Math.PI / 2)
  expect(q.o.rot).toBeCloseTo(Math.PI / 2, 5); await hands.tap(await hands.emptySpot())
  await hands.tap({ x: q.x, y: q.y - q.w * 0.42 }); await expect(handle(page), 'the far end, now on top').toBeVisible()
})
