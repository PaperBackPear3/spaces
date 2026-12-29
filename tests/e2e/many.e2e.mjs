import { test, expect } from './hands.mjs'

/** Outside of everything, at the edge of the screen and out of the way of the title. */
const EDGE = (page) => ({ x: page.viewportSize().width - 6, y: page.viewportSize().height * 0.45 })
const names = async (hands, inside) => (await hands.state()).items.filter((i) => i.in === inside).map((i) => i.text).sort()
/** Two notes in Vacanza, chosen with a finger or a mouse, in the way everybody finds. */
async function two(hands) {
  await hands.enter('Vacanza')
  // on a phone the buttons will take the bottom: the map moves up a little, as one would do
  const low = hands.page.viewportSize().height * 0.6, first = (await hands.state()).items.filter((i) => i.in === 'Vacanza' && i.type === 'note'), up = Math.max(0, Math.max(...first.map((i) => i.y)) - low)
  if (up) { const p = await hands.emptySpot({ inside: true }); await hands.pan(p, { x: p.x, y: p.y - up }) }
  hands.count = 0; const [a, b] = first.map((i) => i.id)
  const at = async (id) => (await hands.state()).items.find((i) => i.id === id)
  await hands.hold(await at(a)); await hands.tap(hands.button('Scegli altre')); await hands.tap(await at(b))
  expect((await hands.state()).picked).toEqual([a, b])
  return { a, b, at }
}

test.describe('drag out', () => {
  test('drag out: resting on the edge goes up, as many levels as one likes', { tag: '@layout' }, async ({ hands, page }) => {
    await hands.enter('Vacanza / Dove dormire')
    const t = (await hands.state()).items.find((i) => i.in === 'Vacanza / Dove dormire')
    await hands.drag(t, [{ ...EDGE(page), wait: 2600 }, () => hands.space('Idee di Natale')]); hands.within(1)
    expect((await hands.state()).here).toBe(''); expect((await hands.state()).items.find((i) => i.id === t.id).in).toBe('Idee di Natale')
  })
  test('drag out: one level when that is enough', async ({ hands, page }) => {
    await hands.enter('Vacanza / Dove dormire')
    const t = (await hands.state()).items.find((i) => i.in === 'Vacanza / Dove dormire')
    await hands.drag(t, [{ ...EDGE(page), wait: 700 }, { x: page.viewportSize().width / 2, y: page.viewportSize().height * 0.4, wait: 200 }])
    expect((await hands.state()).here).toBe('Vacanza')
  })
  test('drag out: resting outside the space goes there', async ({ hands, page }) => {
    test.skip(page.viewportSize().width < 1000, 'on a narrow screen nothing of what is outside can be seen')
    await hands.enter('Vacanza'); const s = await hands.space('Vacanza'), t = await hands.thing('la spiaggia giusta')
    await hands.drag(t, [{ x: s.x + s.r * 1.03, y: s.y + 40, wait: 1400 }]); expect((await hands.state()).here).toBe('')
  })
  test('drag out: a space too', async ({ hands, page }) => {
    // one inside a space of mine: a shared one would stay
    await hands.enter('Idee di Natale'); await hands.hold(await hands.emptySpot({ inside: true })); await hands.tap(page.getByRole('button', { name: /^Esci da/ })); hands.count = 0
    await hands.drag(await hands.space('Idee di Natale / da nominare'), [{ ...EDGE(page), wait: 1300 }, () => hands.space('La città nebbiosa')]); hands.within(1)
    await expect.poll(async () => !!(await hands.space('La città nebbiosa / da nominare'))).toBe(true)
  })
})

test('many: chosen one by one, with a finger too', async ({ hands, page }) => {
  const { a, b, at } = await two(hands); hands.within(3)
  await expect(page.locator('#manyCount')).toHaveText('2 scelte'); await expect(page.locator('#around button:visible')).toHaveCount(0)
  await hands.tap(await at(b)); expect((await hands.state()).picked).toEqual([a])
})

test('many: from different spaces', async ({ hands }) => {
  const { a, b } = await two(hands)
  await hands.tap(hands.page.getByRole('button', { name: /^Esci da/ })); await hands.tap(await hands.space('Ricette'))
  const s = await hands.state(), r = await hands.space('Ricette'); expect(s.here).toBe(''); expect(s.picked).toEqual([a, b, expect.any(String)]); expect(r).toBeDefined()
  await hands.tap(hands.button('Nuovo spazio')); await expect.poll(async () => (await hands.state()).picked.length).toBe(0)
  // Ricette is shared: it stays, the two others go
  await expect.poll(async () => (await names(hands, 'da nominare')).length).toBe(2); expect(await hands.space('Ricette')).toBeDefined()
})

