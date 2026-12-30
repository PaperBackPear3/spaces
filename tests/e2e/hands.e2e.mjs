// The others' hands, through our server. Who may come in is proved in server/tests: here is what people see.
import { named } from './people.mjs'
import { expect, handsOn, sent, sync, test, together } from './served.mjs'

/** The hand moves over the map without touching anything: with a finger it has to touch, so it draws a small circle and comes back. */
async function point(who, { x, y }) {
  if (!who.touch) { for (let i = 0; i <= 6; i++) { await who.page.mouse.move(x - 30 + i * 5, y); await who.page.waitForTimeout(30) } return }
  const t = (type, touchPoints) => who.cdp.send('Input.dispatchTouchEvent', { type, touchPoints })
  await t('touchStart', [{ x, y }]); await t('touchEnd', [])
}
const box = async (who) => { const b = await handsOn(who).first().boundingBox(); return { x: b.x, y: b.y } }
/** Where a point of the space is on somebody's screen. */
const on = async (who, u, v) => { const s = await who.space('Vacanza'); return { x: s.x + u * s.r, y: s.y + v * s.r } }

test('hands: each sees the hand of the other move, with the name', async ({ person, drive, server }) => {
  test.setTimeout(60_000)
  const { anna, bea } = await together({ person, drive })
  await point(bea, await on(bea, 0.3, 0.2))
  await expect(handsOn(anna)).toHaveCount(1); await expect(handsOn(anna)).toHaveText('BEA')
  // in the same place of the space, whatever the size of the screen
  const want = async () => { const a = await box(anna), b = await on(anna, 0.3, 0.2); return Math.hypot(a.x - b.x, a.y - b.y) }
  await expect.poll(want).toBeLessThan(4)
  await point(anna, await on(anna, -0.3, 0)); await expect(handsOn(bea)).toHaveText('ANNA')
  await point(bea, await on(bea, -0.2, -0.3)); await expect.poll(async () => { const a = await box(anna), b = await on(anna, -0.2, -0.3); return Math.hypot(a.x - b.x, a.y - b.y) }).toBeLessThan(4)
  // two devices never talk to each other, and nobody's address is anywhere
  expect(await anna.page.evaluate(() => window.__calls)).toBe(0); expect(await bea.page.evaluate(() => window.__calls)).toBe(0)
  expect(await anna.page.content(), 'one sees only one\'s own email').not.toContain('bea@example.com'); expect(await bea.page.content()).not.toContain('anna@example.com')
  expect(server.asked.filter((a) => !a.startsWith('GET https://www.googleapis.com/drive/v3/') && !a.startsWith('POST https://oauth2.googleapis.com/'))).toEqual([])
  // who goes out takes the hand away
  await bea.tap(bea.page.getByRole('button', { name: /^Esci da/ })); await expect(handsOn(anna)).toHaveCount(0)
})

test('hands: whose access is closed goes out', async ({ person, drive }) => {
  test.setTimeout(60_000)
  const { anna, bea, folder } = await together({ person, drive })
  await point(bea, await on(bea, 0.3, 0)); await expect(handsOn(anna)).toHaveCount(1)
  drive.files.get(folder).shared.delete('bea')
  // the next ticket is refused, and without one the room does not let her come back. That the time is up within five minutes is in server/tests/table.test.ts
  await bea.page.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')) })
  await expect(handsOn(anna)).toHaveCount(0)
  const no = bea.page.waitForResponse((r) => r.url().endsWith('/hands/ticket') && r.request().method() === 'POST')
  await bea.page.evaluate(() => { Object.defineProperty(document, 'hidden', { value: false, configurable: true }); document.dispatchEvent(new Event('visibilitychange')) })
  expect((await no).status()).toBe(403)
  await point(bea, await on(bea, 0, 0.3)); await bea.page.waitForTimeout(400); await expect(handsOn(anna)).toHaveCount(0)
})

