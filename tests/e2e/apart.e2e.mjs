import { test, expect } from './hands.mjs'
import { doc, nine, test as saved } from './saved.mjs'

// a look for one thing only, given from outside: a card, or a space with what is in it
const NOTE = 'la spiaggia giusta', V = 'Vacanza', D = 'Vacanza / Dove dormire', I = 'Vacanza / Itinerario', L = { tag: '@layout' }
const all = async (hands) => { const s = await hands.state(); return Object.fromEntries([...s.spaces.map((k) => [k.path, k.look]), ...s.items.map((i) => [i.id, i.look])]) }
const row = (page) => page.locator('#look .look'), names = (page) => row(page).evaluateAll((l) => l.map((b) => b.getAttribute('aria-label'))), pen = (page) => page.locator('#crayon')
/** Closed, the thing is still chosen: once more, and nothing is. */
const leave = async (hands) => { for (let i = 0; i < 2; i++) await hands.page.keyboard.press('Escape'); await hands.settle() }
const open = async (hands, what) => { await hands.hold(what); await hands.tap(hands.page.locator('#around').getByRole('button', { name: 'Modifica' })) }
/** The rows move sideways, as with a finger. */
const choose = async (hands, name) => { await hands.button(name).evaluate((b) => b.scrollIntoView({ block: 'nearest', inline: 'nearest' })); await hands.tap(hands.button(name)) }
const chosen = (hands, name) => expect(hands.button(name)).toHaveAttribute('aria-pressed', 'true')
/** How much two pictures of the row differ: how many points out of a thousand. */
const apart = (page, group) => page.evaluate((group) => {
  const l = [...document.querySelectorAll(group)].map((k) => { const c = document.createElement('canvas'); c.width = c.height = 96; const g = c.getContext('2d'); g.drawImage(k, 0, 0, 96, 96); return g.getImageData(0, 0, 96, 96).data }), out = []
  l.forEach((a, i) => l.slice(i + 1).forEach((b) => { let n = 0; for (let p = 0; p < a.length; p += 4) if (Math.abs(a[p] - b[p]) + Math.abs(a[p + 1] - b[p + 1]) + Math.abs(a[p + 2] - b[p + 2]) + Math.abs(a[p + 3] - b[p + 3]) > 30) n++; out.push((n * 1000) / 9216) })); return { n: l.length, least: Math.min(...out) }
}, group)

test('apart: one card, in three taps, and nothing else changes', L, async ({ hands, page }) => {
  await hands.enter(V); const was = await all(hands), n = await hands.thing(NOTE); await hands.tap(n); await hands.tap(hands.button('Modifica')); await chosen(hands, 'Come il resto');
  await hands.tap(hands.button('Ritagli')); hands.within(3); await chosen(hands, 'Ritagli'); let now = await all(hands); expect(now[n.id]).not.toBe(was[n.id]); expect({ ...now, [n.id]: was[n.id] }).toEqual(was)
  await hands.tap(hands.button('Quaderno')); await hands.tap(hands.button('Annulla')); expect((await all(hands))[n.id]).toBe(now[n.id]); await chosen(hands, 'Ritagli')
  await hands.tap(hands.button('Come il resto')); expect(await all(hands)).toEqual(was); await hands.tap(hands.button('Annulla')); expect(await all(hands)).toEqual(now)
  // its colour is another thing, and stays its own
  await hands.tap(hands.button('Colore 6')); now = await hands.thing(NOTE); expect(now.look).not.toBe(was[n.id]); expect(now.o.color).toBe('#b3def5')
})

