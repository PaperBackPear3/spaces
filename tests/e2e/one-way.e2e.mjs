// The same sign for the same thing, everywhere: tasks/028.
import { mkdir } from 'node:fs/promises'
import { expect, test } from './hands.mjs'
import { ownSpace, test as people } from './people.mjs'

const drawing = (l) => l.locator('svg').innerHTML(), red = (l) => l.evaluate((e) => { const [r, g, b] = getComputedStyle(e).color.match(/\d+/g).map(Number); return r > g + 60 && r > b + 60 })
const around = (page) => page.locator('#around > *'), last = (page) => around(page).last(), toast = (page) => page.locator('#toast')
const picture = async (page, info, name) => { await mkdir(info.outputDir, { recursive: true }); await page.screenshot({ path: info.outputPath(`${name}.png`) }) }
/** In sight, big enough for a finger, and nothing over it. */
async function canBeTouched(page, b) {
  await expect(b).toBeInViewport({ ratio: 1 }); const r = await b.boundingBox(); expect(Math.min(r.width, r.height)).toBeGreaterThanOrEqual(44)
  expect(await b.evaluate((e) => { const { x, y, width, height } = e.getBoundingClientRect(); return e.contains(document.elementFromPoint(x + width / 2, y + height / 2)) }), 'nothing is over it').toBe(true)
}

test('one way: the bin and the red are only for what is deleted', async ({ hands, page }, info) => {
  await hands.hold(await hands.space('Idee di Natale')); await expect(last(page)).toHaveText('Elimina'); expect(await red(last(page))).toBe(true); const bin = await drawing(last(page))
  await hands.tap(await hands.emptySpot()); await hands.hold(await hands.space('Ricette')); await expect(last(page)).toHaveText('Togli'); await expect(last(page)).toHaveAccessibleName('Togli dalla mia mappa')
  expect(await red(last(page))).toBe(false); const off = await drawing(last(page)); expect(off).not.toBe(bin); expect(off).not.toBe(await drawing(around(page).first())); await picture(page, info, 'off')
  // several: with the shared ones alone they only go off the map
  const many = page.locator('#manyDelete'); await hands.tap(hands.button('Scegline altre')); await expect(many).toHaveText('Togli'); await expect(many).toHaveAccessibleName('Togli dalla mia mappa'); expect(await red(many)).toBe(false); expect(await drawing(many)).toBe(off)
  await hands.tap(await hands.space('Idee di Natale')); await expect(many).toHaveText('Elimina'); await expect(many).toHaveAccessibleName('Elimina'); expect(await red(many)).toBe(true); expect(await drawing(many)).toBe(bin)
  await hands.tap(await hands.space('Idee di Natale')); await hands.tap(many); await expect(toast(page)).toContainText('Tolto dalla tua mappa'); expect(await hands.space('Ricette')).toBeUndefined()
  await hands.tap(hands.button('Annulla')); expect(await hands.space('Ricette')).toBeDefined()
  // the key does what the last button does, whatever its colour
  await hands.hold(await hands.space('Ricette')); await page.keyboard.press('Delete'); await expect(toast(page)).toContainText('Tolto dalla tua mappa'); expect(await hands.space('Ricette')).toBeUndefined()
})

test('one way: a page has the X', { tag: '@layout' }, async ({ hands, page }) => {
  const X = await page.locator('#dumpClose svg').innerHTML()
  const closes = async (b, what) => { await canBeTouched(page, b); expect(await drawing(b)).toBe(X); await expect(what.getByRole('button', { name: 'Fatto' })).toHaveCount(0); await hands.tap(b); await expect(what).toBeHidden() }
  await hands.tap(hands.button('Apri il dump')); await closes(hands.button('Chiudi il dump'), page.locator('#dump'))
  await hands.tap(hands.button('Profilo e impostazioni')); await closes(hands.button('Chiudi le impostazioni'), page.locator('#settings'))
  await hands.enter('Vacanza'); await page.locator('#file').setInputFiles([{ name: 'conti.txt', mimeType: 'text/plain', buffer: Buffer.from('1+1') }]); await expect.poll(() => hands.state().then((s) => s.items.some((i) => i.type === 'file' && i.in === 'Vacanza'))).toBe(true)
  await hands.twice((await hands.state()).items.filter((i) => i.type === 'file' && i.in === 'Vacanza').at(-1)); await closes(page.locator('#viewer').getByRole('button', { name: 'Chiudi' }), page.locator('#viewer'))
})

