import { test, expect } from './hands.mjs'
import { doc, nine, test as saved } from './saved.mjs'

// a look for one space only: the place gives the shape, the space what it is made of
const pen = (page) => page.locator('#crayon'), where = (page) => page.getByRole('group', { name: 'Dove', exact: true }).getByRole('button'), V = 'Vacanza', D = 'Vacanza / Dove dormire', I = 'Vacanza / Itinerario'
/** From inside a space: its look and nobody else's. */
async function dress(hands, look) { await hands.tap(pen(hands.page)); await hands.tap(hands.button('Solo qui')); await hands.tap(hands.button(look)); await hands.tap(pen(hands.page)) }
const looks = async (hands) => Object.fromEntries((await hands.state()).spaces.map((s) => [s.path, s.look])), places = async (hands) => (await hands.state()).spaces.filter((s) => !s.path.includes(' / ')).map((s) => [s.path, Math.round(s.x), Math.round(s.y), Math.round(s.r)])
const out = async (hands) => { while ((await hands.state()).here) await hands.tap(hands.page.locator('#exit')); await hands.settle() }
const color = (page, x, y) => page.evaluate(([x, y]) => { const c = document.getElementById('map'), D = c.width / innerWidth; return [...c.getContext('2d').getImageData(x * D, y * D, 1, 1).data].slice(0, 3) }, [x, y])

test('here: a look for one space only', { tag: '@layout' }, async ({ hands, page }) => {
  const was = await looks(hands); await hands.enter(V); await hands.tap(pen(page)); await expect(where(page)).toHaveText(['Ovunque', 'Solo qui']); await expect(hands.button('Ovunque')).toHaveAttribute('aria-pressed', 'true')
  await hands.tap(hands.button('Solo qui')); await hands.tap(hands.button('Ritagli')); hands.within(3); const now = await looks(hands)
  for (const k in was) if (k.startsWith(V)) expect(now[k], k).not.toBe(was[k]); else expect(now[k], k).toBe(was[k])
  // from here, everywhere else
  await hands.tap(pen(page)); await out(hands); await hands.enter('Idee di Natale'); await hands.tap(pen(page)); await hands.tap(hands.button('Quaderno')); const then = await looks(hands); expect(then[V], 'it keeps its own').toBe(now[V]); expect(then['Idee di Natale']).not.toBe(was['Idee di Natale']); expect(then.Ricette).toBe(then['Idee di Natale'])
})

const says = (page) => page.locator('#look p')
test('here: the choice says what it is for, and who sees it', { tag: '@layout' }, async ({ hands, page }) => {
  await hands.enter(V); await hands.tap(pen(page)); hands.within(1); await expect(says(page)).toHaveText('Cambia tutta la tua mappa. La vedi così solo tu')
  await hands.tap(hands.button('Solo qui')); await expect(says(page)).toHaveText("Cambia solo «Vacanza», con quello che c'è dentro. Lo vedono così tutti quelli che ci sono")
  await hands.tap(hands.button('Ritagli')); await hands.tap(pen(page)); await hands.tap(await hands.space(D)); await hands.tap(pen(page)); await expect(says(page)).toHaveText("Cambia «Vacanza» e tutto quello che c'è dentro, anche qui. Lo vedono così tutti quelli che ci sono")
  // all of it can be read
  const p = await says(page).evaluate((e) => [e.scrollWidth - e.clientWidth, e.scrollHeight - e.clientHeight, e.offsetHeight]); expect(p[0]).toBeLessThanOrEqual(0); expect(p[1]).toBeLessThanOrEqual(0)
})

test('here: the words move nothing, and the map stays in sight', { tag: '@layout' }, async ({ hands, page }) => {
  await hands.enter(V); await hands.tap(pen(page)); const at = async () => { const [a, b] = [await page.locator('#look').boundingBox(), await hands.button('Ritagli').boundingBox()]; return [a.y, a.height, b.y] }, was = await at(), { height } = page.viewportSize()
  await hands.tap(hands.button('Solo qui')); expect(await at()).toEqual(was); expect(was[0], 'the map is above it').toBeGreaterThan(height * 0.5)
})

