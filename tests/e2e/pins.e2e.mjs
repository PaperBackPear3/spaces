import { test, expect } from './hands.mjs'
import { doc, nine, test as saved } from './saved.mjs'

// a space kept at hand: a circle at the bottom, which is the space itself, only nearer
const DEEP = 'Vacanza / Dove dormire', pins = async (hands) => (await hands.state()).pins, names = async (hands) => (await pins(hands)).map((p) => p.name)
const pin = async (hands, name) => (await pins(hands)).find((p) => p.name === name), circle = (hands, name) => hands.button(`Apri ${name}`)
async function pinned(hands, ...list) { for (const n of list) { await hands.hold(await hands.space(n)); await hands.tap(hands.page.locator('#around').getByRole('button', { name: 'Fissa' })) } await still(hands); hands.count = 0 }
/** The row is small again. */
const still = async (hands) => { if (!hands.touch) await hands.page.mouse.move(5, hands.page.viewportSize().height / 2); await hands.page.waitForTimeout(700); await hands.settle() }
const out = async (hands) => { while ((await hands.state()).here) await hands.tap(hands.page.locator('#exit')) }
const near = (a, b, d = 3) => Math.hypot(a.x - b.x, a.y - b.y) < d
const down = async (hands, { x, y }, p = { x, y }) => (hands.touch ? hands.cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [p] }) : (await hands.page.mouse.move(p.x, p.y), await hands.page.mouse.down()))
const move = (hands, p) => (hands.touch ? hands.cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [p] }) : hands.page.mouse.move(p.x, p.y))
const up = (hands) => (hands.touch ? hands.cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }) : hands.page.mouse.up())
const quick = async (hands, p) => { await down(hands, p); await up(hands) }
/** Picked up and taken over there, without letting go. */
async function carry(hands, from, ...to) { await down(hands, { x: from.x, y: from.y }); await hands.page.waitForTimeout(550); await move(hands, { x: from.x + 6, y: from.y - 9 }); await hands.page.waitForTimeout(260); let p = from; for (const t of to) { const q = typeof t === 'function' ? await t() : t; for (let i = 1; i <= 8; i++) await move(hands, { x: p.x + ((q.x - p.x) * i) / 8, y: p.y + ((q.y - p.y) * i) / 8 }); p = q; await hands.page.waitForTimeout(260) } }
/** A place on the row, as it is when something is in the hand. */
const place = (hands, name, dx = 0) => async () => { const p = await pin(hands, name); return { x: p.x + dx, y: p.y } }

test('pins: pin is around a space, the name is changed from inside', { tag: '@layout' }, async ({ hands, page }) => {
  await hands.hold(await hands.space('Idee di Natale')); await expect(page.locator('#around > *')).toHaveText(['Apri', 'Fissa', 'Modifica', 'Elimina']); await page.keyboard.press('Escape')
  await hands.enter('Idee di Natale'); await hands.tap(page.getByLabel('Nome dello spazio')); hands.within(1); await page.keyboard.press('ControlOrMeta+a'); await page.keyboard.type('Regali'); await page.keyboard.press('Enter'); await hands.keyboardClosed()
  await hands.tap(page.locator('#exit')); expect(await hands.space('Regali')).toBeDefined(); await hands.tap(hands.button('Annulla')); expect(await hands.space('Idee di Natale')).toBeDefined()
})

test('pins: three ways to pin', { tag: '@layout' }, async ({ hands, page }) => {
  await hands.hold(await hands.space('Vacanza')); await hands.tap(hands.button('Fissa')); hands.within(2); expect(await names(hands)).toEqual(['Vacanza'])
  await hands.hold(await hands.space('Vacanza')); await expect(page.locator('#around').getByRole('button', { name: 'Sgancia' })).toBeVisible(); await page.keyboard.press('Escape')
  await hands.enter('Idee di Natale'); const b = page.locator('#pin'); await expect(b).toHaveAccessibleName('Fissa'); await hands.tap(b); hands.within(1); expect(await names(hands)).toEqual(['Vacanza', 'Idee di Natale'])
  await expect(b).toHaveAccessibleName('Sgancia'); await expect(b).toHaveAttribute('aria-pressed', 'true'); await hands.tap(b); expect(await names(hands)).toEqual(['Vacanza']); await hands.tap(hands.button('Annulla')); expect(await names(hands)).toEqual(['Vacanza', 'Idee di Natale'])
  const box = await b.boundingBox(); expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44)
  await out(hands); hands.count = 0; const s = await hands.space('Spazio con Marco'); await carry(hands, s, place(hands, 'Idee di Natale'), place(hands, 'Idee di Natale', 40)); await up(hands); await hands.settle()
  expect(await names(hands)).toEqual(['Vacanza', 'Idee di Natale', 'Spazio con Marco']); expect(near(await hands.space('Spazio con Marco'), s), 'the space is where it was').toBe(true)
})