test('one way: a tool has its Done', { tag: '@layout' }, async ({ hands, page }, info) => {
  const done = page.getByRole('button', { name: 'Fatto', exact: true })
  const closes = async (what, name) => { await expect(done).toHaveCount(1); await canBeTouched(page, done); await picture(page, info, name); hands.count = 0; await hands.tap(done); hands.within(1); await expect(what).toBeHidden(); await expect(done).toHaveCount(0) }
  // several things
  await hands.hold(await hands.space('Vacanza')); await hands.tap(hands.button('Scegline altre')); await expect(page.locator('#manyCount')).toHaveText('1 selezionata'); await closes(page.locator('#many'), 'many'); expect((await hands.state()).picked).toEqual([])
  // drawing
  await hands.enter('Vacanza'); await hands.tap(hands.button('Aggiungi')); await hands.tap(hands.button('Disegna')); await closes(page.locator('#look'), 'drawing')
  await hands.tap(hands.button('Esci da Vacanza'))
  // one's own shape: only the drawing and the way out
  const before = await hands.state(), how = page.getByRole('status').filter({ hasText: 'Disegna una forma' })
  await hands.tap(page.locator('#crayon')); const own = () => hands.button('Disegnala')
  if (!(await own().count())) await hands.hold(hands.button('Pastello')); await own().evaluate((b) => b.scrollIntoView({ block: 'nearest', inline: 'nearest' })); await hands.tap(own())
  await expect(how).toBeVisible(); await expect(page.locator('#dock')).toBeHidden(); await closes(how, 'shape')
  await expect(page.locator('#dock')).toBeVisible(); expect((await hands.state()).look).toEqual(before.look); await hands.enter('Vacanza')
})

people('one way: a tool has its Done, the invitation too', async ({ person }, info) => {
  const anna = await ownSpace(person), { page } = anna, done = page.locator('#invite').getByRole('button', { name: 'Fatto', exact: true })
  await anna.tap(anna.button('Condividi')); await canBeTouched(page, done); await picture(page, info, 'invite'); anna.count = 0; await anna.tap(done); anna.within(1)
  await expect(page.locator('#invite')).toBeHidden(); await anna.keyboardClosed(); expect((await anna.state()).here).toBe('Orto')
})

test('one way: paste is in the menu only where it pastes', async ({ hands, page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']); await page.evaluate(() => navigator.clipboard.writeText('incollato in quel punto'))
  const menu = page.locator('#menu > *'), paste = page.locator('#menu').getByRole('button', { name: 'Incolla', exact: true })
  await hands.enter('Vacanza'); await hands.tap(hands.button('Aggiungi')); await expect(menu).toHaveCount(9); await expect(paste).toHaveCount(0); await expect(hands.button('Incolla dagli appunti'), 'it is right beside').toBeVisible(); await page.keyboard.press('Escape')
  await hands.button('Aggiungi').focus(); await page.keyboard.press('Enter'); await expect(menu).toHaveCount(9); await page.keyboard.press('Escape')
  const p = await hands.emptySpot({ inside: true }); await hands.twice(p); await expect(menu).toHaveCount(10); await hands.tap(paste)
  await expect.poll(async () => (await hands.thing('incollato in quel punto'))?.in).toBe('Vacanza'); const n = await hands.thing('incollato in quel punto'); expect(Math.hypot(n.x - p.x, n.y - p.y)).toBeLessThan(3)
  if (!hands.touch) { await page.keyboard.press('Escape'); const q = await hands.emptySpot({ inside: true }); await page.mouse.click(q.x, q.y, { button: 'right' }); await expect(paste).toBeVisible() }
})

test('one way: in the dump, the same round buttons', { tag: '@layout' }, async ({ hands, page, context }, info) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']); await page.evaluate(() => navigator.clipboard.writeText('dal dump'))
  const how = (l) => l.evaluate((e) => { const { width, height } = e.getBoundingClientRect(), s = getComputedStyle(e); return [width, height, s.borderRadius, s.backgroundColor, s.fontSize, e.querySelector('svg').innerHTML] })
  await hands.enter('Vacanza'); await hands.twice(await hands.emptySpot({ inside: true })); const there = page.locator('#menu'), is = async (l, name) => how(l.getByRole('button', { name, exact: true })), menu = [await is(there, 'Incolla'), await is(there, 'Foto o file')]
  await page.keyboard.press('Escape'); await hands.tap(hands.button('Apri il dump')); const dock = page.locator('#dumpDock')
  expect([await is(dock, 'Incolla'), await is(dock, 'Foto o file')]).toEqual(menu); await canBeTouched(page, dock.getByRole('button', { name: 'Incolla' })); await canBeTouched(page, dock.getByRole('button', { name: 'Foto o file' })); await picture(page, info, 'dump')
  const n = (await hands.state()).dump; await hands.tap(dock.getByRole('button', { name: 'Incolla' })); await expect.poll(async () => (await hands.state()).dump).toBe(n + 1)
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), hands.tap(dock.getByRole('button', { name: 'Foto o file' }))]); expect(chooser.isMultiple()).toBe(true)
})
