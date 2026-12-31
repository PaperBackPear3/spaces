import { test, expect } from './hands.mjs'
import { doc, nine, test as saved } from './saved.mjs'

// one pencil: it changes what is chosen or, with nothing chosen, the place one is in
const L = { tag: '@layout' }, V = 'Vacanza', D = 'Vacanza / Dove dormire', I = 'Vacanza / Itinerario', NOTE = 'la spiaggia giusta', LONG = 'Crema solare'
const pen = (page) => page.locator('#crayon'), panel = (page) => page.locator('#look'), what = (page) => page.locator('#what').getByRole('button'), looks = (page) => page.locator('#look .look')
const pressed = (hands, name) => expect(hands.button(name)).toHaveAttribute('aria-pressed', 'true')
const all = async (hands) => { const s = await hands.state(); return { map: s.look, ...Object.fromEntries([...s.spaces.map((k) => [k.path, k.look]), ...s.items.map((i) => [i.id, i.look])]) } }
const choose = async (hands, name) => { const b = hands.button(name); await b.evaluate((e) => e.scrollIntoView({ block: 'nearest', inline: 'nearest' })); await hands.tap(b) }
const thing = async (hands, text) => (await hands.state()).items.find((i) => i.text?.startsWith(text))
/** What is written on this device, the same as long as nobody writes. */
const written = (page) => page.evaluate(async () => { await window.spaces.flush(); const db = await new Promise((ok) => { const r = indexedDB.open('spaces'); r.onsuccess = () => ok(r.result) }), l = await new Promise((ok) => { const r = db.transaction('docs').objectStore('docs').getAll(); r.onsuccess = () => ok(r.result) }); db.close(); return JSON.stringify(l.map((d) => d.doc)) })
async function several(hands, ...l) { await hands.tap(await l[0]()); await hands.tap(hands.page.locator('#pickMore')); for (const k of l.slice(1)) await hands.tap(await k()) }

test('pencil: it changes what is chosen, and gives the choice back', L, async ({ hands, page }) => {
  await hands.enter(V); const { seen } = await hands.space(V), n = await hands.thing(NOTE); await hands.tap(n); const around = await page.locator('#around > *').allTextContents()
  await hands.tap(pen(page)); await hands.tap(hands.button('Colore 6')); hands.within(3); expect((await hands.thing(NOTE)).o.color).toBe('#b3def5'); expect((await hands.space(V)).seen, 'not the place').toBe(seen)
  await hands.tap(hands.button('Fatto')); await expect(panel(page)).toBeHidden(); await expect(page.locator('#around > *')).toHaveText(around)
  // the same from the pencil, from the map, and from Esc
  await hands.tap(pen(page)); await hands.tap(pen(page)); await expect(panel(page)).toBeHidden(); await expect(page.locator('#around > *')).toHaveText(around)
  await hands.tap(pen(page)); await hands.tap(await hands.emptySpot({ inside: true })); await expect(panel(page)).toBeHidden(); await expect(page.locator('#around > *')).toHaveText(around)
  await hands.tap(pen(page)); await page.keyboard.press('Escape'); await expect(panel(page)).toBeHidden(); await expect(page.locator('#around > *')).toHaveText(around)
  // with nothing chosen it is the place
  await page.keyboard.press('Escape'); await hands.tap(pen(page)); await hands.tap(hands.button('Colore 1')); expect((await hands.space(V)).seen).not.toBe(seen); await hands.tap(hands.button('Fatto')); await expect(page.locator('#around > *').first()).toBeHidden()
})

test('pencil: several at once, and one undo', L, async ({ hands, page }) => {
  await hands.enter(V); const was = await all(hands), ids = [(await hands.thing(NOTE)).id, (await thing(hands, LONG)).id], colors = async () => Promise.all([NOTE, LONG].map(async (t) => (await thing(hands, t)).o.color)), before = await colors()
  await several(hands, () => hands.thing(NOTE), () => thing(hands, LONG)); await expect(page.locator('#manyActions button').first()).toHaveText('Modifica'); const picked = (await hands.state()).picked.slice().sort()
  await hands.tap(page.locator('#manyEdit')); await expect(page.locator('#many')).toBeHidden(); await hands.tap(hands.button('Colore 6')); expect(await colors()).toEqual(['#b3def5', '#b3def5']); await pressed(hands, 'Colore 6')
  await hands.tap(hands.button('Annulla')); expect(await colors()).toEqual(before)
  await choose(hands, 'Ritagli'); const now = await all(hands); for (const k in was) if (ids.includes(k)) expect(now[k], k).not.toBe(was[k]); else expect(now[k], k).toBe(was[k])
  await hands.tap(hands.button('Annulla')); expect(await all(hands)).toEqual(was)
  await hands.tap(hands.button('Fatto')); await expect(page.locator('#many')).toBeVisible(); expect((await hands.state()).picked.slice().sort()).toEqual(picked)
  // from the corner it is the same, and nothing of the choice is lost
  await hands.tap(pen(page)); await hands.tap(hands.button('Colore 4')); expect(new Set(await colors()).size).toBe(1); await hands.tap(pen(page)); expect((await hands.state()).picked.slice().sort()).toEqual(picked)
})

