import { test, expect } from './hands.mjs'
import cutouts from '../../src/themes/cutouts.ts'
import { themeOf } from '../../src/themes/engine.ts'
import pastel from '../../src/themes/pastel.ts'

// what a look is made of, chosen by looking at it: the menu of the pencil
const id = (look) => themeOf(look).id, now = async (hands) => (await hands.state()).look
const menu = async (hands, changing = false) => { await hands.tap(hands.page.locator('#crayon')); if (changing) await choose(hands, 'Cambialo'); hands.count = 0 }
/** The rows move sideways, as with a finger. */
const choose = async (hands, name) => { await hands.button(name).evaluate((b) => b.scrollIntoView({ block: 'nearest', inline: 'nearest' })); await hands.tap(hands.button(name)) }
const undo = (hands) => hands.tap(hands.button('Annulla'))
/** A closed line around the middle of what is in sight. */
const line = (hands, r) => { const { width, height } = hands.page.viewportSize(), at = (i) => { const a = (i / 20) * Math.PI * 2; return { x: width / 2 + Math.cos(a) * r * (1 - 0.35 * Math.sin(a)), y: height / 2 + Math.sin(a) * r * 1.3 } }; return [at(0), Array.from({ length: 20 }, (_, i) => at(i + 1))] }
async function drawShape(hands, r) { await choose(hands, 'Disegnala'); const [from, stops] = line(hands, r); await hands.drag(from, stops, { grab: 0 }) }
const picture = (page) => page.evaluate(async () => { const k = document.createElement('canvas'); k.width = 1200; k.height = 900; const c = k.getContext('2d'); ['#0a3d62', '#e58e26', '#78e08f', '#b71540', '#f6b93b', '#38ada9'].forEach((f, i) => { c.fillStyle = f; c.fillRect(i * 200, 0, 200, 900) }); const b = await new Promise((ok) => k.toBlob(ok, 'image/png')); return [...new Uint8Array(await b.arrayBuffer())] })
async function choosePhoto(hands, file) { const [chooser] = await Promise.all([hands.page.waitForEvent('filechooser'), choose(hands, 'Da una foto')]); await chooser.setFiles(file) }

test('recipe: each look is a picture with its name', { tag: '@layout' }, async ({ hands, page }) => {
  await menu(hands); const looks = page.locator('#look .look')
  expect(await looks.evaluateAll((l) => l.map((b) => [b.textContent, !!b.querySelector('canvas, svg'), b.getAttribute('aria-label')]))).toEqual([['Pastello', true, 'Pastello'], ['Mattonelle', true, 'Mattonelle'], ['Ritagli', true, 'Ritagli'], ['Quaderno', true, 'Quaderno'], ['Cambialo', true, 'Cambialo'], ['A caso', true, 'A caso']])
  // each its own picture, and none empty
  const seen = await page.locator('#look .look canvas').evaluateAll((l) => l.map((k) => { const d = k.getContext('2d').getImageData(0, 0, k.width, k.height).data; return new Set(Array.from({ length: 800 }, (_, i) => { const at = 4 * Math.floor((i * d.length) / 3200); return d.slice(at, at + 3).join() })).size }))
  for (const n of seen) expect(n).toBeGreaterThan(20)
  for (const b of await page.locator('#look button').all()) { const { width, height } = await b.boundingBox(); expect(Math.min(width, height), await b.getAttribute('aria-label')).toBeGreaterThanOrEqual(44) }
  await hands.tap(hands.button('Ritagli')); hands.within(1); expect(await now(hands)).toBe(id(cutouts)); await hands.keyboardNeverOpened()
})