test('pins: the first time it says where it went', async ({ hands, page }) => {
  const said = page.locator('#toast'); await hands.hold(await hands.space('Vacanza')); await hands.tap(hands.button('Fissa')); await expect(said).toContainText('fissato in basso'); await expect(said).toContainText('Sgancia')
  // what it says is not in the way, and goes away when it is not true any more
  const b = await said.boundingBox(); expect(await page.evaluate(([x, y]) => document.elementFromPoint(x, y).id, [b.x + b.width / 2, b.y + b.height / 2])).toBe('map'); await hands.tap(hands.button('Annulla')); await expect(said).not.toHaveClass(/on/); await hands.hold(await hands.space('Vacanza')); await hands.tap(hands.button('Fissa'))
  await hands.hold(await hands.space('Idee di Natale')); await hands.tap(hands.button('Fissa')); await expect(said).toHaveText('Fissato')
})

test('pins: five at most', { tag: '@layout' }, async ({ hands, page }) => {
  const tops = (await hands.state()).spaces.filter((s) => !s.path.includes(' / ')).map((s) => s.path); expect(tops.length).toBeGreaterThan(5)
  // all of them in sight
  const { width, height } = page.viewportSize(); await hands.pinch({ x: width / 2, y: height * 0.4 }, 0.62)
  for (const n of tops.slice(0, 5)) { await hands.hold(await hands.space(n)); await hands.tap(hands.button('Fissa')) }
  expect(await names(hands)).toEqual(tops.slice(0, 5)); const s = await hands.space(tops[5])
  await hands.hold(s); await hands.tap(hands.button('Fissa')); await expect(page.locator('#toast')).toContainText('prima sganciane uno'); expect((await names(hands)).length).toBe(5)
  await carry(hands, s, place(hands, tops[1], 28)); await up(hands); await hands.settle(); expect(await names(hands)).toEqual(tops.slice(0, 5)); expect(near(await hands.space(tops[5]), s)).toBe(true)
})

test('pins: no row until it is needed', { tag: '@layout' }, async ({ hands, page }) => {
  await expect(page.locator('#pins')).toBeHidden(); const s = await hands.space('Vacanza'), hint = page.getByText('Lascia qui per fissarlo')
  // a note is not something one can pin
  await hands.enter('Vacanza'); const n = (await hands.state()).items.find((i) => i.in === 'Vacanza' && i.type === 'note' && i.x > 20 && i.x < page.viewportSize().width - 20 && i.y > 90 && i.y < page.viewportSize().height - 200) ?? null
  if (n) { await carry(hands, n, { x: n.x + 30, y: n.y + 20 }); await expect(hint).toBeHidden(); await up(hands); await hands.settle() }
  await out(hands); await carry(hands, s, { x: s.x + 30, y: s.y + 30 }); await expect(hint).toBeVisible(); const b = await hint.boundingBox(); await move(hands, { x: b.x + b.width / 2, y: b.y + b.height / 2 }); await expect(hint).toHaveClass('on'); await hands.page.waitForTimeout(130); await up(hands); await hands.settle()
  await expect(hint).toBeHidden(); expect(await names(hands)).toEqual(['Vacanza']); await hands.tap(hands.button('Annulla')); await expect(page.locator('#pins')).toBeHidden()
})

test('pins: among the tiles, one goes on the row or on the map, never both', { tag: '@layout' }, async ({ hands, page }) => {
  const crayon = page.locator('#crayon'); await hands.tap(crayon); await hands.tap(hands.button('Mattonelle')); await hands.tap(crayon); await pinned(hands, 'Vacanza', 'Idee di Natale'); const s = await hands.space('Spazio con Marco'), was = (await hands.state()).spaces.map((k) => [k.path, k.x, k.y])
  await carry(hands, s, place(hands, 'Vacanza'), place(hands, 'Vacanza', 29)); expect((await hands.state()).border, 'no line on the map').toBeFalsy(); await up(hands); await hands.settle()
  expect(await names(hands)).toEqual(['Vacanza', 'Spazio con Marco', 'Idee di Natale']); expect((await hands.state()).spaces.map((k) => [k.path, k.x, k.y])).toEqual(was)
})

test('pins: a deleted space takes its circle away', async ({ hands }) => {
  await pinned(hands, 'Vacanza', 'Idee di Natale'); await hands.hold(await hands.space('Vacanza')); await hands.tap(hands.button('Elimina').or(hands.button('Togli dalla mia mappa'))); expect(await names(hands)).toEqual(['Idee di Natale'])
  await hands.tap(hands.button('Annulla')); await expect.poll(() => names(hands)).toEqual(['Vacanza', 'Idee di Natale']); expect(await hands.space('Vacanza')).toBeDefined()
})