test('pencil: the bar of several leaves undo where it was', L, async ({ hands, page }) => {
  await hands.enter(V); await several(hands, () => hands.thing(NOTE), () => thing(hands, LONG)); await hands.tap(page.locator('#manyEdit')); await hands.tap(hands.button('Colore 6')); await hands.tap(hands.button('Fatto'))
  const u = await hands.button('Annulla').boundingBox(), { width, height } = page.viewportSize(); expect(height - u.y - u.height, 'in its corner').toBeLessThan(40)
  for (const b of await page.locator('#many button').all()) { const q = await b.boundingBox(); expect(q.x >= u.x + u.width || q.y + q.height <= u.y, 'beside it').toBe(true); expect(q.x + q.width).toBeLessThanOrEqual(width); expect(Math.min(q.width, q.height)).toBeGreaterThanOrEqual(44); expect(await b.evaluate((e) => e.scrollWidth <= e.clientWidth + 1), 'its word is all there').toBe(true) }
})

test('pencil: of several, a part changes and the rest stays as it was', async ({ hands, page }) => {
  await hands.enter(V); const look = async (t) => (await thing(hands, t)).look; await hands.tap(await hands.thing(NOTE)); await hands.tap(pen(page)); await choose(hands, 'Ritagli'); await hands.tap(pen(page)); await page.keyboard.press('Escape')
  await several(hands, () => hands.thing(NOTE), () => thing(hands, LONG)); await hands.tap(pen(page)); const before = [await look(NOTE), await look(LONG)]; await choose(hands, 'Modifica'); await choose(hands, 'Macchina'); const now = [await look(NOTE), await look(LONG)]
  expect(now[0]).not.toBe(before[0]); expect(now[1]).not.toBe(before[1]); expect(now[0], 'each keeps its own colours').not.toBe(now[1]); for (const l of now) expect(l).toContain('typewriter')
  await hands.tap(hands.button('Annulla')); expect([await look(NOTE), await look(LONG)]).toEqual(before)
})

test('pencil: its icon and its name say what it will change', L, async ({ hands, page }) => {
  const icon = () => pen(page).locator('svg').innerHTML(), says = (name) => expect(pen(page)).toHaveAttribute('aria-label', name), seen = []
  await says('Modifica la mappa'); seen.push(await icon()); await hands.hold(await hands.space(V)); await says('Modifica «Vacanza»'); const space = await icon(); await page.keyboard.press('Escape'); await says('Modifica la mappa')
  await hands.enter(V); await says('Modifica «Vacanza»'); expect(await icon()).toBe(space); seen.push(space)
  await hands.tap(await hands.thing(NOTE)); await says('Modifica questa scheda'); seen.push(await icon()); await hands.tap(pen(page)); await says('Modifica questa scheda'); await hands.tap(pen(page)); await page.keyboard.press('Escape')
  await several(hands, () => hands.thing(NOTE), () => thing(hands, LONG)); await says('Modifica le 2 cose selezionate'); seen.push(await icon()); expect(new Set(seen).size).toBe(4)
  await page.keyboard.press('Escape'); await says('Modifica «Vacanza»'); const b = await pen(page).boundingBox(); expect(Math.min(b.width, b.height)).toBeGreaterThanOrEqual(44)
})