const KINDS = { nota: { type: 'note', text: 'nota', color: '#ffe59a' }, foto: { type: 'photo', name: 'foto', aspect: 0.75 }, link: { type: 'link', text: 'un sito', url: 'https://example.com' }, file: { type: 'file', name: 'conti.pdf' }, disegno: { type: 'drawing', aspect: 1, strokes: [['#ffb9b0', 0.1, 0.1, 0.9, 0.9], ['#a9d8b8', 0.1, 0.9, 0.9, 0.1]] }, mese: { type: 'calendar' }, gioco: { type: 'game', game: 'connect4' } }
const kinds = () => [doc('map', { me: { type: 'me', who: 'test' }, Uno: { type: 'place', x: 0, y: 0, r: 140 } }), doc('Uno', { Uno: { type: 'space', name: 'Uno', color: '#b3def5' }, ...Object.fromEntries(Object.entries(KINDS).map(([id, k], i) => [id, { parent: 'Uno', x: ((i % 3) - 1) * 0.3, y: (Math.floor(i / 3) - 1) * 0.42, w: 0.22, z: i + 1, ...k }])) })]
saved('apart: every kind of card', async ({ visit, page }) => {
  saved.setTimeout(60_000) // seven of them
  const hands = await visit(kinds()); await hands.enter('Uno'); const was = await all(hands), item = async (id) => (await hands.state()).items.find((i) => i.id === id)
  for (const id of Object.keys(KINDS)) {
    const i = await item(id); await open(hands, { x: i.x, y: i.y - i.h * 0.36 }); const l = await names(page); expect(l[0], id).toBe('Come il resto'); expect(l.length, `${id}: something to choose`).toBeGreaterThanOrEqual(4)
    const q = await apart(page, '#look .look canvas'); expect(q.least, `${id}: two of them look the same`).toBeGreaterThan(1.5)
    await choose(hands, l[1]); expect((await item(id)).look, id).not.toBe(was[id]); await leave(hands)
  }
})

test('apart: as around it is what is around it', async ({ hands, page }) => {
  await hands.enter(V); await hands.tap(pen(page)); await hands.tap(hands.button('Quaderno')); await hands.tap(pen(page)); const s = (await hands.space(V)).look, n = await hands.thing(NOTE); expect(n.look).toBe(s)
  await open(hands, n); expect(await names(page), 'what it has already is not there twice').not.toContain('Quaderno'); expect(await names(page)).toContain('Pastello'); await hands.tap(hands.button('Ritagli')); expect((await hands.thing(NOTE)).look).not.toBe(s)
  await hands.tap(hands.button('Come il resto')); expect((await hands.thing(NOTE)).look).toBe(s); await leave(hands)
  // and goes on following it
  await hands.tap(pen(page)); await hands.tap(hands.button('Ritagli')); expect((await hands.thing(NOTE)).look).toBe((await hands.space(V)).look); expect((await hands.thing(NOTE)).look).not.toBe(s)
})

test('apart: the pictures are of that card, and no two are the same', L, async ({ hands, page }) => {
  await hands.enter(V); await open(hands, await hands.thing(NOTE)); const q = await apart(page, '#look .look canvas'); expect(q.n).toBeGreaterThanOrEqual(4); expect(q.least).toBeGreaterThan(1.5)
  // the paper of that note, in the middle of its picture
  const middle = () => page.evaluate(() => { const k = document.querySelector('#look .look canvas'), d = k.getContext('2d').getImageData(k.width * 0.85, k.height * 0.5, 1, 1).data; return [...d] }), a = await middle(); await hands.tap(hands.button('Colore 6')); const b = await middle(); expect(b).not.toEqual(a); expect(b[2]).toBeGreaterThan(b[0]); expect(b[3]).toBe(255)
})

