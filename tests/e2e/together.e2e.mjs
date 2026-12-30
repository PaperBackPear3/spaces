import { test, expect } from './hands.mjs'
import { doc, nine, test as saved } from './saved.mjs'

// several spaces on the screen at the same time: each pane is the map, only smaller, and does not leave its space
const V = 'Vacanza', N = 'Idee di Natale', R = 'Ricette', MAP = null, L = { tag: '@layout' }
const panes = (hands) => hands.page.evaluate(() => window.spaces.panes()), pane = async (hands, place) => (await panes(hands)).find((p) => p.place === place), order = async (hands) => (await panes(hands)).map((p) => p.place), many = (hands) => hands.page.evaluate(() => window.spaces.many())
const title = (page, name) => page.locator('.pane > div').filter({ has: page.locator('b', { hasText: new RegExp(`^${name}$`) }) }), all = (hands) => hands.button('Insieme'), how = (hands) => hands.page.locator('#toast')
async function pin(hands, ...list) { for (const n of list) { await hands.hold(await hands.space(n)); await hands.tap(hands.page.locator('#around').getByRole('button', { name: 'Fissa' })) } await hands.page.waitForTimeout(700); await hands.settle() }
/** The last button of the row: the pad is over it. */
const last = async (hands) => hands.tap((await many(hands)).all)
async function open(hands, ...list) { await pin(hands, ...list); await last(hands); hands.count = 0 }
const circle = async (hands, name) => (await hands.state()).pins.find((p) => p.name === name)
/** Where something is, in the pane of that place. */
const at = async (hands, place, name) => { const p = await pane(hands, place); return p.spaces.find((s) => s.path === name) ?? p.items.find((i) => i.text === name) }
/** Nothing there, in the pane of that place; with `r`, room for something as big as that. */
const free = async (hands, place, r = 20) => { const p = await pane(hands, place), { x, y, w, h } = p.box, own = p.spaces.find((s) => s.name === place), l = [...p.spaces.filter((s) => s.path !== place && (place === MAP ? !s.path.includes(' / ') : s.path.startsWith(place + ' / '))).map((s) => [s.x, s.y, s.w ? s.w / 2 + 6 : s.r * 1.2, s.h ? s.h / 2 + 6 : s.r * 1.2]), ...p.items.map((i) => [i.x, i.y, i.w / 2 + 6, i.h / 2 + 6])]; for (let Y = y + h - r - 6; Y > y + r; Y -= 6) for (let X = x + r + 4; X < x + w - r; X += 6) if ((place === MAP || Math.hypot(X - own.x, Y - own.y) < own.r * 0.78) && !l.some(([a, b, c, d]) => Math.abs(a - X) < c && Math.abs(b - Y) < d)) return { x: X, y: Y }; return null }
const inside = (b, r, d = 1.5) => b.x > r.x - d && b.y > r.y - d && b.x + (b.w ?? b.width) < r.x + r.w + d && b.y + (b.h ?? b.height) < r.y + r.h + d, apart = (a, b) => a.x + a.w <= b.x + 0.5 || b.x + b.w <= a.x + 0.5 || a.y + a.h <= b.y + 0.5 || b.y + b.h <= a.y + 0.5, area = (p) => p.box.w * p.box.h
const box = async (l) => { const b = await l.boundingBox(); return b && { x: b.x, y: b.y, w: b.width, h: b.height } }

test('together: the last button opens them all, and closes them', L, async ({ hands, page }) => {
  const was = (await hands.space(V)).r; await pin(hands, V, N); hands.count = 0; await last(hands); hands.within(1); expect(await order(hands)).toEqual([MAP, V, N]); await expect(how(hands)).toContainText('Ogni riquadro resta nel suo spazio')
  await last(hands); expect((await many(hands)).many).toBe(false); let l = await panes(hands); expect(l.length).toBe(1); expect(l[0].box).toEqual({ x: 0, y: 0, w: page.viewportSize().width, h: page.viewportSize().height }); expect(Math.abs((await hands.space(V)).r - was)).toBeLessThan(1)
  // from inside one of them, the map is not there: that place is one of the panes already
  await hands.enter(V); await last(hands); expect(await order(hands)).toEqual([V, N]); expect((await pane(hands, V)).on).toBe(true); await page.keyboard.press('Escape'); await hands.settle(); expect((await many(hands)).many).toBe(false); expect((await hands.state()).here).toBe(V)
  // four, and no more
  await hands.tap(page.locator('#exit')); await pin(hands, R, 'Cozzaglia', 'Spazio con Marco'); await last(hands); expect(await order(hands)).toEqual([MAP, V, N, R])
})