test('here: the place gives the shape, the space what it is made of', { tag: '@layout' }, async ({ hands, page }) => {
  await page.waitForTimeout(300); const s = await hands.space(V), spots = Array.from({ length: 24 }, (_, i) => { const a = (i / 24) * 2 * Math.PI; return [0.8, 0.88, 0.96, 1.04, 1.12].map((d) => [s.x + Math.cos(a) * s.r * d, s.y + Math.sin(a) * s.r * d]) }).flat().filter(([x, y]) => x > 2 && y > 80 && x < page.viewportSize().width - 2 && y < page.viewportSize().height - 160)
  const inside = async () => { const l = []; for (const [x, y] of spots) l.push(await page.evaluate(([x, y]) => window.spaces.at(x, y), [x, y])); return l }
  const before = await inside(), was = await color(page, s.x, s.y - s.r * 0.6); await hands.enter(V); await dress(hands, 'Ritagli'); await out(hands); const k = await hands.space(V)
  expect([k.x, k.y, k.r].map(Math.round)).toEqual([s.x, s.y, s.r].map(Math.round)); expect(await inside(), 'the same edge').toEqual(before); expect(await color(page, s.x, s.y - s.r * 0.6), 'another paper').not.toEqual(was)
})

test('here: what is inside follows', async ({ hands, page }) => {
  await hands.enter(V); await dress(hands, 'Ritagli'); let l = await looks(hands); expect(l[D]).toBe(l[V]); expect(l[I]).toBe(l[V])
  await hands.tap(await hands.space(D)); await hands.tap(pen(page)); await expect(where(page)).toHaveText(['Come in «Vacanza»', 'Solo qui']); await hands.tap(hands.button('Solo qui')); await hands.tap(hands.button('Quaderno')); l = await looks(hands); expect(l[D]).not.toBe(l[V]); expect(l[I]).toBe(l[V])
  // from here, what the one around it has
  await hands.tap(hands.button('Come in «Vacanza»')); l = await looks(hands); expect(l[D]).toBe(l[V]); await hands.tap(hands.button('Pastello')); l = await looks(hands); expect(l[V]).toContain('cloud'); expect(l[I]).toBe(l[V]); expect(l[D]).toBe(l[V])
})

test('here: tiles in a free map, and the other way round', { tag: '@layout' }, async ({ hands, page }) => {
  const was = await places(hands), { width, height } = page.viewportSize(); await hands.enter(V); const free = (await hands.state()).spaces.filter((s) => s.path.startsWith(V)).map((s) => [s.path, Math.round(s.x), Math.round(s.y), Math.round(s.r)])
  await dress(hands, 'Mattonelle'); const s = await hands.state(), [a, b] = [D, I].map((p) => s.spaces.find((k) => k.path === p)); for (const k of [a, b]) { expect(k.w).toBeGreaterThan(80); expect(k.x - k.w / 2).toBeGreaterThan(-1); expect(k.x + k.w / 2).toBeLessThan(width + 1); expect(k.y - k.h / 2).toBeGreaterThan(-1); expect(k.y + k.h / 2).toBeLessThan(height + 1) }
  // nothing of the others is left at the corners
  for (const [x, y] of [[3, 3], [width - 3, 3], [3, height - 3], [width - 3, height - 3]]) expect(await page.evaluate(([x, y]) => window.spaces.at(x, y), [x, y]), `${x} ${y}`).toMatch(/^Vacanza/)
  await out(hands); expect(await places(hands), 'nobody has moved').toEqual(was)
  // it can be gone through, and so can the ones inside it
  await hands.enter(I); expect((await hands.state()).here).toBe(I); await out(hands)
  await hands.enter(V); await hands.tap(pen(page)); await hands.tap(hands.button('Ovunque')); await hands.tap(pen(page)); expect((await hands.state()).spaces.filter((s) => s.path.startsWith(V)).map((s) => [s.path, Math.round(s.x), Math.round(s.y), Math.round(s.r)])).toEqual(free)
  await out(hands); await hands.tap(pen(page)); await hands.tap(hands.button('Mattonelle')); await hands.tap(pen(page)); const tiles = await places(hands); await hands.enter(V); await dress(hands, 'Pastello')
  expect((await hands.state()).spaces.filter((s) => s.path.startsWith(`${V} /`)).every((s) => s.w === undefined), 'free inside a tile').toBe(true); await hands.enter(D); expect((await hands.state()).here).toBe(D); await out(hands); expect(await places(hands)).toEqual(tiles)
})

