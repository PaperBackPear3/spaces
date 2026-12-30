// The list of one's own spaces in the profile, when they are many. The storage is the fake one.
import { mkdir } from 'node:fs/promises'
import { doc, nine } from './saved.mjs'
import { connect, expect, sync, test } from './people.mjs'

const NAMES = ['Uno', 'Due', 'Tre', 'Quattro', 'Cinque', 'Sei', 'Sette', 'Otto', 'Nove']
/** Each a little larger than the one before, for something the app does not show. */
const many = (n = 9) => { const [map, ...l] = nine(), names = NAMES.slice(0, n); map.objects = Object.fromEntries(Object.entries(map.objects).filter(([k]) => k === 'me' || names.includes(k))); return [map, ...l.slice(0, n).map((d, i) => doc(d.id, { [d.id]: { type: 'space', name: d.id, color: '#b3def5' }, n: { type: 'note', parent: d.id, x: 0, y: 0, w: 0.3, z: 1, bg: 1, text: `nota ${d.id}`, room: 'a'.repeat(1000 + i * 9000) } }))] }
const lines = (page) => page.locator('#yourSpaces li:visible b').allTextContents(), all = (page) => page.locator('#allSpaces'), first = (page) => page.locator('#yourSpaces > ul').first()
const open = (hands) => hands.tap(hands.button('Profilo e impostazioni'))
/** One tap in the middle of the screen, where there is no menu. */
const show = (what) => what.evaluate((e) => e.scrollIntoView({ block: 'center' }))
async function put(who, l) {
  await who.page.evaluate(async (l) => { const db = await new Promise((ok) => { const r = indexedDB.open('spaces'); r.onsuccess = () => ok(r.result) }), t = db.transaction('docs', 'readwrite'); for (const d of l) t.objectStore('docs').put({ doc: d, v: 1 }, d.id); await new Promise((ok) => { t.oncomplete = ok }); db.close() }, l)
  await who.page.reload(); await who.settle()
}
/** Where it is on the screen, whatever the press does to its size for a moment. */
const top = (page) => all(page).evaluate((e) => e.offsetTop - e.offsetParent.scrollTop)
const LARGEST = ['La tua mappa e il dump', 'Nove', 'Otto', 'Sette', 'Sei', 'Cinque']

test('your spaces: a few stay as they are', async ({ person }) => {
  const hands = await person('anna'), { page } = hands; await put(hands, many(6)); await open(hands); await expect(page.locator('#yourSpaces li')).toHaveCount(7)
  await expect(page.locator('#spacesRoom')).toHaveText(/\d\s?kB$/); await expect(all(page)).toBeHidden(); expect(await lines(page)).toEqual(['La tua mappa e il dump', ...NAMES.slice(0, 6)])
})

test('your spaces: many are folded, and one line opens and closes them', { tag: '@layout' }, async ({ person }, info) => {
  const hands = await person('anna'), { page } = hands; await put(hands, many()); await open(hands); await expect(all(page)).toHaveText('Mostra tutti (9)'); await expect.poll(() => lines(page)).toEqual(LARGEST)
  await show(all(page)); const before = await all(page).boundingBox(), y = await top(page), width = page.viewportSize().width; expect(before.height).toBeGreaterThanOrEqual(44); expect(before.x + before.width).toBeLessThanOrEqual(width)
  await mkdir(info.outputDir, { recursive: true }); await page.screenshot({ path: info.outputPath('folded.png') })
  hands.count = 0; await hands.tap(all(page)); hands.within(1); expect(await lines(page)).toEqual([...LARGEST, 'Quattro', 'Tre', 'Due', 'Uno']); await expect(all(page)).toHaveText('Mostra solo i primi')
  expect(await top(page), 'it stays under the finger').toBe(y); await page.screenshot({ path: info.outputPath('open.png') })
  await hands.tap(all(page)); expect(await lines(page)).toEqual(LARGEST); expect(await top(page)).toBe(y)
  // who comes back finds the page short again
  await hands.tap(all(page)); await hands.tap(hands.button('Chiudi le impostazioni')); await open(hands); expect(await lines(page)).toEqual(LARGEST)
})

/** Over there it refuses what is about these documents. */
async function stuck(who, drive, ...ids) {
  const files = () => [...drive.files.values()].filter((f) => ids.includes(f.appProperties.doc)).map((f) => f.id), on = { now: true }
  await who.page.route('https://www.googleapis.com/upload/**', (r) => (on.now && files().some((f) => r.request().url().includes(f)) ? r.fulfill({ status: 403, headers: { 'access-control-allow-origin': '*' }, json: { error: { code: 403, message: 'full', errors: [{ reason: 'storageQuotaExceeded' }] } } }) : r.fallback()))
  return on
}
async function write(who, name) {
  await who.tap(await who.space(name)); await who.tap(who.button('Aggiungi')); await who.tap(who.button('Scrivi')); await who.page.keyboard.type('ancora'); await who.page.getByLabel('Testo della nota').blur(); await who.tap(who.page.getByRole('button', { name: /^Esci da/ })); await who.page.evaluate(() => window.spaces.flush())
}