test('pins: moved elsewhere, it is still pinned', async ({ hands, page }) => {
  await pinned(hands, 'La città nebbiosa', 'Idee di Natale'); const [a] = await pins(hands)
  await carry(hands, await hands.space('La città nebbiosa'), place(hands, 'Idee di Natale')); await up(hands); await expect.poll(async () => !!(await hands.space('Idee di Natale / La città nebbiosa'))).toBe(true); await hands.settle()
  expect(await names(hands)).toEqual(['La città nebbiosa', 'Idee di Natale']); expect((await pins(hands))[0].id, 'in another document it is another one').not.toBe(a.id)
  await hands.tap(await pin(hands, 'La città nebbiosa')); expect((await hands.state()).here).toBe('Idee di Natale / La città nebbiosa'); await out(hands)
  await hands.tap(hands.button('Annulla')); await expect.poll(async () => (await pins(hands))[0].id).toBe(a.id); expect(await names(hands)).toEqual(['La città nebbiosa', 'Idee di Natale']); await expect(page.locator('#pins')).toBeVisible()
})

test('pins: a tap goes back where I was', { tag: '@layout' }, async ({ hands, page }) => {
  await pinned(hands, 'Vacanza', 'Idee di Natale'); await hands.enter(DEEP); const was = (await hands.state()).zoom
  await hands.tap(await pin(hands, 'Idee di Natale')); hands.within(1); expect((await hands.state()).here).toBe('Idee di Natale')
  await hands.tap(await pin(hands, 'Vacanza')); const now = await hands.state(); expect(now.here).toBe(DEEP); expect(now.zoom / was).toBeCloseTo(1, 1)
  // twice is once
  await still(hands); const p = await pin(hands, 'Idee di Natale'); await quick(hands, p); await page.waitForTimeout(60); await quick(hands, p); await hands.settle(); expect((await hands.state()).here).toBe('Idee di Natale')
  // where one is already, it goes back to the door
  await hands.tap(await pin(hands, 'Vacanza')); await hands.tap(await pin(hands, 'Vacanza')); expect((await hands.state()).here).toBe('Vacanza')
  await expect(circle(hands, 'Vacanza')).toHaveAttribute('aria-current', 'true'); await expect(circle(hands, 'Idee di Natale')).toHaveAttribute('aria-current', 'false')
})

test('pins: holding shows what can be done', { tag: '@layout' }, async ({ hands, page }) => {
  await pinned(hands, 'Vacanza', 'Idee di Natale'); await hands.hold(await pin(hands, 'Vacanza')); await expect(page.locator('#around > *')).toHaveText(['Apri', 'Affianca', 'Modifica', 'Sgancia']); expect((await hands.state()).said).toBe((await pin(hands, 'Vacanza')).id)
  const name = await page.locator('.pin.said span').boundingBox(); for (const b of await page.locator('#around > *').all()) { const q = await b.boundingBox(); expect(q.y + q.height <= name.y + 1 || q.x >= name.x + name.width - 1 || q.x + q.width <= name.x + 1, 'the name can be read').toBe(true) }
  await hands.tap(hands.button('Sgancia')); hands.within(2); expect(await names(hands)).toEqual(['Idee di Natale']); await expect(page.locator('#toast')).toContainText("Lo spazio resta dov'è"); expect(await hands.space('Vacanza')).toBeDefined()
  await hands.tap(hands.button('Annulla')); expect(await names(hands)).toEqual(['Vacanza', 'Idee di Natale'])
  await hands.hold(await pin(hands, 'Vacanza')); await hands.tap(hands.button('Modifica')); await hands.tap(hands.button('Colore 6')); expect((await hands.space('Vacanza')).seen).toBe('#b3def5'); await page.keyboard.press('Escape')
  await hands.hold(await pin(hands, 'Vacanza')); await hands.tap(hands.button('Apri')); expect((await hands.state()).here).toBe('Vacanza')
})

test('pins: dragged along the row, the order changes', { tag: '@layout' }, async ({ hands, page }) => {
  await pinned(hands, 'Vacanza', 'Idee di Natale', 'Spazio con Marco'); await carry(hands, await pin(hands, 'Vacanza'), place(hands, 'Spazio con Marco')); await up(hands); await hands.settle()
  expect(await names(hands)).toEqual(['Idee di Natale', 'Spazio con Marco', 'Vacanza']); await hands.tap(hands.button('Annulla')); expect(await names(hands)).toEqual(['Vacanza', 'Idee di Natale', 'Spazio con Marco'])
  // on the map it opens there, and the circle is where it was
  const { width, height } = page.viewportSize(); await carry(hands, await pin(hands, 'Vacanza'), { x: width / 2, y: height / 2 }); await up(hands); await still(hands); expect(await names(hands)).toEqual(['Vacanza', 'Idee di Natale', 'Spazio con Marco']); await expect(page.locator('.pane b')).toHaveCount(2); await page.keyboard.press('Escape'); await hands.settle(); await expect(page.locator('.pane b')).toHaveCount(0)
})

