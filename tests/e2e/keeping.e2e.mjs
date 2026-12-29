// What is saved on the device of what reads files, and of files that belong to others.
import { test as alone, expect } from './hands.mjs'
import { openLink, ownSpace, sync, test as people } from './people.mjs'
import { pdf } from './documents.mjs'
import { add, close, covered, room, shown, twice } from './viewing.mjs'

const kept = (page) => page.evaluate(async () => (await (await caches.open('spaces-libraries')).keys()).map((r) => new URL(r.url).pathname.split('/').pop()))
const saved = (page) => page.waitForFunction(async () => { const c = await caches.open('spaces'); const f = await (await fetch('files.json')).json(); return navigator.serviceWorker.controller && (await c.keys()).length > f.length })

alone('files: readers come when needed, then work offline', async ({ fresh, page, context }) => {
  const asked = []; context.on('request', (r) => { if (r.url().includes('/libraries/')) asked.push(r.url()) })
  await fresh.hold(await fresh.emptySpot()); await page.keyboard.press('Escape'); await saved(page)
  // notes, pictures and words: none of them has anything to do with a library
  await add(fresh, page, 'lista.txt', 'Pane'); await covered(fresh, 'lista.txt'); await page.evaluate(() => window.spaces.flush()); await page.reload(); await fresh.settle()
  expect(asked, 'nobody has a pdf yet').toEqual([]); expect(await kept(page)).toEqual([])
  const list = await page.evaluate(async () => (await fetch('files.json')).json()); expect(list.filter((f) => /\.(mjs|wasm|pfb)$|librar.*\.min/.test(f))).toEqual([])
  await add(fresh, page, 'libro.pdf', pdf(2)); await covered(fresh, 'libro.pdf'); await expect.poll(async () => (await kept(page)).filter((f) => f.startsWith('pdf')).length).toBe(2)
  expect((await kept(page)).join(), 'only what a pdf needs').not.toMatch(/docx|xlsx|heif|marked/)
  expect(new Set(asked.map((u) => new URL(u).origin)), 'only from our own site').toEqual(new Set([new URL(page.url()).origin]))
  await page.evaluate(() => window.spaces.flush()); await context.setOffline(true); await page.reload(); await fresh.settle(); await expect.poll(() => fresh.thing('libro.pdf')).toBeDefined()
  await twice(fresh, await fresh.thing('libro.pdf')); await shown(page); await expect(room(page).locator('canvas').first()).toBeVisible(); await fresh.tap(close(page))
  await context.setOffline(false)
})

alone('files: a new version keeps the readers', async ({ fresh, page, context }) => {
  await fresh.hold(await fresh.emptySpot()); await page.keyboard.press('Escape'); await saved(page); await page.reload(); await fresh.settle()
  await add(fresh, page, 'libro.pdf', pdf(1)); await covered(fresh, 'libro.pdf'); await expect.poll(async () => (await kept(page)).length).toBeGreaterThan(1); const before = await kept(page)
  // as when an update has other files: what is not in the new list goes away, but not the readers
  await context.route('**/files.json', async (r) => { const a = await r.fetch(); await r.fulfill({ response: a, json: (await a.json()).slice(0, -1) }) }); const all = await page.evaluate(async () => (await (await caches.open('spaces')).keys()).length)
  await page.evaluate(() => navigator.serviceWorker.controller.postMessage('fill')); await expect.poll(() => page.evaluate(async () => (await (await caches.open('spaces')).keys()).length)).toBe(all - 1)
  expect(await kept(page)).toEqual(before)
  // a newer reader takes the place of the one before, instead of staying next to it
  const pdfjs = before.find((f) => f.startsWith('pdf.min')), old = pdfjs.replace(/-[\w-]{8}\./, '-OLDOLDOL.')
  await page.evaluate(async ([now, old]) => { const c = await caches.open('spaces-libraries'), k = (await c.keys()).find((r) => r.url.endsWith(now)), r = await c.match(k); await c.delete(k); await c.put(k.url.replace(now, old), r) }, [pdfjs, old])
  expect(await kept(page)).toContain(old); await twice(fresh, await fresh.thing('libro.pdf')); await shown(page); await expect.poll(async () => (await kept(page)).filter((f) => f.startsWith('pdf.min'))).toEqual([pdfjs])
})

/** What is on this device of the files of the spaces. */
const here = (who) => who.page.evaluate(async () => { const db = await new Promise((ok) => { const r = indexedDB.open('spaces'); r.onsuccess = () => ok(r.result) }), name = [...db.objectStoreNames].find((n) => n.startsWith('file')), k = await new Promise((ok) => { const r = db.transaction(name).objectStore(name).getAllKeys(); r.onsuccess = () => ok(r.result) }); db.close(); return k.map((x) => JSON.stringify(x)) })
const has = async (who, ref) => (await here(who)).some((k) => k.includes(ref))

people('files: others see the cover without the file', async ({ person, drive: _ }) => {
  const anna = await ownSpace(person); await add(anna, anna.page, 'libro.pdf', pdf(2)); await covered(anna, 'libro.pdf'); await sync(anna); const { ref, cover } = (await anna.thing('libro.pdf')).o
  const link = await openLink(anna), bea = await person('bea', link); await expect.poll(async () => (await bea.thing('libro.pdf'))?.o.cover, { timeout: 8000 }).toBe(cover)
  await expect.poll(() => has(bea, cover), { timeout: 8000 }).toBe(true); await bea.page.waitForTimeout(400); expect(await has(bea, ref), 'nobody asked for the file').toBe(false)
})

people('files: opened from far away, it is not kept here', async ({ person, drive: _ }) => {
  const anna = await ownSpace(person); await add(anna, anna.page, 'libro.pdf', pdf(2)); await covered(anna, 'libro.pdf'); await sync(anna); const { ref } = (await anna.thing('libro.pdf')).o; expect(await has(anna, ref), 'whoever adds it keeps it: it may have to be sent again').toBe(true)
  const link = await openLink(anna), bea = await person('bea', link); await expect.poll(async () => (await bea.thing('libro.pdf'))?.in, { timeout: 8000 }).toBe('Orto'); await bea.settle()
  await twice(bea, await bea.thing('libro.pdf')); await shown(bea.page); await expect(room(bea.page).locator('canvas').first()).toBeVisible(); await bea.tap(close(bea.page)); await bea.page.waitForTimeout(400); expect(await has(bea, ref)).toBe(false)
})