test('recipe: one tap on an ingredient, and the map changes at once', { tag: '@layout' }, async ({ hands, page }) => {
  await menu(hands, true)
  const want = { ...pastel }, steps = [['Fiore', { shape: 'flower' }], ['Sasso', { shape: 'pebble' }], ['Ritaglio', { shape: 'cutout' }], ['Quadro', { shape: 'square' }], ['A incastro', { layout: 'tiles' }], ['Con aria', { layout: 'spaced' }], ['Libera', { layout: 'free' }], ['Si vede dentro', { closed: 'inside' }], ['Solo il nome', { closed: 'name' }], ['Carta a tempera', { fill: 'tempera' }], ['Graniglia', { fill: 'terrazzo' }], ['Righe', { fill: 'stripes' }], ['Pois', { fill: 'dots' }], ['Lino', { fill: 'linen' }], ['Senza bordo', { edge: 'none' }], ['Bordo a china', { edge: 'ink' }], ['Bordo cucito', { edge: 'stitched' }], ['Ombra', { edge: 'shadow' }],
    ['Maiolica', { palette: 'majolica' }], ['Colori a tempera', { palette: 'tempera' }], ['Evidenziatore', { palette: 'highlighter' }], ['Sabbia', { palette: 'sand' }], ['Tonda', { letters: 'round' }], ['Libro', { letters: 'book' }], ['Macchina', { letters: 'typewriter' }], ['Nuvola', { shape: 'cloud' }], ['Carta a pastello', { fill: 'crayon' }], ['Bordo a pastello', { edge: 'crayon' }], ['Colori pastello', { palette: 'pastel' }], ['A mano', { letters: 'hand' }]]
  const drawn = () => page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => { const k = document.getElementById('map'), d = k.getContext('2d').getImageData(0, 0, k.width, Math.round(k.height * 0.4)).data; let h = 7; for (let i = 0; i < d.length; i += 4 * 61) h = (h * 31 + d[i] + d[i + 1] * 3 + d[i + 2] * 7) | 0; ok(h) })))
  let before = await drawn()
  for (const [name, part] of steps) {
    hands.count = 0; await choose(hands, name); hands.within(1); Object.assign(want, part)
    expect(await now(hands), name).toBe(id(want)); await expect(hands.button(name)).toHaveAttribute('aria-pressed', 'true')
    const after = await drawn(); expect(after, `${name}: something changes on the map`).not.toBe(before); before = after
  }
  // back to where one started: it is Pastello again, and one leaves with Fatto
  await expect(hands.button('Pastello')).toHaveAttribute('aria-pressed', 'true'); await hands.tap(hands.button('Fatto')); await expect(hands.button('Fiore')).toHaveCount(0); await hands.keyboardNeverOpened()
})

test('recipe: two taps or holding a look open it to be changed', async ({ hands }) => {
  await menu(hands); await hands.tap(hands.button('Ritagli')); await hands.tap(hands.button('Ritagli')); await expect(hands.button('Fiore')).toBeVisible(); expect(await now(hands)).toBe(id(cutouts))
  await hands.tap(hands.button('Fatto')); await hands.hold(hands.button('Pastello')); await expect(hands.button('Fiore')).toBeVisible(); expect(await now(hands)).toBe(id(pastel))
  // from a look that was made for us, the first change gives one of our own
  await choose(hands, 'Fiore'); await expect(hands.button('Il mio')).toHaveAttribute('aria-pressed', 'true')
  // two taps far apart in time are two taps
  await hands.tap(hands.button('Pastello')); await hands.page.waitForTimeout(450); await hands.tap(hands.button('Pastello')); await expect(hands.button('Fiore')).toHaveCount(0)
})

test('recipe: the right button opens a look to be changed', async ({ hands, page }) => {
  test.skip(page.viewportSize().width < 1000, 'with a mouse'); await menu(hands)
  await hands.button('Ritagli').click({ button: 'right' }); await expect(hands.button('Fiore')).toBeVisible(); expect(await now(hands)).toBe(id(cutouts))
})

test('recipe: each choice is one undo, the dice too', async ({ hands }) => {
  await menu(hands, true); const seen = [await now(hands)], then = async (name) => { await choose(hands, name); seen.push(await now(hands)) }
  for (const name of ['Fiore', 'Maiolica', 'A caso', 'A caso', 'A caso', 'A caso', 'Ritagli']) await then(name)
  for (let i = 1; i < seen.length; i++) expect(seen[i]).not.toBe(seen[i - 1])
  for (const was of seen.slice(0, -1).reverse()) { await undo(hands); expect(await now(hands)).toBe(was) }
  await expect(hands.button('Annulla')).toBeHidden(); await expect(hands.button('Il mio')).toHaveCount(0)
  // the dice stays under the finger while one plays with it
  await hands.button('A caso').scrollIntoViewIfNeeded(); const dice = async () => { const { x, y } = await hands.button('A caso').boundingBox(); return [Math.round(x), Math.round(y)] }, at = await dice()
  for (let i = 0; i < 3; i++) { await hands.tap(hands.button('A caso')); expect(await dice()).toEqual(at) }
})