test('pins: thrown away, only the circle goes', async ({ hands }) => {
  await pinned(hands, 'Vacanza', 'Idee di Natale'); const s = await hands.space('Vacanza'); await hands.fling(await pin(hands, 'Vacanza'), { x: 0, y: -1 }); expect(await names(hands)).toEqual(['Idee di Natale']); expect(near(await hands.space('Vacanza'), s)).toBe(true)
  await hands.tap(hands.button('Annulla')); expect(await names(hands)).toEqual(['Vacanza', 'Idee di Natale'])
})

test('pins: dropped on a circle, it goes in', { tag: '@layout' }, async ({ hands, page }) => {
  await pinned(hands, 'Vacanza', 'Idee di Natale'); await hands.enter('Idee di Natale'); const n = (await hands.state()).items.find((i) => i.in === 'Idee di Natale' && i.type === 'link')
  await carry(hands, n, place(hands, 'Vacanza')); await expect(page.locator('.pin.over')).toHaveCount(1); await up(hands); await expect.poll(async () => (await hands.state()).items.find((i) => i.id === n.id || i.text === n.text)?.in).toBe('Vacanza'); expect((await hands.state()).here).toBe('Idee di Natale')
  await hands.tap(hands.button('Annulla')); await expect.poll(async () => (await hands.thing(n.text)).in).toBe('Idee di Natale')
  // stopping there opens it, and it is still in the hand
  await still(hands); await carry(hands, await hands.thing(n.text), place(hands, 'Vacanza')); await expect.poll(async () => (await hands.state()).here).toBe('Vacanza'); await hands.settle(); expect((await hands.state()).held).toBe(n.text)
  const { width, height } = page.viewportSize(); await move(hands, { x: width / 2, y: height * 0.4 }); await page.waitForTimeout(150); await up(hands); await expect.poll(async () => (await hands.thing(n.text))?.in ?? '').toMatch(/^Vacanza/)
})

test('pins: a space dropped on a circle goes in, unless it cannot', async ({ hands, page }) => {
  await pinned(hands, 'Vacanza', 'Idee di Natale'); const s = await hands.space('Vacanza')
  await carry(hands, s, place(hands, 'Idee di Natale')); await expect(page.locator('#toast')).toContainText('Resta dov'); await up(hands); await hands.settle(); expect(near(await hands.space('Vacanza'), s)).toBe(true)
  // nor into itself
  await carry(hands, s, place(hands, 'Vacanza')); await page.waitForTimeout(700); await up(hands); await hands.settle(); expect((await hands.state()).here).toBe(''); expect(near(await hands.space('Vacanza'), s)).toBe(true); expect(await names(hands)).toEqual(['Vacanza', 'Idee di Natale'])
})

test('pins: a space between two circles is pinned there', { tag: '@layout' }, async ({ hands }) => {
  await pinned(hands, 'Vacanza', 'Idee di Natale'); const s = await hands.space('Spazio con Marco'); await carry(hands, s, place(hands, 'Vacanza'), place(hands, 'Vacanza', 29)); await up(hands); await hands.settle()
  expect(await names(hands)).toEqual(['Vacanza', 'Spazio con Marco', 'Idee di Natale']); expect(near(await hands.space('Spazio con Marco'), s)).toBe(true); await hands.tap(hands.button('Annulla')); expect(await names(hands)).toEqual(['Vacanza', 'Idee di Natale'])
})

/** Those spaces and things of the map, chosen. */
async function choose(hands, first, ...rest) { await hands.hold(first); await hands.tap(hands.button('Scegline altre')); for (const r of rest) await hands.tap(r) }

test('pins: several dropped on a circle go in', async ({ hands, page }) => {
  await pinned(hands, 'Idee di Natale', 'Cozzaglia'); await hands.enter('Cozzaglia'); const mine = (await hands.state()).items.filter((i) => i.in === 'Cozzaglia').slice(0, 2); expect(mine.length).toBe(2)
  await choose(hands, mine[0], mine[1]); await carry(hands, await hands.thing(mine[0].text), place(hands, 'Idee di Natale')); await up(hands)
  const there = async () => (await hands.state()).items.filter((i) => mine.some((m) => m.text === i.text)); await expect.poll(async () => (await there()).map((i) => i.in)).toEqual(['Idee di Natale', 'Idee di Natale'])
  const [a, b] = mine.map((m) => m), now = await there(), A = now.find((i) => i.text === a.text), B = now.find((i) => i.text === b.text); expect(Math.sign(B.o.x - A.o.x), 'as they were to each other').toBe(Math.sign(b.x - a.x))
  await hands.tap(hands.button('Annulla')); await expect.poll(async () => (await there()).map((i) => i.in)).toEqual(['Cozzaglia', 'Cozzaglia'])
  // a shared one stays outside, and says so
  await page.keyboard.press('Escape'); await out(hands); const v = await hands.space('Vacanza'), c = await hands.space('La città nebbiosa'); await choose(hands, v, c); await carry(hands, await hands.space('Vacanza'), place(hands, 'Idee di Natale')); await up(hands)
  await expect.poll(async () => !!(await hands.space('Idee di Natale / La città nebbiosa'))).toBe(true); expect(near(await hands.space('Vacanza'), v)).toBe(true); await expect(page.locator('#toast')).toContainText('«Vacanza» è condiviso')
})