test('together: a circle dragged onto the map opens there', L, async ({ hands, page }) => {
  await pin(hands, V, N, R); const { width, height } = page.viewportSize(); let seen
  await hands.drag(await circle(hands, N), [{ x: width / 2, y: height * 0.55 }, async () => { seen = (await many(hands)).place; return { x: width / 2 + 2, y: height * 0.55, wait: 60 } }])
  expect(seen, 'one sees where').toBeTruthy(); expect(await order(hands)).toHaveLength(2); expect(await order(hands)).toContain(N); const { end } = await pane(hands, N); expect(Math.hypot(end.x - seen.x, end.y - seen.y), 'there').toBeLessThan(Math.max(width, height) * 0.4)
  // when they are four, in place of the one under it
  await pin2(hands, V); await pin2(hands, R); expect(await order(hands)).toHaveLength(4); await page.keyboard.press('Escape'); await hands.settle(); await pin(hands, 'Cozzaglia'); await last(hands); expect(await order(hands)).toEqual([MAP, V, N, R]); const { box: b } = await pane(hands, V)
  await hands.drag(await circle(hands, 'Cozzaglia'), [{ x: b.x + b.w / 2, y: b.y + b.h / 2 }]); expect(await order(hands)).toEqual([MAP, 'Cozzaglia', N, R])
})
/** Opened next to the others from its circle. */
const pin2 = async (hands, name) => hands.tap(await circle(hands, name))

test('together: never the same place twice', async ({ hands, page }) => {
  await open(hands, V, N); await pin2(hands, V); expect(await order(hands)).toEqual([MAP, V, N]); expect((await pane(hands, V)).on).toBe(true)
  // from the map too
  await hands.tap(await at(hands, MAP, N)); expect(await order(hands)).toEqual([MAP, V, N]); expect((await pane(hands, N)).on).toBe(true); expect((await pane(hands, MAP)).here).toBe(''); await expect(how(hands)).toContainText('È già aperto'); await page.keyboard.press('Escape'); await hands.settle()
  // one that is not there opens next to the others
  await hands.enter(N); await pin2(hands, V); expect((await hands.state()).here).toBe(V); await hands.hold(await circle(hands, N)); await hands.tap(page.locator('#around').getByRole('button', { name: 'Insieme' })); expect(await order(hands)).toEqual([V, N])
})

test('together: everything has its place', L, async ({ hands, page }) => {
  const { width: W, height: H } = page.viewportSize(); await pin(hands, V, N, R)
  for (const n of [2, 3, 4]) {
    if (n === 2) { await hands.hold(await circle(hands, V)); await hands.tap(page.locator('#around').getByRole('button', { name: 'Insieme' })) } else await pin2(hands, n === 3 ? N : R)
    const l = await panes(hands), full = l.map((p) => ({ x: p.box.x - 4, y: p.box.y - 50, w: p.box.w + 8, h: p.box.h + 54 })); expect(l).toHaveLength(n)
    full.forEach((a, i) => { expect(inside(a, { x: 0, y: 0, w: W, h: H }), `${n}: on the screen`).toBe(true); expect(Math.min(l[i].box.w, l[i].box.h), `${n}: big enough`).toBeGreaterThan(110); full.slice(i + 1).forEach((b) => expect(apart(a, b), `${n}: none over another`).toBe(true)) })
    const buttons = await Promise.all(['#crayon', '#me', '#plus', '#paste', '#toDump'].map((id) => box(page.locator(id)))), titles = await Promise.all((await page.locator('.pane > div').all()).map(box)); expect(titles).toHaveLength(n)
    for (const b of buttons) { for (const p of l) expect(apart(b, p.box), `${n}: no button over a pane`).toBe(true); for (const t of titles) expect(apart(b, t), `${n}: nor over a title`).toBe(true) }
    for (const t of titles) { expect(t.h).toBeGreaterThanOrEqual(44); expect(t.w).toBeGreaterThanOrEqual(60); expect(inside(t, { x: 0, y: 0, w: W, h: H })).toBe(true) }
    const row = (await many(hands)).all; for (const p of l) expect(row.y - row.r, `${n}: nor the circles`).toBeGreaterThan(p.box.y + p.box.h - 0.5)
  }
})