test('hands: a hand takes no tap, goes with the map and fades when still', async ({ person, drive }) => {
  test.setTimeout(60_000)
  const { anna, bea } = await together({ person, drive })
  await anna.tap(anna.button('Aggiungi')); await anna.tap(anna.button('Scrivi')); await anna.page.keyboard.type('porto le carte'); await anna.page.getByLabel('Testo della nota').blur()
  const s = await anna.space('Vacanza'), note = await anna.thing('porto le carte')
  await point(bea, await on(bea, (note.x - s.x) / s.r, (note.y - s.y) / s.r)); await expect(handsOn(anna)).toHaveCount(1)
  await expect.poll(async () => { const h = await box(anna); return Math.hypot(h.x - note.x, h.y - note.y) }).toBeLessThan(4)
  expect(await anna.page.evaluate(({ x, y }) => document.elementFromPoint(x + 4, y + 6).id, note)).toBe('map')
  await anna.tap(note); await expect(anna.button('Copia')).toBeVisible(); await anna.page.keyboard.press('Escape')
  // it stays on what it was pointing at, also when it has stopped and nothing else would draw it again
  await anna.page.waitForTimeout(1200)
  const was = await anna.thing('porto le carte')
  await anna.pinch({ x: s.x - 90, y: s.y - 90 }, 1.4)
  await expect.poll(async () => { const n = await anna.thing('porto le carte'); return Math.hypot(n.x - was.x, n.y - was.y) }).toBeGreaterThan(20)
  await expect.poll(async () => { const h = await box(anna), n = await anna.thing('porto le carte'); return Math.hypot(h.x - n.x, h.y - n.y) }).toBeLessThan(4)
  await anna.page.screenshot({ path: test.info().outputPath('hand.png') })
  await expect(handsOn(anna)).toHaveCount(0, { timeout: 13_000 })
  await point(bea, await on(bea, 0.1, 0.1)); await expect(handsOn(anna)).toHaveCount(1) // and it comes back
})

test('hands: nothing leaves while alone, hidden or only looking', async ({ person, drive, server }) => {
  test.setTimeout(60_000)
  const { anna, bea, doc, folder } = await together({ person, drive })
  await point(bea, await on(bea, 0.3, 0)); await expect(handsOn(anna)).toHaveCount(1); expect(await sent(bea)).toBeGreaterThan(0)
  await bea.tap(bea.page.getByRole('button', { name: /^Esci da/ })); await expect(handsOn(anna)).toHaveCount(0)
  const alone = await sent(anna); await point(anna, await on(anna, 0.2, 0.2)); await point(anna, await on(anna, -0.2, 0.2)); await anna.page.waitForTimeout(300); expect(await sent(anna)).toBe(alone)
  // out of the space, or with the page hidden, there is no connection at all
  const before = await sent(bea); await point(bea, await bea.emptySpot()); await bea.page.waitForTimeout(300); expect(await sent(bea)).toBe(before)
  // who has only the link asks the server nothing
  drive.share(folder, 'anyone', 'reader')
  const pack = [...drive.files.values()].find((f) => f.appProperties.kind === 'pack' && f.parents.includes(folder)).id, asked = server.asked.length
  const carlo = await person('carlo', `#look=drive.${doc}.${pack}`), calls = []
  carlo.page.on('request', (r) => { if (r.url().startsWith(server.url)) calls.push(r.url()) })
  await expect.poll(async () => (await carlo.state()).here).toBe('Vacanza'); await point(carlo, await on(carlo, 0.1, 0)); await carlo.page.waitForTimeout(500)
  expect(await carlo.page.evaluate(() => window.__sent)).toEqual([]); expect(calls).toEqual([]); expect(server.asked.length).toBe(asked)
})

test('hands: with tiles it points at the same thing on screens of another shape', async ({ person, drive, viewport }) => {
  test.setTimeout(60_000)
  const { anna, bea } = await together({ person, drive }, { viewport: { width: viewport.height, height: viewport.width } })
  for (const name of ['Tenda', 'Lago', 'Bosco']) {
    await anna.tap(anna.button('Aggiungi')); await anna.tap(anna.page.locator('#menu').getByRole('button', { name: 'Spazio' }))
    await anna.tap(anna.page.getByLabel('Nome dello spazio')); await anna.page.keyboard.type(name); await anna.page.keyboard.press('Enter'); await anna.tap(anna.page.locator('#exit'))
  }
  await sync(anna); await expect(async () => { await sync(bea); expect(await bea.space('Vacanza / Bosco')).toBeTruthy() }).toPass({ timeout: 8000 })
  await bea.tap(bea.page.locator('#crayon')); await bea.tap(bea.button('Mattonelle')); await bea.tap(bea.page.locator('#crayon')); await bea.settle()
  const where = async (who, name) => { const s = await who.space('Vacanza'), k = await who.space(`Vacanza / ${name}`); return { x: (k.x - s.x) / s.r, y: (k.y - s.y) / s.r } }
  const a = await where(anna, 'Lago'), b = await where(bea, 'Lago'); expect(Math.hypot(a.x - b.x, a.y - b.y), 'or this test says nothing').toBeGreaterThan(0.1)
  const lake = await bea.space('Vacanza / Lago'); await point(bea, { x: lake.x + 6, y: lake.y + 6 }); await expect(handsOn(anna)).toHaveCount(1)
  await expect.poll(async () => { const h = await box(anna); return anna.page.evaluate(({ x, y }) => window.spaces.at(x, y), h) }).toBe('Vacanza / Lago')
})