test('pins: several spaces between two circles are pinned', { tag: '@layout' }, async ({ hands, page }) => {
  await pinned(hands, 'Vacanza', 'Idee di Natale'); await hands.enter('Vacanza'); const all = (await hands.state()), k = all.spaces.filter((s) => s.path.startsWith('Vacanza / ') && s.x > 30 && s.x < page.viewportSize().width - 30), n = all.items.find((i) => i.in === 'Vacanza' && i.type !== 'calendar' && i.x > 20 && i.x < page.viewportSize().width - 20 && i.y > 100 && i.y < page.viewportSize().height - 240)
  expect(k.length).toBeGreaterThan(0); expect(n).toBeTruthy(); await choose(hands, k[0], ...k.slice(1), n); const picked = (await hands.state()).picked.length
  await carry(hands, await hands.space(k[0].path), place(hands, 'Vacanza'), place(hands, 'Vacanza', 29)); await up(hands); await hands.settle()
  expect(await names(hands)).toEqual(['Vacanza', ...k.map((s) => s.name), 'Idee di Natale']); expect(picked).toBe(k.length + 1); await expect(page.locator('#toast')).toContainText('Puoi fissare solo gli spazi'); expect((await hands.state()).items.find((i) => i.id === n.id).in).toBe('Vacanza')
  await hands.tap(hands.button('Annulla')); expect(await names(hands)).toEqual(['Vacanza', 'Idee di Natale'])
})

test('pins: while choosing, a circle goes there', { tag: '@layout' }, async ({ hands, page }) => {
  await pinned(hands, 'Vacanza', 'Idee di Natale'); await choose(hands, await hands.space('Vacanza')); const { picked } = await hands.state(); await still(hands)
  await hands.tap(await pin(hands, 'Idee di Natale')); const s = await hands.state(); expect(s.here).toBe('Idee di Natale'); expect(s.picked).toEqual(picked)
  // and the buttons for what is chosen are not under the row
  const row = await page.locator('#pinPad').boundingBox(); for (const b of await page.locator('#many button').all()) { const q = await b.boundingBox(); expect(q.y + q.height <= row.y + 1 || q.y >= row.y + row.height - 1, 'over or under').toBe(true) }
})

test('pins: a chosen space shows on its circle too', async ({ hands, page }) => {
  await pinned(hands, 'Vacanza', 'Idee di Natale'); await choose(hands, await hands.space('Vacanza')); await expect(page.locator('.pin.chosen')).toHaveCount(1); await expect(page.locator('.pin.chosen')).toHaveAccessibleName('Apri Vacanza'); await page.keyboard.press('Escape'); await expect(page.locator('.pin.chosen')).toHaveCount(0)
})

test('pins: a circle is dragged alone', async ({ hands }) => {
  await pinned(hands, 'Vacanza', 'Idee di Natale'); const v = await hands.space('Vacanza'); await choose(hands, v, await hands.space('Idee di Natale')); const { picked } = await hands.state(); await still(hands)
  await carry(hands, await pin(hands, 'Vacanza'), place(hands, 'Idee di Natale')); await up(hands); await hands.settle(); const s = await hands.state(); expect(s.pins.map((p) => p.name)).toEqual(['Idee di Natale', 'Vacanza']); expect(s.picked).toEqual(picked); expect(near(await hands.space('Vacanza'), v)).toBe(true)
})

test('pins: undone together', async ({ hands }) => {
  await pinned(hands, 'La città nebbiosa', 'Vacanza', 'Idee di Natale'); const v = await hands.space('La città nebbiosa'); await choose(hands, v, await hands.space('Idee di Natale')); await hands.tap(hands.page.locator('#manyDelete')); expect(await names(hands)).toEqual(['Vacanza'])
  await hands.tap(hands.button('Annulla')); await expect.poll(() => names(hands)).toEqual(['La città nebbiosa', 'Vacanza', 'Idee di Natale']); expect(near(await hands.space('La città nebbiosa'), v)).toBe(true)
})