test('together: one never leaves the space of a pane', L, async ({ hands, page }) => {
  test.setTimeout(45_000) // a long story
  await open(hands, V, N)
  for (const place of [V, MAP]) {
    await hands.tap(title(page, place ?? 'La mia mappa')); for (let i = 0; i < 2; i++) { const { x, y, w, h } = (await pane(hands, place)).box; await hands.pinch({ x: x + w / 2, y: y + h / 2 }, 0.5) } await page.waitForTimeout(250); await hands.settle(); let p = await pane(hands, place)
    expect(p.on).toBe(true); expect(p.here).toBe(place ?? ''); expect(Math.abs(Math.log(p.zoom / p.whole.k)), 'all of it, and no further').toBeLessThan(0.02)
    const { box: b } = p, a = await free(hands, place); await hands.pan(a, { x: a.x > b.x + b.w / 2 ? b.x + 8 : b.x + b.w - 8, y: a.y }); await page.waitForTimeout(80); await hands.settle(); p = await pane(hands, place); expect(p.here).toBe(place ?? ''); for (const k of p.spaces.filter((s) => (place ? s.path.startsWith(place + ' / ') && s.path.split(' / ').length === 2 : !s.path.includes(' / ')))) expect(inside({ x: k.x - k.r, y: k.y - k.r, w: 2 * k.r, h: 2 * k.r }, p.box, 4), k.path).toBe(true)
  }
  // the ones that were not touched stay as they were, and one goes in and out as always
  await hands.tap(await at(hands, V, 'Vacanza / Itinerario')); expect((await pane(hands, V)).here).toBe('Vacanza / Itinerario'); await hands.tap(title(page, V).getByRole('button', { name: /^Esci/ })); expect((await pane(hands, V)).here).toBe(V); await expect(title(page, V).getByRole('button', { name: /^Esci/ })).toHaveCount(0)
})

test('together: all there is can be seen', L, async ({ hands, page }) => {
  await open(hands, V, N, R)
  const check = async (why) => { for (const p of await panes(hands)) { const own = p.spaces.filter((s) => (p.place ? s.path.startsWith(p.place + ' / ') && s.path.split(' / ').length === 2 : !s.path.includes(' / '))), things = p.items.filter((i) => i.in === (p.place ?? '')); for (const s of own) expect(inside({ x: s.x - s.r, y: s.y - s.r, w: 2 * s.r, h: 2 * s.r }, p.box), `${why}: ${s.path}`).toBe(true); for (const i of things) expect(inside({ x: i.x - i.w / 2, y: i.y - i.h / 2, w: i.w, h: i.h }, p.box), `${why}: ${i.text}`).toBe(true); expect(own.every((s) => s.open < 0.5)).toBe(true) } }
  await check('at once'); await hands.tap(title(page, R)); await check('after one has grown'); await hands.tap(title(page, V)); await check('and another')
  const { width, height } = page.viewportSize(); await page.setViewportSize({ width: height, height: width }); await page.waitForTimeout(200); await hands.settle(); expect(await order(hands)).toHaveLength(4); await check('on its side')
})