test('hands: with several panes there are none, and nothing leaves', async ({ person, drive }) => {
  test.setTimeout(60_000)
  const { anna, bea } = await together({ person, drive })
  await anna.tap(anna.page.locator('#exit')); await named(anna, 'Altro')
  for (const n of ['Vacanza', 'Altro']) { await anna.hold(await anna.space(n)); await anna.tap(anna.page.locator('#around').getByRole('button', { name: 'Fissa' })) }
  await anna.page.waitForTimeout(700); await anna.enter('Vacanza')
  await point(bea, await on(bea, 0.2, 0)); await expect(handsOn(anna)).toHaveCount(1); await point(anna, await on(anna, 0.2, 0)); await expect(handsOn(bea)).toHaveCount(1)
  await anna.tap((await anna.page.evaluate(() => window.spaces.many())).all); await anna.settle(); expect((await anna.state()).here, 'still in it, in its pane').toBe('Vacanza')
  await expect(handsOn(anna)).toHaveCount(0); await expect(handsOn(bea)).toHaveCount(0); const before = await sent(anna)
  await point(bea, await on(bea, -0.2, 0)); const p = (await anna.page.evaluate(() => window.spaces.panes())).find((p) => p.place === 'Vacanza').box; await point(anna, { x: p.x + p.w / 2, y: p.y + p.h / 2 }); await anna.page.waitForTimeout(500)
  expect(await sent(anna)).toBe(before); await expect(handsOn(anna)).toHaveCount(0)
  // back to one, they are there again
  await anna.page.keyboard.press('Escape'); await anna.settle(); await expect.poll(async () => (await anna.state()).here).toBe('Vacanza')
  await expect(async () => { await point(bea, await on(bea, 0.1, 0.2)); await expect(handsOn(anna)).toHaveCount(1, { timeout: 500 }) }).toPass({ timeout: 8000 })
})

test('hands: with less motion nothing glides', async ({ person, drive }) => {
  test.setTimeout(60_000)
  const { anna, bea } = await together({ person, drive }, { reducedMotion: 'reduce' })
  await point(anna, await on(anna, 0, 0)); await expect(handsOn(bea)).toHaveCount(1)
  await bea.page.evaluate(() => { window.__places = new Set(); const look = () => { window.__places.add(document.querySelector('#hands > div')?.style.transform); requestAnimationFrame(look) }; look() })
  for (let i = 0; i < 10; i++) { await point(anna, await on(anna, i / 30, 0)); await anna.page.waitForTimeout(60) }
  const n = await bea.page.evaluate(() => window.__places.size); expect(n).toBeLessThanOrEqual(6)
  await expect.poll(async () => { const h = await box(bea), b = await on(bea, 0.3, 0); return Math.hypot(h.x - b.x, h.y - b.y) }, { timeout: 4000 }).toBeLessThan(4)
})

test('hands: when the server goes away the space works and the names stay', async ({ person, drive, server }) => {
  test.setTimeout(60_000)
  const { anna, bea } = await together({ person, drive }, { problemsAllowed: false })
  await point(bea, await on(bea, 0.3, 0)); await expect(handsOn(anna)).toHaveCount(1)
  await server.stop(); await expect(handsOn(anna)).toHaveCount(0)
  await expect(anna.page.locator('#here')).toHaveText('BEA è qui', { timeout: 15_000 })
  await bea.tap(bea.button('Aggiungi')); await bea.tap(bea.button('Scrivi')); await bea.page.keyboard.type('ci sono ancora'); await bea.page.getByLabel('Testo della nota').blur(); await sync(bea)
  await expect(async () => { await sync(anna); expect(await anna.thing('ci sono ancora')).toBeTruthy() }).toPass({ timeout: 8000 })
})