test('pencil: the four icons can be told apart', async ({ hands, page }) => {
  // as they are on the screen, without what is behind the button
  const ink = () => pen(page).evaluate(async (b) => { const svg = b.querySelector('svg').cloneNode(true); svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); svg.setAttribute('width', 24); svg.setAttribute('height', 24); svg.insertAdjacentHTML('afterbegin', '<style>*{fill:none;stroke:#000;stroke-width:1.8}.under{fill:#fff;stroke:#fff;stroke-width:5.5}</style>'); const i = new Image(); i.src = 'data:image/svg+xml,' + encodeURIComponent(new XMLSerializer().serializeToString(svg)); await i.decode(); const k = document.createElement('canvas'); k.width = k.height = 24; const c = k.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, 24, 24); c.drawImage(i, 0, 0); return [...c.getImageData(0, 0, 24, 24).data].filter((_, i) => i % 4 === 0) })
  const l = [await ink()]; await hands.enter(V); l.push(await ink()); await hands.tap(await hands.thing(NOTE)); l.push(await ink()); await page.keyboard.press('Escape'); await several(hands, () => thing(hands, LONG), () => hands.thing(NOTE)); l.push(await ink())
  for (let a = 0; a < 4; a++) { expect(l[a].filter((v) => v < 128).length, 'it is drawn').toBeGreaterThan(40); for (let b = 0; b < a; b++) expect(l[a].filter((v, i) => Math.abs(v - l[b][i]) > 96).length, `${a} and ${b}`).toBeGreaterThan(24) }
})

test('pencil: the same panel from both doors, and one word', async ({ hands, page }) => {
  const names = () => panel(page).locator('button:visible').evaluateAll((l) => l.map((b) => b.getAttribute('aria-label') ?? b.textContent)); await hands.enter(V)
  for (const at of [() => hands.thing(NOTE), () => hands.space(D)]) {
    await hands.hold(await at()); await hands.tap(page.locator('#around').getByRole('button', { name: 'Modifica', exact: true })); const a = await names(); await hands.tap(hands.button('Fatto')); await hands.tap(pen(page)); expect(await names()).toEqual(a); await hands.tap(pen(page)); await page.keyboard.press('Escape')
  }
  expect(await page.locator('body').innerText()).not.toMatch(/Colora|Cambialo|Ovunque|Solo qui|modo mio|Prendilo/)
})

test('pencil: what, colours, looks, who, and one way to finish', L, async ({ hands, page }) => {
  await hands.enter(V); await hands.tap(pen(page)); await expect(what(page)).toHaveText(['Modifica la selezione', 'Modifica tutto']); await expect(page.locator('#options button')).toHaveText(['Per tutti', 'Solo per me', 'Fatto']); await expect(looks(page).first()).toHaveAttribute('aria-label', 'Come il resto')
  const { height } = page.viewportSize(), y = async (k) => (await page.locator(k).first().boundingBox()).y; if (height > 480) { const l = [await y('#what'), await y('#colors'), await y('#looks .look'), await y('#options')]; expect(l).toEqual([...l].sort((a, b) => a - b)) }
  // the way to finish is in sight also with all the parts of a look open
  await choose(hands, 'Modifica'); const p = await panel(page).boundingBox(), f = await hands.button('Fatto').boundingBox(); expect(f.y + f.height).toBeLessThanOrEqual(p.y + p.height); expect(f.x + f.width / 2, 'at the end of its row').toBeGreaterThan(p.x + p.width / 2)
  expect(await hands.button('Fatto').evaluate((b) => { const r = b.getBoundingClientRect(), e = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return b.contains(e) })).toBe(true)
  await hands.tap(hands.button('Fatto')); await expect(panel(page)).toBeHidden()
  // on the map too, and for something that is not shared
  await hands.tap(page.locator('#exit')); await hands.tap(pen(page)); await expect(page.locator('#options button')).toHaveText(['Fatto']); await hands.tap(hands.button('Fatto')); await expect(panel(page)).toBeHidden(); await hands.keyboardNeverOpened()
})

saved('pencil: choosing what writes nothing', async ({ visit, page }) => {
  const hands = await visit(nine()); await hands.enter('Uno'); await hands.tap(await hands.thing('nota Uno')); await hands.tap(pen(page)); await pressed(hands, 'Modifica la selezione'); const was = await all(hands), kept = await written(page)
  await hands.tap(hands.button('Modifica tutto')); await pressed(hands, 'Modifica tutto'); await expect(page.locator('#colors')).toBeHidden(); await expect(hands.button('Come il resto')).toHaveCount(0); await hands.tap(hands.button('Modifica la selezione')); await hands.tap(hands.button('Modifica tutto'))
  expect(await all(hands)).toEqual(was); expect(await written(page)).toBe(kept); await expect(hands.button('Annulla')).toBeHidden()
  await hands.tap(hands.button('Fatto')); await hands.tap(pen(page)); await pressed(hands, 'Modifica la selezione')
})