test('recipe: drawn with a finger, it is the shape of my spaces', { tag: '@layout' }, async ({ hands, page }) => {
  await menu(hands, true); await choose(hands, 'Disegnala'); await expect(page.getByRole('status')).toContainText('Disegna una forma'); await expect(page.locator('#look')).toBeHidden()
  const before = (await hands.state()).spaces.map((s) => [s.path, Math.round(s.x), Math.round(s.y)]), [from, stops] = line(hands, 110); await hands.drag(from, stops, { grab: 0 })
  expect((await hands.state()).spaces.map((s) => [s.path, Math.round(s.x), Math.round(s.y)]), 'drawing moves nothing').toEqual(before)
  await expect(hands.button('La mia forma')).toHaveAttribute('aria-pressed', 'true'); await expect(page.getByRole('status')).not.toHaveClass(/on/); const look = await now(hands); expect(look).toMatch(/^mine /)
  // it is there after trying another
  await choose(hands, 'Fiore'); expect(await now(hands)).toMatch(/^flower /); await choose(hands, 'La mia forma'); expect(await now(hands)).toBe(look)
})

test('recipe: what I made is there tomorrow', async ({ fresh, page }) => {
  await fresh.hold(await fresh.emptySpot()); await fresh.tap(page.locator('#exit')); await menu(fresh, true); await drawShape(fresh, 110); const look = await now(fresh); expect(look).toMatch(/^mine /)
  await page.evaluate(() => window.spaces.flush()); await page.reload(); await fresh.settle(); expect(await now(fresh)).toBe(look)
  await menu(fresh, true); await expect(fresh.button('La mia forma')).toHaveAttribute('aria-pressed', 'true')
})

test('recipe: a line too small changes nothing, and says so', async ({ hands, page }) => {
  await menu(hands, true); const look = await now(hands); await drawShape(hands, 12)
  await expect(page.getByRole('status')).toContainText('troppo piccola'); expect(await now(hands)).toBe(look); await expect(hands.button('Disegnala')).toBeVisible(); await expect(hands.button('Annulla')).toBeHidden()
  // changing one's mind: the pencil, or Esc
  await choose(hands, 'Disegnala'); await hands.tap(page.locator('#crayon')); await hands.tap(await hands.space('Vacanza')); expect((await hands.state()).here).toBe('Vacanza'); expect(await now(hands)).toBe(look)
})