test('together: a pane is the map, only smaller', L, async ({ hands, page }) => {
  test.setTimeout(45_000) // a long story
  await open(hands, V, N); await hands.twice(await free(hands, N)); await hands.tap(page.locator('#menu').getByRole('button', { name: 'Scrivi' })); await page.keyboard.type('da un riquadro'); await page.getByLabel('Testo della nota').blur(); await hands.settle()
  expect((await at(hands, N, 'da un riquadro')).in).toBe(N); expect((await pane(hands, N)).on).toBe(true); expect(inside({ x: (await at(hands, N, 'da un riquadro')).x, y: (await at(hands, N, 'da un riquadro')).y, w: 0, h: 0 }, (await pane(hands, N)).box)).toBe(true)
  // coloured, moved, thrown away, and back
  const D = 'Vacanza / Dove dormire'; await hands.hold(await at(hands, V, D)); await hands.tap(hands.button('Colora')); await hands.tap(hands.button('Colore 6')); await page.keyboard.press('Escape'); await hands.settle(); expect((await at(hands, V, D)).seen).toBe('#b3def5'); expect((await at(hands, MAP, D)).seen, 'the same everywhere').toBe('#b3def5')
  await hands.tap(title(page, V)); const s = await at(hands, V, D), to = await free(hands, V, s.r * 1.15 + 22); await hands.drag(s, [to]); const m = await at(hands, V, D); expect(Math.hypot(m.x - to.x, m.y - to.y)).toBeLessThan(s.r + 12); await hands.tap(hands.button('Annulla')); await expect.poll(async () => { const b = await at(hands, V, D); return Math.hypot(b.x - s.x, b.y - s.y) }).toBeLessThan(3)
  await hands.hold(await at(hands, N, 'da un riquadro')); await hands.tap(page.locator('#around').getByRole('button', { name: 'Elimina' })); expect(await at(hands, N, 'da un riquadro')).toBeUndefined(); await hands.tap(hands.button('Annulla')); expect(await at(hands, N, 'da un riquadro')).toBeDefined()
  // several together, and the + that adds in the middle of the one in use
  await hands.hold(await at(hands, N, 'da un riquadro')); await hands.tap(page.locator('#pickMore')); await expect(page.locator('#many')).toBeVisible(); await hands.tap(page.locator('#manyStop'))
  await hands.tap(title(page, V)); await hands.tap(hands.button('Aggiungi')); await hands.tap(page.locator('#menu').getByRole('button', { name: 'Spazio' })); expect((await pane(hands, V)).here).toMatch(/^Vacanza \/ /); expect((await pane(hands, N)).here).toBe(N)
})

test('together: with tiles too', L, async ({ hands, page }) => {
  await pin(hands, V, N); await hands.tap(page.locator('#crayon')); await hands.tap(hands.button('Mattonelle')); await hands.tap(page.locator('#crayon')); await hands.enter(N); await hands.tap(page.locator('#crayon')); await hands.tap(hands.button('Solo qui')); await hands.tap(hands.button('Pastello')); await hands.tap(page.locator('#crayon')); await hands.tap(page.locator('#exit')); const was = (await hands.state()).spaces.filter((s) => !s.path.includes(' / ')).map((s) => [s.path, Math.round(s.w), Math.round(s.h)])
  await last(hands); const tiled = (p) => p.spaces.filter((s) => (p.place ? s.path.startsWith(p.place + ' / ') && s.path.split(' / ').length === 2 : !s.path.includes(' / ')))
  for (const place of [MAP, V]) { const p = await pane(hands, place), l = tiled(p); expect(l.length).toBeGreaterThan(1); for (const s of l) { expect(s.w, s.path).toBeGreaterThan(20); expect(inside({ x: s.x - s.w / 2, y: s.y - s.h / 2, w: s.w, h: s.h }, p.box, 2), s.path).toBe(true) } if (place === MAP) expect(l.reduce((t, s) => t + s.w * s.h, 0) / area(p), 'they fill it').toBeGreaterThan(0.72) }
  expect((await pane(hands, N)).spaces.every((s) => !s.path.startsWith(N + ' / ') || s.w === undefined)).toBe(true)
  // who has only notes in it shows them all, not just a part of each
  for (const n of [V, N]) { const p = await pane(hands, n); for (const i of p.items.filter((k) => k.in === n)) expect(inside({ x: i.x - i.w / 2, y: i.y - i.h / 2, w: i.w, h: i.h }, p.box), i.text).toBe(true) }
  // in and out, only there
  await hands.tap(await at(hands, V, 'Vacanza / Itinerario')); expect((await pane(hands, V)).here).toBe('Vacanza / Itinerario'); for (let i = 0; i < 2; i++) { const { x, y, w, h } = (await pane(hands, V)).box; await hands.pinch({ x: x + w / 2, y: y + h / 2 }, 0.5) } await page.waitForTimeout(250); await hands.settle(); expect((await pane(hands, V)).here).toBe(V)
  await hands.tap(title(page, 'La mia mappa')); await page.keyboard.press('Escape'); await hands.settle(); expect((await hands.state()).spaces.filter((s) => !s.path.includes(' / ')).map((s) => [s.path, Math.round(s.w), Math.round(s.h)])).toEqual(was)
})