test('apart: on a card only what shows on a card', async ({ hands, page }) => {
  await hands.enter(V); await open(hands, await hands.thing(NOTE)); await choose(hands, 'Modifica'); const groups = await page.locator('#look .line').evaluateAll((l) => l.map((d) => d.getAttribute('aria-label')))
  expect(groups).toEqual(['Aspetti', 'Colori', 'Carta e bordo', 'Lettere']); for (const g of ['Colori', 'Carta e bordo']) expect((await apart(page, `#look .line[aria-label="${g}"] canvas`)).least, g).toBeGreaterThan(1.5)
  await expect(hands.button('Fatto')).toBeVisible(); const was = (await hands.thing(NOTE)).look; await choose(hands, 'Macchina'); expect((await hands.thing(NOTE)).look).not.toBe(was); await chosen(hands, 'Il mio')
  // any other: always something that can be seen
  for (let i = 0; i < 4; i++) { const before = (await hands.thing(NOTE)).look; await choose(hands, 'A caso'); expect((await hands.thing(NOTE)).look).not.toBe(before) }
})

test('apart: a space, with what is in it', L, async ({ hands, page }) => {
  await hands.enter(V); await open(hands, await hands.space(D)); await hands.tap(hands.button('Quaderno')); await leave(hands); await hands.tap(page.locator('#exit')); const was = await all(hands); hands.count = 0
  await open(hands, await hands.space(V)); await hands.tap(hands.button('Ritagli')); hands.within(3); const now = await all(hands)
  expect(now[V]).not.toBe(was[V]); expect(now[I]).toBe(now[V]); expect(now[D], 'it had its own').toBe(was[D]); expect(now['Idee di Natale']).toBe(was['Idee di Natale']); expect((await hands.state()).look).toBe(was['Idee di Natale'])
  // the same as from inside
  await leave(hands); await hands.enter(V); await hands.tap(pen(page)); await chosen(hands, 'Modifica la selezione'); await chosen(hands, 'Ritagli'); await hands.tap(pen(page)); await hands.tap(page.locator('#exit'))
  await open(hands, await hands.space(V)); await hands.tap(hands.button('Come il resto')); expect(await all(hands)).toEqual(was)
})

test('apart: it stays in sight over the menu', L, async ({ hands, page }) => {
  const over = async (b, r) => { const p = await page.locator('#look').boundingBox(); expect(b.y + r <= p.y + 1 || b.x + r <= p.x || b.x - r >= p.x + p.width, 'over the menu').toBe(true); expect(b.y).toBeGreaterThan(70) }
  await hands.enter(V); const at = async () => { const s = await hands.space(V); return [s.x, s.y, s.r].map(Math.round) }, was = await at(), low = (await hands.state()).items.filter((i) => i.in === V).sort((a, b) => b.y - a.y)[0], now = async () => (await hands.state()).items.find((i) => i.id === low.id)
  await open(hands, { x: low.x, y: low.y - low.h * 0.42 }); let i = await now(); await over(i, Math.max(i.h, i.w) / 2 - Math.max(0, i.w - i.h) / 2); await choose(hands, 'Modifica'); await hands.settle(); i = await now(); await over(i, i.h / 2)
  for (const b of await page.locator('#look button:visible').all()) { const q = await b.boundingBox(); expect(Math.min(q.width, q.height), await b.getAttribute('aria-label')).toBeGreaterThanOrEqual(44) }
  await leave(hands); expect(await at(), 'back').toEqual(was)
})

test('apart: on a phone held sideways too', async ({ hands, page, hasTouch }) => {
  test.skip(!hasTouch, 'a low screen is a phone')
  await page.setViewportSize({ width: 844, height: 390 }); await page.waitForFunction(() => { const k = document.getElementById('map'); return innerWidth === 844 && k.width > k.height }); await page.waitForTimeout(300); await hands.settle(); await hands.enter(V)
  for (const text of [NOTE, 'Crema solare']) {
    const card = async () => (await hands.state()).items.find((i) => i.text.startsWith(text)); await open(hands, await card()); await hands.settle(); const i = await card(), p = await page.locator('#look').boundingBox()
    expect(i.y + i.h / 2 + 8, `${text}: some air over the menu`).toBeLessThanOrEqual(p.y); expect(i.y - i.h / 2, 'all of it').toBeGreaterThan(0); await leave(hands)
  }
})