test('pins: the row grows around the pointer', { tag: '@layout' }, async ({ hands, page }) => {
  test.skip(hands.touch, 'a finger does not come near before touching')
  await pinned(hands, 'Vacanza', 'Idee di Natale', 'Spazio con Marco'); const small = await pins(hands); for (const p of small) expect(p.r * 2).toBe(26)
  for (const p of small) {
    await still(hands); await page.mouse.move(p.x, p.y); await page.waitForTimeout(260); const s = await hands.state(), big = s.pins.find((q) => q.id === p.id)
    expect(s.said, 'its name').toBe(p.id); expect(Math.abs(big.x - p.x), 'it has not moved away').toBeLessThan(big.r); expect(big.r * 2).toBeGreaterThan(52); expect(Math.max(...s.pins.map((q) => q.r))).toBeCloseTo(big.r, 1); await expect(page.locator('.pin.said')).toHaveCount(1)
  }
  await still(hands); for (const p of await pins(hands)) expect(p.r * 2).toBe(26)
  await page.mouse.move(small[0].x, small[0].y); await page.mouse.down(); await page.mouse.up(); await hands.settle(); expect((await hands.state()).here).toBe('Vacanza')
})

test('pins: with a finger one tap is enough', { tag: '@layout' }, async ({ hands }) => {
  test.skip(!hands.touch, 'only for a finger'); await pinned(hands, 'Vacanza', 'Idee di Natale', 'Spazio con Marco'); const l = await pins(hands); for (const p of l) expect(p.r * 2).toBe(34); expect(l[1].x - l[0].x).toBeGreaterThanOrEqual(44)
  await quick(hands, { x: l[2].x + 15, y: l[2].y + 12 }); await hands.settle(); expect((await hands.state()).here).toBe('Spazio con Marco')
})

test('pins: sliding a finger along the row', { tag: '@layout' }, async ({ hands, page }) => {
  test.skip(!hands.touch, 'only for a finger'); await pinned(hands, 'Vacanza', 'Idee di Natale', 'Spazio con Marco'); const [a] = await pins(hands)
  const slide = async (to) => { await down(hands, a); for (let i = 1; i <= 6; i++) { const q = await to(); await move(hands, { x: a.x + ((q.x - a.x) * i) / 6, y: a.y + ((q.y - a.y) * i) / 6 }); await page.waitForTimeout(30) } await page.waitForTimeout(200) }
  await slide(place(hands, 'Spazio con Marco')); const s = await hands.state(), last = s.pins.at(-1); expect(s.said).toBe(last.id); expect(last.r * 2).toBeGreaterThan(50); expect(s.pins[0].r).toBeLessThan(last.r); await up(hands); await hands.settle(); expect((await hands.state()).here).toBe('Spazio con Marco')
  // lifted away from it, nothing happens
  await still(hands); await slide(() => ({ x: a.x + 40, y: a.y - 200 })); await up(hands); await hands.settle(); expect((await hands.state()).here).toBe('Spazio con Marco')
})

const five = () => { const docs = nine(); docs.push(); Object.assign(docs[0].objects, Object.fromEntries(docs.slice(1, 6).map((d, i) => [`pin_${d.id}`, doc('x', { p: { type: 'pin', doc: d.id, order: i } }).objects.p]))); return docs }
saved('pins: five fit, and cover no button', { tag: '@layout' }, async ({ visit, page }) => {
  const hands = await visit(five()), l = await pins(hands); expect(l.length).toBe(5); expect((await hands.state()).read, 'nothing is read to show them').toEqual(['map'])
  const clear = async () => { const row = await page.locator('#pinPad').boundingBox(), { width, height } = page.viewportSize(); expect(row.x).toBeGreaterThanOrEqual(0); expect(row.x + row.width).toBeLessThanOrEqual(width); expect(row.y + row.height).toBeLessThanOrEqual(height + 1)
    for (const b of await page.locator('#dock button, #undo, #bar button').all()) { if (!(await b.isVisible())) continue; const q = await b.boundingBox(); expect(q.x + q.width <= row.x + 1 || q.x >= row.x + row.width - 1 || q.y + q.height <= row.y + 1 || q.y >= row.y + row.height - 1, `${await b.getAttribute('aria-label')} is free`).toBe(true) } }
  await clear(); if (!hands.touch) { await page.mouse.move(l[2].x, l[2].y); await page.waitForTimeout(300); await clear() }
})

saved('pins: more than five from two devices, none is lost', async ({ visit }) => {
  const docs = five(); docs[0].objects['pin_Sette'] = doc('x', { p: { type: 'pin', doc: 'Sette', order: 1.5 } }).objects.p; const hands = await visit(docs); expect(await names(hands)).toEqual(['Uno', 'Due', 'Sette', 'Tre', 'Quattro'])
  await hands.hold(await pin(hands, 'Uno')); await hands.tap(hands.button('Sgancia')); expect(await names(hands)).toEqual(['Due', 'Sette', 'Tre', 'Quattro', 'Cinque'])
})