test('pencil: everything, and what is chosen goes along', L, async ({ hands, page }) => {
  await hands.enter(V); await hands.tap(await hands.thing(NOTE)); await hands.tap(pen(page)); await choose(hands, 'Quaderno'); const was = await all(hands), id = (await hands.thing(NOTE)).id; expect(was[id]).not.toBe(was.map)
  await hands.tap(hands.button('Modifica tutto')); await choose(hands, 'Ritagli'); const now = await all(hands); expect(now.map).not.toBe(was.map); for (const k in now) expect(now[k], k).toBe(now.map)
  await hands.tap(hands.button('Annulla')); expect(await all(hands), 'one undo for both').toEqual(was)
})

test('pencil: no question where there is one answer', async ({ hands, page }) => {
  await hands.tap(pen(page)); await expect(page.locator('#what')).toBeHidden(); await expect(hands.button('Foglio 2')).toBeVisible(); await hands.tap(pen(page))
  await hands.enter(V); await hands.tap(pen(page)); await expect(what(page)).toHaveCount(2); await choose(hands, 'Ritagli'); await expect(what(page), 'its own look goes with everything').toHaveCount(2); await hands.tap(hands.button('Fatto'))
  // what is in there has its look from it: the one of the map would not show
  await hands.tap(await hands.thing(NOTE)); await hands.tap(pen(page)); await expect(page.locator('#what')).toBeHidden(); await expect(hands.button('Come il resto')).toBeVisible(); await hands.tap(hands.button('Fatto'))
})

test('pencil: a look only for me', L, async ({ hands, page }) => {
  await hands.enter(V); const was = await all(hands); await hands.tap(pen(page)); await pressed(hands, 'Per tutti'); await hands.tap(hands.button('Solo per me')); expect(await all(hands), 'nothing yet').toEqual(was)
  await choose(hands, 'Ritagli'); hands.within(4); const mine = await all(hands); expect(mine[V]).not.toBe(was[V]); expect(mine[D], 'what is in there follows').toBe(mine[V]); expect(mine.map).toBe(was.map)
  await hands.tap(hands.button('Fatto')); await hands.tap(pen(page)); await pressed(hands, 'Solo per me'); await hands.tap(hands.button('Per tutti')); expect((await all(hands))[V], 'what the others see').toBe(was[V]); await hands.tap(hands.button('Annulla')); expect((await all(hands))[V]).toBe(mine[V])
})

const map = (mine, theme) => { const l = nine(); l[0] = doc('map', { me: { type: 'me', who: 'test' }, Uno: { type: 'place', x: 0, y: 0, r: 140 }, Due: { type: 'place', x: 320, y: 0, r: 140 }, mine_Uno: { type: 'mine', ...mine } }); l[1] = doc('Uno', { Uno: { type: 'space', name: 'Uno', color: '#b3def5', ...(theme && { theme }) }, 'Uno-note': { type: 'note', parent: 'Uno', x: 0, y: 0, w: 0.3, z: 1, bg: 1, text: 'nota Uno' }, p1: { type: 'person', name: 'Anna', at: 1 }, p2: { type: 'person', name: 'Bea', at: 1 } }); return l.slice(0, 3) }
const CUT = { shape: 'cutout', fill: 'tempera', edge: 'shadow', palette: 'tempera', letters: 'book', layout: 'free', closed: 'inside', by: 'somebody' }
saved('pencil: a space closed before stays closed', async ({ visit, page }) => {
  let hands = await visit(map({}, CUT)); const shows = async () => (await hands.space('Uno')).shows?.length ?? 0; expect(await shows()).toBe(1); hands = await visit(map({ closed: 'name' }, CUT)); expect(await shows()).toBe(0)
  await hands.hold(await hands.space('Uno')); await hands.tap(pen(page)); await choose(hands, 'Modifica'); await pressed(hands, 'Solo il nome'); await choose(hands, 'Si vede dentro'); await hands.tap(pen(page)); await page.keyboard.press('Escape'); await hands.settle(); expect(await shows()).toBe(1)
})