test('together: the one I work in grows, but not under the finger', L, async ({ hands, page }) => {
  await open(hands, V, N); const [was, big] = [await pane(hands, N), await pane(hands, MAP)]; expect(area(big)).toBeGreaterThan(area(was)); const thing = was.items.find((i) => i.in === N); let during
  await hands.drag(thing, [{ x: thing.x + 6, y: thing.y + 12, wait: 700 }, async () => { during = await pane(hands, N); return { x: thing.x + 8, y: thing.y + 14 } }]); expect(during.on, 'outlined at once').toBe(true); expect(during.box).toEqual(was.box)
  const now = await pane(hands, N); expect(area(now)).toBeGreaterThan(area(was) * 1.1); expect(area(await pane(hands, MAP))).toBeLessThan(area(big)); expect(await order(hands), 'nobody changes place').toEqual([MAP, V, N])
  // two taps are still two taps
  await hands.twice(await free(hands, V)); await expect(page.locator('#menu').getByRole('button', { name: 'Scrivi' })).toBeVisible(); await page.keyboard.press('Escape'); await hands.settle(); expect((await pane(hands, V)).on).toBe(true)
})

test('together: writing and choosing a look stay in sight', L, async ({ hands, page, hasTouch }) => {
  await open(hands, V, N, R); const { height } = page.viewportSize(); await hands.twice(await free(hands, R)); await hands.tap(page.locator('#menu').getByRole('button', { name: 'Scrivi' })); const t = page.getByLabel('Testo della nota'); await expect(t).toBeFocused(); let b = await box(t)
  expect(b.y).toBeGreaterThan(50); expect(b.w).toBeGreaterThan(100); await page.keyboard.type('sopra'); if (hasTouch) { await page.waitForTimeout(700); await hands.settle(); const n = await at(hands, R, 'sopra'), top = (await box(page.locator('#writer'))).y, q = (await pane(hands, R)).box; expect(n.y + n.h / 2, 'over the sheet').toBeLessThan(top); expect(q.y + q.h, 'and so is its pane').toBeLessThan(top) } await t.blur(); await hands.settle(); const p = await pane(hands, R); expect(p.box.h).toBeLessThan(height * 0.7); expect((await at(hands, R, 'sopra')).in).toBe(R)
  for (const i of p.items.filter((k) => k.in === R)) expect(inside({ x: i.x - i.w / 2, y: i.y - i.h / 2, w: i.w, h: i.h }, p.box), `once written, all is seen again: ${i.text}`).toBe(true)
  // each of them, with the looks open
  for (const n of [V, N, R]) { await hands.tap(title(page, n)); await hands.tap(page.locator('#crayon')); const m = await box(page.locator('#look')), q = await pane(hands, n); expect(q.on).toBe(true); expect(apart(m, q.box), `${n}: not under the panel`).toBe(true); expect(Math.min(q.box.w, q.box.h)).toBeGreaterThan(110); await hands.tap(page.locator('#crayon')); expect(await order(hands)).toEqual([MAP, V, N, R]) }
})

test('together: things go from one to the other', L, async ({ hands, page }) => {
  test.setTimeout(45_000) // a long story
  await open(hands, V, N); const l = async (place) => (await pane(hands, place)).items.filter((i) => i.in === place).length, thing = (await pane(hands, N)).items.find((i) => i.in === N), n = await l(V)
  await hands.drag(thing, [await free(hands, V)]); expect((await at(hands, V, thing.text)).in).toBe(V); expect(await l(V)).toBe(n + 1); expect((await pane(hands, V)).on, 'where it went is where I work now').toBe(true); await hands.tap(hands.button('Annulla')); await expect.poll(async () => (await at(hands, N, thing.text)).in).toBe(N)
  // from a space to the map: one of nobody else
  await hands.twice(await free(hands, N)); await hands.tap(page.locator('#menu').getByRole('button', { name: 'Spazio' })); await hands.tap(title(page, N).getByRole('button', { name: /^Esci/ })); const s = (await pane(hands, N)).spaces.find((k) => k.path.startsWith(N + ' / ')), name = s.name
  await hands.drag(s, [await free(hands, MAP)]); await expect.poll(async () => (await pane(hands, MAP)).spaces.some((k) => k.path === name)).toBe(true); expect((await pane(hands, MAP)).on).toBe(true); await hands.tap(hands.button('Annulla')); await expect.poll(async () => (await pane(hands, N)).spaces.some((k) => k.path === s.path)).toBe(true)
  // several, all at once
  await hands.tap(title(page, N)); await hands.settle(); const two = (await pane(hands, N)).items.filter((i) => i.in === N).slice(0, 2); await hands.hold(two[0]); await hands.tap(page.locator('#pickMore')); await hands.tap((await pane(hands, N)).items.find((i) => i.id === two[1].id)); await hands.drag((await pane(hands, N)).items.find((i) => i.id === two[1].id), [await free(hands, V)]); await expect.poll(() => l(V)).toBe(n + 2); await hands.tap(hands.button('Annulla')); await expect.poll(() => l(V)).toBe(n)
})