test('pins: with the keyboard', async ({ hands, page }) => {
  await pinned(hands, 'Vacanza', 'Idee di Natale', 'Spazio con Marco'); await page.evaluate(() => document.querySelector('.pin').previousElementSibling); for (let i = 0; i < 40 && !(await page.evaluate(() => document.activeElement.classList.contains('pin'))); i++) await page.keyboard.press('Tab')
  await expect(circle(hands, 'Vacanza')).toBeFocused(); await expect(page.locator('.pin.said')).toHaveAccessibleName('Apri Vacanza'); await page.keyboard.press('ArrowRight'); await expect(circle(hands, 'Idee di Natale')).toBeFocused(); await page.keyboard.press('Enter'); await hands.settle(); expect((await hands.state()).here).toBe('Idee di Natale')
  await expect(circle(hands, 'Idee di Natale')).toBeFocused(); await page.keyboard.press('Delete'); expect(await names(hands)).toEqual(['Vacanza', 'Spazio con Marco']); await expect(circle(hands, 'Spazio con Marco')).toBeFocused(); expect((await hands.state()).items.some((i) => i.in === 'Idee di Natale'), 'the space is still there').toBe(true)
})

test('pins: nothing ends up under the row', { tag: '@layout' }, async ({ hands, page }) => {
  await pinned(hands, 'Vacanza', 'Idee di Natale', 'Spazio con Marco'); const row = await page.locator('#pinPad').boundingBox(), clear = async (where) => { for (const b of await page.locator(where).all()) { if (!(await b.isVisible())) continue; const q = await b.boundingBox(); expect(q.x + q.width <= row.x + 1 || q.x >= row.x + row.width - 1 || q.y + q.height <= row.y + 1 || q.y >= row.y + row.height - 1, `${where}: ${await b.textContent()}`).toBe(true) } }
  await hands.tap(hands.button('Aggiungi')); await clear('#menu > *'); await page.keyboard.press('Escape')
  // the lowest space there is
  const { width, height } = page.viewportSize(), s = (await hands.state()).spaces.filter((k) => !k.path.includes(' / ') && k.x > 20 && k.x < width - 20 && k.y < height - 170).sort((a, b) => b.y - a.y)[0]
  await hands.hold(s); await clear('#around > *, #shape, #pickMore'); await hands.tap(hands.button('Scegline altre')); await still(hands); const now = await page.locator('#pinPad').boundingBox(); for (const b of await page.locator('#many button').all()) { const q = await b.boundingBox(); expect(q.y + q.height <= now.y + 1 || q.y >= now.y + now.height - 1).toBe(true) }
})

test('pins: it opens out of its circle', async ({ hands, page }) => {
  await pinned(hands, 'Vacanza', 'Idee di Natale'); const p = await pin(hands, 'Idee di Natale'), far = await hands.space('La città nebbiosa'), color = (q) => page.evaluate(({ x, y }) => { const c = document.getElementById('map'), D = c.width / innerWidth; return [...c.getContext('2d').getImageData(x * D, y * D, 1, 1).data] }, q)
  const spot = { x: Math.max(30, far.x), y: far.y + far.r * 0.55 }, was = await color(spot)
  await page.evaluate((q) => { window.__f = []; const c = document.getElementById('map'), D = c.width / innerWidth, g = c.getContext('2d'), look = () => { const s = window.spaces.state(); window.__f.push({ on: s.opening, here: s.here, there: [...g.getImageData(q.x * D, q.y * D, 1, 1).data] }); if (window.__f.length < 100) requestAnimationFrame(look) }; requestAnimationFrame(look) }, spot)
  await quick(hands, p); await expect.poll(() => page.evaluate(() => window.__f.length)).toBe(100); const f = (await page.evaluate(() => window.__f)).filter((q) => q.on); expect(f.length).toBeGreaterThan(3); expect(new Set(f.map((q) => q.here)), 'one is there at once').toEqual(new Set(['Idee di Natale']))
  // what was there is still, only paler, until the window gets there: it never blinks
  const pale = ([r, g, b], k) => [r, g, b].map((v) => v + (255 - v) * k), like = (a, b) => a.slice(0, 3).every((v, i) => Math.abs(v - b[i]) < 26), old = f.findIndex((q) => !Array.from({ length: 10 }, (_, i) => pale(was, i * 0.05)).some((k) => like(q.there, k))); expect(old === -1 ? f.length : old, 'it stays for a while').toBeGreaterThan(1)
})

test('pins: another tap on the way changes the destination', { tag: '@layout' }, async ({ hands, page }) => {
  await pinned(hands, 'Vacanza', 'Idee di Natale', 'Spazio con Marco'); for (const n of ['Vacanza', 'Idee di Natale', 'Spazio con Marco']) { await quick(hands, await pin(hands, n)); await page.waitForTimeout(180) } await hands.settle(); expect((await hands.state()).here).toBe('Spazio con Marco'); const s = await hands.space('Spazio con Marco'), { width, height } = page.viewportSize(); expect(near(s, { x: width / 2, y: height / 2 }, 4)).toBe(true)
})