test('your spaces: first the ones with a problem, then the largest', async ({ person, drive }) => {
  const anna = await person('anna'); await put(anna, many()); await connect(anna); await sync(anna); await expect.poll(() => lines(anna.page)).toEqual(LARGEST)
  const kB = (t) => Number(/([\d.,]+)\s?kB/.exec(t)[1].replace(',', '.')), sizes = await anna.page.locator('#yourSpaces li > span').allTextContents()
  expect(sizes.length).toBe(10); await expect.poll(async () => Math.abs(kB(await anna.page.locator('#spacesRoom').textContent()) - (await anna.page.locator('#yourSpaces li > span').allTextContents()).reduce((sum, t) => sum + kB(t), 0))).toBeLessThan(10)
  await anna.tap(anna.button('Chiudi le impostazioni')); const on = await stuck(anna, drive, 'Due'); await write(anna, 'Due')
  await open(anna); await expect(first(anna.page).locator('li').nth(1)).toContainText('Da sincronizzare'); expect(await lines(anna.page)).toEqual(['La tua mappa e il dump', 'Due', 'Nove', 'Otto', 'Sette', 'Sei'])
  // it is over: the words change, the line does not go away while one reads it
  on.now = false; await sync(anna); await expect(first(anna.page).locator('li').nth(1)).toContainText('Sincronizzato'); expect((await lines(anna.page))[1]).toBe('Due')
  await anna.tap(anna.button('Chiudi le impostazioni')); await open(anna); expect(await lines(anna.page)).toEqual(LARGEST)
})

test('your spaces: a problem among the folded ones shows from outside', async ({ person, drive }, info) => {
  const anna = await person('anna'); await put(anna, many()); await connect(anna); await sync(anna); await expect.poll(() => lines(anna.page)).toEqual(LARGEST); await expect(all(anna.page)).toHaveText('Mostra tutti (9)')
  // changed from another tab, while this page is open
  const on = await stuck(anna, drive, 'Uno', 'Tre'), other = await anna.page.context().newPage(); await other.goto('/'); await other.waitForFunction(() => window.spaces && !window.spaces.state().moving)
  await show(all(anna.page)); const y = await top(anna.page)
  await other.evaluate(async () => { const db = await new Promise((ok) => { const r = indexedDB.open('spaces'); r.onsuccess = () => ok(r.result) }), t = db.transaction('docs', 'readwrite'), s = t.objectStore('docs'); for (const id of ['Uno', 'Tre']) { const q = s.get(id); q.onsuccess = () => { const v = q.result; v.doc.objects.n.text = ['cambiato', `${Date.now().toString(36).padStart(9, '0')}-0001-altro`]; s.put(v, id) } } await new Promise((ok) => { t.oncomplete = ok }); db.close(); const c = new BroadcastChannel('spaces'); for (const id of ['Uno', 'Tre']) c.postMessage(id) }); await other.close(); await sync(anna) // what the clock does
  await expect(all(anna.page)).toHaveText('Mostra tutti (9)2 da sincronizzare'); await expect(all(anna.page).locator('small')).toHaveAttribute('data-state', 'waiting'); expect(await lines(anna.page), 'nothing moves').toEqual(LARGEST); expect(Math.abs(await top(anna.page) - y), 'the line above got longer, and the browser makes up for it by whole pixels').toBeLessThanOrEqual(1); expect((await all(anna.page).boundingBox()).height, 'on one line').toBeLessThan(50)
  await mkdir(info.outputDir, { recursive: true }); await anna.page.screenshot({ path: info.outputPath('problem.png') })
  await anna.tap(all(anna.page)); await expect(all(anna.page)).toHaveText('Mostra solo i primi'); await expect(anna.page.locator('#yourSpaces li').filter({ hasText: 'Uno' })).toContainText('Da sincronizzare'); await anna.tap(all(anna.page))
  on.now = false; await sync(anna); await expect(all(anna.page)).toHaveText('Mostra tutti (9)')
})

test('your spaces: folded ones with the keyboard and a screen reader', async ({ person }) => {
  const hands = await person('anna'), { page } = hands; await put(hands, many()); await open(hands); await expect.poll(() => lines(page)).toEqual(LARGEST); const b = all(page)
  await expect(b).toHaveRole('button'); await expect(b).toHaveAccessibleName('Mostra tutti (9)'); await expect(b).toHaveAttribute('aria-expanded', 'false'); await expect(page.getByRole('listitem').filter({ hasText: 'Quattro' }), 'what is folded is not read').toHaveCount(0)
  // what it opens is the next thing one meets
  expect(await b.evaluate((e) => e.nextElementSibling.id === e.getAttribute('aria-controls'))).toBe(true)
  await b.focus(); await page.keyboard.press('Enter'); await expect(b).toBeFocused(); await expect(b).toHaveAttribute('aria-expanded', 'true'); await expect(page.getByRole('listitem').filter({ hasText: 'Quattro' })).toHaveCount(1)
  await page.keyboard.press('Space'); await expect(b).toBeFocused(); await expect(b).toHaveAttribute('aria-expanded', 'false'); expect(await lines(page)).toEqual(LARGEST)
})