test('together: what cannot go there goes back', L, async ({ hands, page }) => {
  await open(hands, V, N); const D = 'Vacanza / Dove dormire', s = await at(hands, V, D); await hands.drag(s, [await free(hands, N)]); await expect(page.locator('#toast.no')).toContainText('condiviso'); await hands.settle(); expect((await pane(hands, V)).on, 'where it is').toBe(true); expect(await at(hands, V, D)).toBeDefined(); expect((await pane(hands, N)).spaces.some((k) => k.path === `${N} / Dove dormire`)).toBe(false); await expect(hands.button('Annulla')).toHaveCount(1)
  // let go between one and the other, it is as in the one it was over
  const t = (await pane(hands, N)).items.find((i) => i.in === N), b = (await pane(hands, N)).box; await hands.drag(t, [{ x: b.x + b.w / 2, y: b.y + 20 }, { x: b.x + b.w / 2, y: b.y - 6 }]); expect((await at(hands, N, t.text)).in).toBe(N)
})

test('together: the title says where I am', L, async ({ hands, page }) => {
  await open(hands, V, N); await expect(page.locator('.pane b')).toHaveText(['La mia mappa', V, N]); await hands.tap(await at(hands, V, 'Vacanza / Itinerario')); await expect(title(page, V).locator('i')).toHaveText('› Itinerario'); await expect(title(page, V)).toHaveClass(/on/)
  hands.count = 0; await hands.tap(title(page, V).getByRole('button', { name: 'Esci da Itinerario' })); hands.within(1); expect((await pane(hands, V)).here).toBe(V)
  const was = area(await pane(hands, N)); await hands.tap(title(page, N)); expect(area(await pane(hands, N))).toBeGreaterThan(was * 1.1); await hands.twice(title(page, N)); expect((await many(hands)).many).toBe(false); expect((await hands.state()).here).toBe(N); await expect(page.locator('#name')).toHaveValue(N)
})

test('together: the title is held, dragged and thrown', L, async ({ hands, page }) => {
  await open(hands, V, N, R); await hands.hold(title(page, V)); await expect(page.locator('#around > *')).toHaveText(['Da solo', 'Sgancia', 'Chiudi']); for (const b of await page.locator('#around > *').all()) expect(inside(await box(b), { x: 0, y: 0, w: page.viewportSize().width, h: page.viewportSize().height })).toBe(true)
  await hands.tap(hands.button('Sgancia')); expect((await hands.state()).pins.map((p) => p.name)).toEqual([N, R]); expect(await order(hands), 'it stays open').toEqual([MAP, V, N, R]); await hands.tap(hands.button('Annulla'))
  // onto another: they change places. Thrown: it closes
  const a = await pane(hands, V), b = await pane(hands, N); await hands.drag(title(page, V), [{ x: b.box.x + b.box.w / 2, y: b.box.y + b.box.h / 2 }]); expect(await order(hands)).toEqual([MAP, N, V, R]); expect(a.box.x).toBeLessThan(page.viewportSize().width)
  const q = await box(title(page, R)); await hands.fling({ x: q.x + q.w / 2, y: q.y + q.h / 2 }, { x: 0, y: -1 }); expect(await order(hands)).toEqual([MAP, N, V]); expect((await hands.state()).pins).toHaveLength(3); await hands.hold(title(page, V)); await hands.tap(hands.button('Chiudi')); expect(await order(hands)).toEqual([MAP, N]); await hands.hold(title(page, N)); await hands.tap(hands.button('Chiudi')); expect((await many(hands)).many, 'the last one is alone').toBe(false); expect((await hands.state()).here).toBe('')
})