const mixed = () => [doc('map', { me: { type: 'me', who: 'test' }, Uno: { type: 'place', x: 0, y: 0, r: 140 } }), doc('Uno', { Uno: { type: 'space', name: 'Uno', color: '#b3def5' }, a: { type: 'note', parent: 'Uno', x: -0.3, y: -0.2, w: 0.25, z: 1, bg: 1, text: 'prima' }, b: { type: 'note', parent: 'Uno', x: 0.3, y: -0.2, w: 0.25, z: 2, bg: 1, text: 'seconda' }, c: { type: 'file', name: 'conti.pdf', parent: 'Uno', x: 0, y: 0.25, w: 0.25, z: 3 } })]
saved('pencil: several offer only what all of them accept', async ({ visit, page }) => {
  const hands = await visit(mixed()), at = (id) => async () => { const i = (await hands.state()).items.find((i) => i.id === id); return { x: i.x, y: i.y } }; await hands.enter('Uno')
  await several(hands, at('a'), at('b')); await hands.tap(pen(page)); await expect(hands.button('Colore 3')).toBeVisible(); await hands.tap(pen(page)); await hands.tap(await at('c')())
  await hands.tap(pen(page)); await expect(page.locator('#colors')).toBeHidden(); await expect(hands.button('Come il resto')).toBeVisible(); const was = await all(hands); await choose(hands, 'Ritagli'); const now = await all(hands); for (const k of ['a', 'b', 'c']) expect(now[k]).not.toBe(was[k]); expect(now.Uno).toBe(was.Uno)
  await choose(hands, 'Modifica'); expect(await page.locator('#look .line').evaluateAll((l) => l.map((d) => d.getAttribute('aria-label')))).toEqual(['Aspetti', 'Colori', 'Carta e bordo', 'Lettere'])
})

test('pencil: a game keeps Play first, and the pencil ends it', async ({ hands, page }) => {
  await hands.enter('Spazio con Marco'); const game = async () => (await hands.state()).items.find((i) => i.type === 'game'), moves = (o) => Object.keys(o).filter((k) => /^m\d/.test(k)).length, { look } = await game()
  await hands.tap(await game()); const l = await page.locator('#around > *').allTextContents(); expect(l[0]).toBe('Gioca'); expect(l.slice(-2)).toEqual(['Modifica', 'Elimina'])
  await hands.tap(pen(page)); await choose(hands, await looks(page).nth(1).getAttribute('aria-label')); expect((await game()).look).not.toBe(look); await hands.tap(hands.button('Fatto')); await expect(page.locator('#around > *')).toHaveText(l)
  // while playing nothing is chosen: the pencil is for the place, and after it a tap is not a move any more
  await hands.tap(hands.button('Gioca')); await expect(pen(page)).toHaveAttribute('aria-label', 'Modifica «Spazio con Marco»'); await hands.tap(pen(page)); await hands.tap(hands.button('Fatto'))
  const n = moves((await game()).o); await hands.tap(await game()); expect(moves((await game()).o)).toBe(n); await expect(hands.button('Gioca')).toBeVisible()
})

test('pencil: leaving the drawing of a shape gives the choice back', async ({ hands, page }) => {
  await hands.hold(await hands.space(V)); const l = await page.locator('#around > *').allTextContents(), was = await all(hands)
  await hands.tap(pen(page)); await choose(hands, 'Modifica'); await choose(hands, 'Disegnala'); await expect(panel(page)).toBeHidden(); await hands.tap(hands.button('Fatto')); await expect(page.locator('#around > *')).toHaveText(l); expect(await all(hands)).toEqual(was)
})

test('pencil: spaces together', L, async ({ hands, page }) => {
  await hands.enter(V); const seen = async () => Promise.all([D, I].map(async (p) => (await hands.space(p)).seen)), before = await seen()
  await hands.hold(await hands.space(D)); await hands.tap(page.locator('#pickMore')); await hands.tap(await hands.space(I)); await hands.tap(page.locator('#manyEdit')); await expect(page.locator('#options button')).toHaveText(['Per tutti', 'Solo per me', 'Fatto'])
  await hands.tap(hands.button('Colore 8')); const now = await seen(); expect(now[0]).toBe(now[1]); await hands.tap(hands.button('Annulla')); expect(await seen()).toEqual(before)
  await hands.tap(hands.button('Solo per me')); await hands.tap(hands.button('Colore 8')); for (const p of [D, I]) { const s = await hands.space(p); expect(s.colMine).not.toBeNull(); expect(s.seen).toBe(s.colMine) }
})