test('many: with a mouse, shift adds and draws a frame', async ({ hands, page }) => {
  test.skip(!!hands.touch, 'it takes a mouse')
  await hands.enter('Vacanza'); await page.keyboard.down('Shift')
  const inside = (await hands.state()).items.filter((i) => i.in === 'Vacanza'); for (const i of inside.slice(0, 2)) await hands.tap(i)
  expect((await hands.state()).picked).toEqual(inside.slice(0, 2).map((i) => i.id)); await page.keyboard.up('Shift'); await page.keyboard.press('Escape'); expect((await hands.state()).picked).toEqual([])
  await hands.tap(page.getByRole('button', { name: /^Esci da/ })); const all = (await hands.state()).spaces.filter((s) => !s.path.includes(' / ')), low = await hands.emptySpot()
  await page.keyboard.down('Shift'); await page.mouse.move(low.x, low.y); await page.mouse.down(); await page.mouse.move(700, 450, { steps: 5 }); await page.mouse.move(1430, 890, { steps: 5 }); await page.mouse.up(); await page.keyboard.up('Shift')
  const framed = all.filter((s) => s.x > low.x && s.y > low.y && s.x < 1430 && s.y < 890).length; expect(framed).toBeGreaterThan(1); expect((await hands.state()).picked.length).toBeGreaterThanOrEqual(framed)
  await page.keyboard.press('Escape'); await page.keyboard.press('ControlOrMeta+a'); expect((await hands.state()).picked.length).toBeGreaterThanOrEqual(all.length)
})

test('many: a frame with a finger, holding an empty spot', { tag: '@layout' }, async ({ hands, page }) => {
  await two(hands); const { width, height } = page.viewportSize(), was = (await hands.state()).picked
  await hands.tap(page.getByRole('button', { name: /^Esci da/ })); const from = await hands.emptySpot()
  await hands.drag(from, [{ x: width - 8, y: height * 0.7 }]); const s = await hands.state(), now = s.picked.filter((id) => !was.includes(id))
  expect(now.length).toBe(s.spaces.filter((k) => !k.path.includes(' / ') && k.x > from.x && k.x < width - 8 && k.y > from.y && k.y < height * 0.7).length); expect(now.length).toBeGreaterThan(0)
})

test('many: dragged together, they keep their places', async ({ hands }) => {
  const { a, b, at } = await two(hands), A = await at(a), B = await at(b)
  await hands.drag(A, [{ x: A.x - 40, y: A.y - 30 }]); await expect.poll(async () => Math.abs((await at(a)).x - A.x) > 5).toBe(true)
  const A2 = await at(a), B2 = await at(b); expect(B2.x - A2.x).toBeCloseTo(B.x - A.x, 0); expect(B2.y - A2.y).toBeCloseTo(B.y - A.y, 0); expect(A2.w).toBeCloseTo(A.w, 0); expect((await hands.state()).picked).toEqual([])
  await hands.tap(hands.button('Annulla')); expect((await at(a)).x).toBeCloseTo(A.x, 0); expect((await at(b)).y).toBeCloseTo(B.y, 0)
})

test('many: into another space with one drag', async ({ hands, page }) => {
  const { a, b, at } = await two(hands), n = (await hands.state()).items.length
  await hands.drag(await at(a), [{ ...EDGE(page), wait: 1300 }, () => hands.space('Idee di Natale')]); hands.within(4)
  await expect.poll(async () => [(await at(a)).in, (await at(b)).in]).toEqual(['Idee di Natale', 'Idee di Natale'])
  expect((await hands.state()).items.length, 'no copies').toBe(n)
  await hands.tap(hands.button('Annulla')); await expect.poll(async () => [(await at(a)).in, (await at(b)).in]).toEqual(['Vacanza', 'Vacanza'])
})

test('many: picked up and put down with a tap', async ({ hands }) => {
  const { a, b, at } = await two(hands)
  await hands.tap(hands.button('Sposta')); expect((await hands.state()).held).toBe('2')
  await hands.tap(hands.page.getByRole('button', { name: /^Esci da/ })); await hands.tap(await hands.space('Idee di Natale'))
  await expect.poll(async () => [(await at(a)).in, (await at(b)).in]).toEqual(['Idee di Natale', 'Idee di Natale'])
})

test('many: deleted together, and undone together', async ({ hands }) => {
  const { a, b, at } = await two(hands), n = (await hands.state()).items.length
  await hands.tap(hands.button('Elimina')); expect((await hands.state()).items.length).toBe(n - 2); await expect(hands.page.locator('#toast')).toContainText('2 cose eliminate')
  await hands.tap(hands.button('Annulla')); expect((await at(a)).in).toBe('Vacanza'); expect((await at(b)).in).toBe('Vacanza')
  // thrown away, the same
  await hands.hold(await at(a)); await hands.tap(hands.button('Scegli altre')); await hands.tap(await at(b)); await hands.fling(await at(a), { x: -1, y: 0 }); expect((await hands.state()).items.length).toBe(n - 2)
  await hands.tap(hands.button('Annulla')); expect((await hands.state()).items.length).toBe(n)
})