test('together: a space that is gone closes its pane', async ({ hands, page }) => {
  await open(hands, V, N); await hands.hold(await at(hands, MAP, N)); await hands.tap(page.locator('#around').getByRole('button', { name: 'Elimina' })); await hands.settle(); expect(await order(hands)).toEqual([MAP, V]); await hands.tap(hands.button('Annulla')); expect(await at(hands, MAP, N)).toBeDefined(); expect(await order(hands)).toEqual([MAP, V])
})

test('together: with the keyboard', async ({ hands, page }) => {
  await pin(hands, V, N); const b = page.locator('.pin').first(); await b.focus(); await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight'); await expect(all(hands)).toBeFocused(); await page.keyboard.press('Enter'); await hands.settle(); expect(await order(hands)).toEqual([MAP, V, N])
  await page.locator('.pane button:visible', { hasText: N }).focus(); await page.keyboard.press('Enter'); await hands.settle(); expect((await pane(hands, N)).on).toBe(true)
})

test('together: writing on a tile, it stays in its pane', L, async ({ hands, page, hasTouch }) => {
  await pin(hands, V, N, R); await hands.tap(page.locator('#crayon')); await hands.tap(hands.button('Mattonelle')); await hands.tap(page.locator('#crayon')); await last(hands); await page.waitForTimeout(700); await hands.tap(title(page, R)); await hands.twice(await free(hands, R)); await hands.tap(page.locator('#menu').getByRole('button', { name: 'Scrivi' }))
  await page.keyboard.type('qui'); await page.waitForTimeout(900); await hands.settle(); const p = await pane(hands, R), n = await at(hands, R, 'qui'), f = hasTouch ? { x: n.x - n.w / 2, y: n.y - n.h / 2, w: n.w, h: n.h } : await box(page.getByLabel('Testo della nota')); expect(inside(f, p.box), 'what one writes').toBe(true); if (hasTouch) expect(p.box.y + p.box.h, 'over the sheet').toBeLessThan((await box(page.locator('#writer'))).y); else expect(f.y + f.h / 2).toBeLessThan(p.box.y + p.box.h * 0.5)
  // and to the last corner there is its space, or a tile that is in it: never the empty page, which is nearly grey
  const c = await page.evaluate(({ x, y, w, h }) => { const m = document.getElementById('map'), D = m.width / innerWidth, g = m.getContext('2d'); return [[x + 24, y + h - 24], [x + w / 2, y + h - 10], [x + w - 24, y + h - 24]].map(([a, b]) => ({ at: window.spaces.at(a, b), rgb: [...g.getImageData(a * D, b * D, 1, 1).data].slice(0, 3) })) }, p.box)
  for (const { at, rgb } of c) { expect(at, String(rgb)).toMatch(/^Ricette( \/ |$)/); expect(Math.max(...rgb) - Math.min(...rgb), `${at} ${rgb}`).toBeGreaterThan(20) }
})

saved('together: a place inside another opens there, all of it', async ({ visit }) => {
  const l = nine(); l[1] = doc('Uno', { Uno: { type: 'space', name: 'Uno', color: '#b3def5' }, Dentro: { type: 'space', parent: 'Uno', name: 'Dentro', color: '#ffc4b8', x: 0.2, y: 0.1, r: 0.3 }, n: { type: 'note', parent: 'Dentro', x: 0, y: 0, w: 0.4, z: 1, bg: 1, text: 'in fondo' } }); l[0].objects.pin_Dentro = l[0].objects.pin_Due = undefined
  delete l[0].objects.pin_Dentro; delete l[0].objects.pin_Due; const map = doc('map', { pin_Dentro: { type: 'pin', doc: 'Uno', order: 1 }, pin_Due: { type: 'pin', doc: 'Due', order: 2 } }); Object.assign(l[0].objects, map.objects)
  const hands = await visit(l); await expect.poll(async () => (await hands.state()).pins.length).toBe(2); await last(hands); await expect.poll(() => order(hands), 'they are read from the device first').toEqual([MAP, 'Dentro', 'Due']); const p = await pane(hands, 'Dentro'); expect(p.here).toBe('Uno / Dentro'); expect(p.items.some((i) => i.text === 'in fondo')).toBe(true)
})