test('here: something new goes where one is, in both ways', async ({ hands, page }) => {
  await hands.enter(V); await dress(hands, 'Mattonelle'); await hands.tap(hands.button('Aggiungi')); await hands.tap(page.locator('#menu').getByRole('button', { name: 'Spazio' })); await hands.keyboardClosed(); let s = await hands.state(); expect(s.here).toMatch(/^Vacanza \//); await hands.tap(page.locator('#exit')); s = await hands.state(); const kids = s.spaces.filter((k) => k.path.startsWith(`${V} /`)); expect(kids.length).toBe(3); expect(kids.every((k) => k.w > 0)).toBe(true)
  // dragged from there onto the map, where they are free
  await hands.tap(hands.button('Annulla')); const k = await hands.space(I); await hands.hold(k); await hands.tap(hands.button('Colora')); await hands.tap(hands.button('Colore 6')); await page.keyboard.press('Escape'); expect((await hands.space(I)).seen).toBe('#b3def5')
})

test('here: one tap takes it back, and so does undo', async ({ hands, page }) => {
  const was = await looks(hands); await hands.enter(V); await dress(hands, 'Mattonelle'); const tiles = await looks(hands); await hands.tap(hands.button('Annulla')); expect(await looks(hands)).toEqual(was)
  await dress(hands, 'Mattonelle'); await hands.tap(pen(page)); await expect(hands.button('Solo qui')).toHaveAttribute('aria-pressed', 'true'); await hands.tap(hands.button('Ovunque')); expect(await looks(hands)).toEqual(was); await hands.tap(hands.button('Annulla')); expect(await looks(hands)).toEqual(tiles); await expect(hands.button('Solo qui')).toHaveAttribute('aria-pressed', 'true')
  // one made here is mine too
  await hands.button('A caso').scrollIntoViewIfNeeded(); await hands.tap(hands.button('A caso')); await expect(hands.button('Il mio')).toHaveAttribute('aria-pressed', 'true'); await hands.tap(hands.button('Annulla')); expect(await looks(hands)).toEqual(tiles)
})

test('here: one writes with the letters of the place', async ({ hands, page }) => {
  await hands.enter(V); await dress(hands, 'Quaderno'); await hands.tap(hands.button('Aggiungi')); await hands.tap(hands.button('Scrivi')); const t = page.getByLabel('Testo della nota'); expect(await t.evaluate((e) => getComputedStyle(e).fontFamily)).toMatch(/courier|mono/i); await page.keyboard.type('a macchina'); await t.blur()
  expect(await page.locator('#dock button').first().evaluate((e) => getComputedStyle(e).fontFamily), 'the buttons stay mine').not.toMatch(/courier|mono/i)
  await out(hands); await hands.enter('Idee di Natale'); await hands.tap(hands.button('Aggiungi')); await hands.tap(hands.button('Scrivi')); expect(await t.evaluate((e) => getComputedStyle(e).fontFamily)).not.toMatch(/courier|mono/i); await t.blur()
})

const CUT = { shape: 'cutout', fill: 'tempera', edge: 'shadow', palette: 'tempera', letters: 'book', layout: 'free', closed: 'inside' }
const dressed = (theme) => { const l = nine(); l[1] = doc('Uno', { Uno: { type: 'space', name: 'Uno', color: '#b3def5', theme }, 'Uno-note': { type: 'note', parent: 'Uno', x: 0, y: 0, w: 0.3, z: 1, bg: 1, text: 'nota Uno' } }); return l }
saved('here: it shows without reading the space', async ({ visit }) => {
  const hands = await visit(dressed(CUT)), l = await looks(hands); expect((await hands.state()).read).not.toContain('Uno'); expect(l.Uno).toContain('tempera'); expect(l.Uno).not.toBe(l.Due); expect((await hands.space('Uno')).shows?.length, 'what it has shows too').toBe(1)
})

saved('here: a broken look breaks nothing', async ({ visit, page }) => {
  const bad = [{ shape: 'domani', fill: 7, edge: null, palette: 'photo', letters: 'book', layout: 'spirale', colors: { sheet: 'rosso', ink: [], crayons: 3 }, radii: ['a'] }, 'mattonelle', 12, [], { shape: 'mine' }], problems = []; page.on('pageerror', (e) => problems.push(e.message))
  for (const theme of bad) { const hands = await visit(dressed(theme)); expect((await hands.state()).spaces.length).toBe(9); await hands.enter('Uno'); expect((await hands.state()).here).toBe('Uno'); await hands.tap(pen(page)); await expect(hands.button('Pastello')).toBeVisible() }
  expect(problems).toEqual([])
})

test('here: it goes along when the space is moved', async ({ hands }) => {
  const N = 'La città nebbiosa', T = 'Idee di Natale'; await hands.enter(N); await dress(hands, 'Ritagli'); const { [N]: look } = await looks(hands); await out(hands)
  await hands.drag(await hands.space(N), [() => hands.space(T)]); await expect.poll(async () => (await looks(hands))[`${T} / ${N}`]).toBe(look); await hands.settle()
  await hands.tap(hands.button('Annulla')); await expect.poll(async () => (await looks(hands))[N]).toBe(look)
})

test('here: the menu leaves the map in sight', { tag: '@layout' }, async ({ hands, page }) => {
  await hands.enter(D); await dress(hands, 'Ritagli'); await hands.tap(pen(page)); const b = await page.locator('#look').boundingBox(), { width, height } = page.viewportSize(); expect(b.width * b.height, 'more than half of the screen is still the map').toBeLessThan(width * height * 0.5); expect(b.y).toBeGreaterThan(height * 0.45)
  for (const k of await page.locator('#look button').all()) { const q = await k.boundingBox(); expect(Math.min(q.width, q.height), await k.textContent()).toBeGreaterThanOrEqual(44) }
  const u = await hands.button('Annulla').boundingBox(); expect(u.y + u.height <= b.y || u.x + u.width <= b.x, 'undo is not under it').toBe(true)
})

test('here: on a phone held sideways the looks are in sight at once', async ({ hands, page, hasTouch }) => {
  test.skip(!hasTouch, 'a low screen is a phone')
  await page.setViewportSize({ width: 844, height: 390 }); await page.waitForFunction(() => { const k = document.getElementById('map'); return innerWidth === 844 && k.width > k.height }); await page.waitForTimeout(300); await hands.settle()
  await hands.enter('Vacanza'); await expect.poll(async () => (await hands.state()).here).toBe('Vacanza'); await hands.tap(hands.button('Colore')); const panel = await page.locator('#look').boundingBox()
  for (const name of ['Ovunque', 'Solo qui', 'Pastello', 'Mattonelle']) { const b = await hands.button(name).boundingBox(); expect(b.y + b.height * 0.8, name).toBeLessThan(panel.y + panel.height) }
  expect(await page.locator('#look p').innerText()).toMatch(/tutta la tua mappa/); const before = (await hands.state()).look; await hands.tap(hands.button('Mattonelle')); expect((await hands.state()).look).not.toBe(before)
})