test('recipe: the colours of a photo, and the photo goes nowhere', async ({ hands, page }) => {
  await page.waitForLoadState('networkidle'); const buffer = Buffer.from(await picture(page)); await menu(hands, true)
  const asked = []; page.on('request', (r) => { if (!/^(blob|data):/.test(r.url())) asked.push(r.url()) })
  await choosePhoto(hands, { name: 'sea.png', mimeType: 'image/png', buffer }); await expect(hands.button('Dalla foto')).toHaveAttribute('aria-pressed', 'true')
  const look = await now(hands), colors = look.match(/#[0-9a-f]{6}/g); expect(colors.length).toBe(12); expect(new Set(colors).size).toBeGreaterThan(8)
  await choose(hands, 'Sabbia'); await choose(hands, 'Dalla foto'); expect(await now(hands)).toBe(look)
  await page.evaluate(() => window.spaces.flush()); expect(asked).toEqual([])
  // nothing kept on the device is bigger than a list of colours
  expect(await page.evaluate(async () => { const big = []; for (const { name } of await indexedDB.databases()) { const db = await new Promise((ok) => { const r = indexedDB.open(name); r.onsuccess = () => ok(r.result) }); for (const s of db.objectStoreNames) for (const v of await new Promise((ok) => { const r = db.transaction(s).objectStore(s).getAll(); r.onsuccess = () => ok(r.result) })) if (JSON.stringify(v).includes('sea.png') || (v?.blob ?? v) instanceof Blob) big.push(s); db.close() } return big })).toEqual([])
  for (let i = 0; i < 3; i++) await undo(hands); expect(await now(hands)).toBe(id(pastel))
  // something that is not a picture: it says so and changes nothing
  await choosePhoto(hands, { name: 'broken.png', mimeType: 'image/png', buffer: Buffer.from('not a picture') }); await expect(page.getByRole('status')).toContainText('Non riesco ad aprire'); expect(await now(hands)).toBe(id(pastel))
})

test('recipe: mine stays at hand after trying another', async ({ hands }) => {
  await menu(hands, true); await drawShape(hands, 110); await choose(hands, 'Maiolica'); const mine = await now(hands)
  await hands.tap(hands.button('Ritagli')); expect(await now(hands)).toBe(id(cutouts)); await expect(hands.button('Il mio')).toHaveAttribute('aria-pressed', 'false')
  await choose(hands, 'Il mio'); expect(await now(hands)).toBe(mine); await expect(hands.button('Il mio')).toHaveAttribute('aria-pressed', 'true')
  // and what was drawn is not lost by throwing the dice from another look
  await hands.tap(hands.button('Ritagli')); await choose(hands, 'A caso'); await choose(hands, 'Cambialo'); await choose(hands, 'La mia forma'); expect(await now(hands)).toMatch(/^mine /)
})

test('recipe: the sheet can still be chosen', { tag: '@layout' }, async ({ hands, page }) => {
  await menu(hands); await expect(hands.button('Foglio 4')).toBeVisible(); await hands.tap(hands.button('Foglio 4')); hands.within(1)
  await expect.poll(() => page.evaluate(() => [...document.getElementById('map').getContext('2d').getImageData(8, 200, 1, 1).data].slice(0, 3))).toEqual([0xee, 0xfa, 0xf2]); await undo(hands); await expect(hands.button('Foglio 1')).toHaveAttribute('aria-pressed', 'true')
})

test('recipe: the map is in sight above the open menu', { tag: '@layout' }, async ({ hands, page }) => {
  await menu(hands, true); await choose(hands, 'Fiore')
  const sizes = [page.viewportSize(), ...(page.viewportSize().width === 390 ? [{ width: 320, height: 568 }, { width: 360, height: 640 }, { width: 844, height: 390 }] : [])]
  for (const size of sizes) {
    await page.setViewportSize(size); await hands.settle(); await page.keyboard.press('Escape'); await menu(hands, true)
    const at = `${size.width}x${size.height}`, b = await page.locator('#look').boundingBox(), u = await hands.button('Annulla').boundingBox()
    expect(b.x, at).toBeGreaterThanOrEqual(0); expect(b.x + b.width, at).toBeLessThanOrEqual(size.width); expect(b.y + b.height, at).toBeLessThanOrEqual(size.height); expect(b.y, `${at}: more than a third is map`).toBeGreaterThan(size.height * 0.35)
    // what undoes the last choice is in sight, and not on the menu
    expect(u.y, at).toBeGreaterThan(70); expect(u.x + u.width <= b.x || u.y + u.height <= b.y, `${at}: ${JSON.stringify([u, b])}`).toBe(true)
    // and the last row can be reached
    await hands.button('A mano').scrollIntoViewIfNeeded(); await expect(hands.button('A mano')).toBeInViewport()
  }
})

test('recipe: from the map, not while colouring a space', async ({ hands, page }) => {
  await hands.enter('Vacanza'); await menu(hands); await expect(hands.button('Colore 3')).toBeVisible(); await expect(page.locator('#look .look')).toHaveCount(6); await page.keyboard.press('Escape'); await hands.tap(page.locator('#exit')) // from inside it, both
  await hands.hold(await hands.space('Vacanza')); await hands.tap(hands.button('Colora')); await expect(hands.button('Colore 3')).toBeVisible(); await expect(page.locator('#look .look')).toHaveCount(0)
})