test('many: into a new space', async ({ hands, page }) => {
  const { a, b, at } = await two(hands), before = (await hands.state()).spaces.length
  await hands.tap(hands.button('Nuovo spazio')); await expect.poll(async () => [(await at(a)).in, (await at(b)).in]).toEqual(['Vacanza / da nominare', 'Vacanza / da nominare'])
  expect((await hands.state()).here).toBe('Vacanza'); await expect(hands.button('Rinomina')).toBeVisible(); await page.keyboard.press('Escape')
  await hands.tap(hands.button('Annulla')); await expect.poll(async () => [(await at(a)).in, (await at(b)).in]).toEqual(['Vacanza', 'Vacanza']); expect((await hands.state()).spaces.length).toBe(before)
})

test('many: going back from inside the new space leads out of it', async ({ hands }) => {
  const { a, at } = await two(hands); await hands.tap(hands.button('Nuovo spazio')); await expect.poll(async () => (await at(a)).in).toBe('Vacanza / da nominare')
  await hands.tap(await hands.space('Vacanza / da nominare')); expect((await hands.state()).here, 'one is inside').toBe('Vacanza / da nominare'); await hands.tap(hands.button('Annulla')); await expect.poll(async () => (await hands.state()).moving).toBe(false)
  const s = await hands.state(), v = s.spaces.find((k) => k.path === 'Vacanza'); expect(s.here).toBe('Vacanza'); expect((await at(a)).in).toBe('Vacanza')
  const { width, height } = hands.page.viewportSize(); expect(Math.hypot(v.x - width / 2, v.y - height / 2), 'the space it was in is in the middle, as when one enters it').toBeLessThan(60)
})

test('many: let go of the choice', async ({ hands, page }) => {
  const { a } = await two(hands)
  await hands.tap(await hands.emptySpot({ inside: true })); expect((await hands.state()).picked).toEqual([]); await expect(page.locator('#many')).toBeHidden()
  await hands.hold((await hands.state()).items.find((i) => i.id === a)); await hands.tap(hands.button('Scegli altre')); await hands.tap(hands.button('Lascia perdere la scelta')); expect((await hands.state()).picked).toEqual([])
  await hands.hold((await hands.state()).items.find((i) => i.id === a)); await hands.tap(hands.button('Scegli altre')); await page.keyboard.press('Escape'); expect((await hands.state()).picked).toEqual([]); expect((await hands.state()).here).toBe('Vacanza')
})

test('many: a shared space stays, the rest goes', async ({ hands, page }) => {
  const shared = (await hands.state()).spaces.find((s) => s.shared && !s.path.includes(' / ')), own = (await hands.state()).spaces.find((s) => !s.shared && !s.path.includes(' / '))
  await hands.hold(shared); await hands.tap(hands.button('Scegli altre')); await hands.tap(own); await hands.tap(hands.button('Nuovo spazio'))
  await expect.poll(async () => !!(await hands.space(`da nominare / ${own.name}`))).toBe(true); expect(await hands.space(shared.path)).toBeDefined(); await expect(page.locator('#toast')).toContainText(/condivis/i)
})

test('many: the buttons fit', { tag: '@layout' }, async ({ hands, page }) => {
  await hands.hold(await hands.emptySpot()); await hands.tap(page.getByRole('button', { name: /^Esci da/ })) // now there is something to undo as well
  const s = await hands.space('Ricette'); await hands.hold(s); await expect(page.locator('#undo')).toBeVisible()
  const boxes = async (q) => page.locator(q).evaluateAll((l) => l.filter((e) => getComputedStyle(e).visibility !== 'hidden' && e.offsetWidth).map((e) => { const r = e.getBoundingClientRect(); return { n: e.id || e.textContent, x: r.x, y: r.y, r: r.right, b: r.bottom } }))
  const apart = (l) => { const { width, height } = page.viewportSize(); for (const [i, a] of l.entries()) { expect(a.x >= 0 && a.y >= 0 && a.r <= width && a.b <= height, `${a.n} is on the screen`).toBe(true); expect(Math.min(a.r - a.x, a.b - a.y), `${a.n} can be touched`).toBeGreaterThanOrEqual(44); for (const c of l.slice(i + 1)) expect(a.x < c.r && c.x < a.r && a.y < c.b && c.y < a.b, `${a.n} over ${c.n}`).toBe(false) } }
  await page.waitForTimeout(300); apart(await boxes('#pickMore, #undo, #dock button, #around button')); await hands.tap(hands.button('Scegli altre')); apart(await boxes('#many button, #undo, #dock button'))
})