test('pins: a touch during the jump is already there', async ({ hands, page }) => {
  await pinned(hands, 'Vacanza', 'Idee di Natale'); await hands.tap(await pin(hands, 'Vacanza')); await out(hands); await still(hands); await quick(hands, await pin(hands, 'Vacanza')); await page.waitForTimeout(150)
  const { width, height } = page.viewportSize(); await hands.pan({ x: width / 2, y: height / 2 }, { x: width / 2 + 60, y: height / 2 }); const s = await hands.state(), v = s.spaces.find((k) => k.path === 'Vacanza'); expect(s.here).toBe('Vacanza'); expect(Math.abs(v.x - width / 2 - 60)).toBeLessThan(25); expect(v.r).toBeGreaterThan(height * 0.4)
})

test.describe('less movement', () => {
  test.use({ reducedMotion: 'reduce' })
  test('pins: with less movement it only fades', async ({ hands, page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' }); await page.reload(); await hands.settle(); await pinned(hands, 'Vacanza', 'Idee di Natale'); const p = await pin(hands, 'Idee di Natale')
    await page.evaluate(() => { window.__f = []; const look = () => { const s = window.spaces.state(); window.__f.push({ on: s.opening, zoom: s.zoom }); if (window.__f.length < 60) requestAnimationFrame(look) }; requestAnimationFrame(look) }); const was = (await hands.state()).zoom
    await quick(hands, p); await expect.poll(() => page.evaluate(() => window.__f.length)).toBe(60); const f = await page.evaluate(() => window.__f), on = f.filter((q) => q.on); expect(on.length).toBeGreaterThan(0); expect(new Set(f.map((q) => q.zoom)).size, 'the view does not travel').toBeLessThanOrEqual(2); expect((await hands.state()).zoom).not.toBe(was); expect((await hands.state()).here).toBe('Idee di Natale')
  })
})

test('pins: a circle shows what is in its space', async ({ hands, page }) => {
  await pinned(hands, 'Idee di Natale', 'La città nebbiosa'); const look = (i) => page.locator('.pin canvas').nth(i).evaluate((c) => c.toDataURL()), was = await look(0); expect(await look(1)).not.toBe(was)
  await hands.enter('Idee di Natale'); await hands.tap((await hands.state()).items.find((i) => i.in === 'Idee di Natale' && i.type === 'note')); await hands.tap(hands.button('Elimina')); await expect.poll(() => look(0)).not.toBe(was); await hands.tap(hands.button('Annulla')); await expect.poll(() => look(0)).toBe(was)
})

test('pins: a pinned space can be told on the map', async ({ hands, page }) => {
  const s = await hands.space('Idee di Natale'), picture = () => page.evaluate(({ x, y, r }) => { const c = document.getElementById('map'), D = c.width / innerWidth, d = c.getContext('2d').getImageData((x - r * 0.7) * D, (y - 24) * D, r * 1.4 * D, 48 * D).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] < 110 && d[i + 1] < 110) n++; return n }, s)
  await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(300); const was = await picture(); await pinned(hands, 'Idee di Natale'); expect(await picture(), 'more ink next to the name').toBeGreaterThan(was + 20); await hands.tap(hands.button('Annulla')); await expect.poll(picture).toBe(was)
})

saved('pins: they stay, one inside another too, without reading it', async ({ visit, page }) => {
  const docs = nine(); docs[2] = doc('Due', { Due: { type: 'space', name: 'Due', color: '#b3def5' }, dentro: { type: 'space', parent: 'Due', name: 'Dentro', color: '#ffe59a', x: 0, y: 0, r: 0.3 }, n: { type: 'note', parent: 'dentro', x: 0, y: 0, w: 0.4, z: 1, text: 'in fondo' } }); const hands = await visit(docs)
  await hands.enter('Due'); await expect.poll(async () => !!(await hands.space('Due / Dentro'))).toBe(true); await pinned(hands, 'Due / Dentro'); await hands.tap(hands.page.locator('#exit')); await pinned(hands, 'Quattro'); await hands.enter('Due / Dentro'); await out(hands)
  await page.evaluate(() => window.spaces.flush()); await page.reload(); await hands.settle(); expect(await names(hands)).toEqual(['Dentro', 'Quattro']); expect((await hands.state()).read).toEqual(['map'])
  await hands.tap(await pin(hands, 'Dentro')); await expect.poll(async () => (await hands.state()).here).toBe('Due / Dentro'); expect((await hands.state()).read.sort()).toEqual(['Due', 'map'])
})