test('apart: it keeps its look while the map moves', async ({ hands, page }) => {
  // the paper of that card on the map, after every frame
  await page.addInitScript((text) => {
    const raf = window.requestAnimationFrame.bind(window), seen = (window.__papers = []), paper = (window.__paper = () => { const s = window.spaces.state(), i = s.items.find((i) => i.text === text), m = document.getElementById('map'), D = m.width / innerWidth; return { moving: s.moving, w: i.w, rgb: [...m.getContext('2d').getImageData((i.x - i.w * 0.44) * D, (i.y + i.h * 0.3) * D, 1, 1).data].slice(0, 3) } })
    window.requestAnimationFrame = (f) => raf((t) => { f(t); if (window.__watch) seen.push(paper()) })
  }, NOTE); await page.reload(); await hands.settle()
  await hands.enter(V); await open(hands, await hands.thing(NOTE)); await hands.tap(hands.button('Colore 6')); const usual = (await page.evaluate(() => window.__paper())).rgb
  await hands.tap(hands.button('Ritagli')); await leave(hands); await page.waitForTimeout(1200)
  const far = (a, b) => Math.max(...a.map((v, i) => Math.abs(v - b[i]))), own = (await page.evaluate(() => window.__paper())).rgb; expect(far(own, usual), `${own} is not ${usual}`).toBeGreaterThan(12)
  await page.evaluate(() => { window.__watch = true }); await hands.pinch(await hands.thing(NOTE), 1.3); const l = (await page.evaluate(() => window.__papers)).filter((p) => p.moving)
  expect(l.length).toBeGreaterThan(2); expect(new Set(l.map((p) => Math.round(p.w))).size, 'it was getting bigger').toBeGreaterThan(2); for (const p of l) expect(far(p.rgb, own), `${p.rgb} instead of ${own}`).toBeLessThanOrEqual(4)
})

test('apart: it goes along', async ({ hands, page }) => {
  await hands.enter(V); await open(hands, await hands.thing(NOTE)); await hands.tap(hands.button('Ritagli')); await leave(hands); const { look } = await hands.thing(NOTE)
  await hands.drag(await hands.thing(NOTE), [() => hands.space(D)]); let n = await hands.thing(NOTE); expect(n.in).toBe(D); expect(n.look).toBe(look); await hands.tap(hands.button('Annulla')); n = await hands.thing(NOTE); expect(n.in).toBe(V); expect(n.look).toBe(look)
  // in the dump and back
  await hands.drag(n, [page.locator('#toDump')]); await hands.tap(page.locator('#toDump')); await hands.button('Vedi tutto').or(page.locator('#dumpAll')).first().click(); await hands.tap(page.locator('#grid button').filter({ has: page.locator('canvas') }).and(page.getByLabel(NOTE))); await hands.tap(hands.button('Modifica')); await expect(hands.button('Colore 1')).toBeVisible(); await expect(row(page), 'there is nothing around it there').toHaveCount(0)
})

saved('apart: a broken look breaks nothing', async ({ visit, page }) => {
  const problems = []; page.on('pageerror', (e) => problems.push(e.message)); page.on('console', (m) => m.type() === 'error' && problems.push(m.text()))
  for (const theme of [{ shape: 7, edge: ['ink'], palette: 'photo', colors: { sheet: 'x', ink: 3, crayons: [{}] }, letters: '__proto__', layout: 'constructor' }, 'ritagli', 12, [], true, { by: { a: 1 } }]) {
    const l = nine(), d = l[1]; d.objects['Uno-note'].theme = [theme, '000000001-0000-test']; const hands = await visit(l); await hands.enter('Uno'); const n = await hands.thing('nota Uno'); expect(n.look).toBe((await hands.state()).look); await open(hands, n); await expect(hands.button('Ritagli')).toBeVisible()
  }
  expect(problems).toEqual([])
})
