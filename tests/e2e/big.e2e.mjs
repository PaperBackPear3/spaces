// Files too big for a device: they go to the far storage by themselves. The storage is the fake one (tests/unit/fake-drive.ts).
import { readFileSync } from 'node:fs'
import { expect, named, openLink, ownSpace, sync, test } from './people.mjs'
import { webm } from './samples.mjs'
import { add, close, near, colorAt, put, room, shown, twice } from './viewing.mjs'

const MB = 1024 * 1024
/** A true video, with nothing useful after its end: the browser reads it all the same. */
const video = async (page, size = 20 * MB) => Buffer.concat([await webm(page), Buffer.alloc(size)])
const big = (drive) => [...drive.files.values()].filter((f) => f.appProperties.kind === 'big'), alive = (drive) => big(drive).filter((f) => !f.trashed)
const here = (who) => who.page.evaluate(async () => { const db = await new Promise((ok) => { const r = indexedDB.open('spaces'); r.onsuccess = () => ok(r.result) }), k = await new Promise((ok) => { const r = db.transaction('files').objectStore('files').getAllKeys(); r.onsuccess = () => ok(r.result) }); db.close(); return k.map(String) })
const toast = (who) => who.page.locator('#toast'), quiet = (who) => expect(toast(who)).not.toHaveClass(/\bon\b/)
const folderOf = (drive, name) => [...drive.files.values()].find((f) => f.name === name && f.appProperties.kind === 'folder')
/** The page of the storage, opened in a tab of its own. */
const opened = async (who, tap) => { const [tab] = await Promise.all([who.page.context().waitForEvent('page'), tap()]); await tab.waitForURL('https://drive.google.com/**'); const u = tab.url(); await tab.close(); return u }

test('big files: sent alone', async ({ person, drive }) => {
  const anna = await ownSpace(person); await add(anna, anna.page, 'nota.txt', 'Pane'); await sync(anna)
  const pack = [...drive.files.values()].find((f) => f.appProperties.kind === 'pack' && f.appProperties.doc !== 'map'), file = await video(anna.page), from = drive.log.length
  await put(anna.page, 'mare.webm', file); await expect(toast(anna)).toContainText('Invio di mare.webm'); await expect.poll(async () => (await anna.thing('mare.webm'))?.in, { timeout: 15_000 }).toBe('Orto')
  await quiet(anna); const [f] = big(drive); expect(Buffer.compare(Buffer.from(f.content), file), 'the same file').toBe(0)
  expect(drive.log.slice(from).filter((l) => l.startsWith('PUT')).length, 'in pieces').toBe(3); const size = pack.content.length
  await sync(anna); expect(pack.content.length - size, 'only the cover').toBeLessThan(200_000)
})

test('big files: only the cover stays here', async ({ person, drive }) => {
  const anna = await ownSpace(person), old = await here(anna); await put(anna.page, 'mare.webm', await video(anna.page)); await expect.poll(async () => (await anna.thing('mare.webm'))?.o.cover, { timeout: 15_000 }).toBeTruthy()
  const t = await anna.thing('mare.webm'); expect(t.o.ref).toBeUndefined(); expect((await here(anna)).filter((k) => !old.includes(k)).map((k) => k.split('/')[1])).toEqual([t.o.cover])
  await expect.poll(async () => near(await colorAt(anna.page, t.x + t.w * 0.3, t.y - t.h * 0.12), [255, 128, 0])).toBe(true)
  await sync(anna); const bea = await person('bea', await openLink(anna)); await expect.poll(async () => (await bea.thing('mare.webm'))?.in, { timeout: 8000 }).toBe('Orto'); await bea.settle()
  await expect.poll(async () => (await here(bea)).some((k) => k.endsWith(t.o.cover))).toBe(true); expect(big(drive)[0].parents).toEqual([folderOf(drive, 'Orto').id])
  // who looks through the link opens it in the same place
  expect(await opened(bea, async () => twice(bea, await bea.thing('mare.webm')))).toContain(big(drive)[0].id)
})

test('big files: open goes to drive', { tag: '@layout' }, async ({ person, drive }) => {
  const anna = await ownSpace(person); await put(anna.page, 'vacanze al mare con tutti gli amici 2026.zip', Buffer.alloc(11 * MB)); const name = 'vacanze al mare con tutti gli amici 2026.zip'
  await expect(toast(anna)).toContainText('…'); const b = await toast(anna).boundingBox(); expect(b.x).toBeGreaterThanOrEqual(0); expect(b.x + b.width).toBeLessThanOrEqual(anna.page.viewportSize().width)
  await expect.poll(async () => (await anna.thing(name))?.in, { timeout: 15_000 }).toBe('Orto'); await anna.settle()
  const at = `https://drive.google.com/file/d/${big(drive)[0].id}/view`; expect(await opened(anna, async () => twice(anna, await anna.thing(name)))).toBe(at)
  await anna.tap(await anna.thing(name)); await expect(anna.page.getByRole('link', { name: 'Apri' })).toHaveAttribute('href', at); await expect(anna.button('Scarica')).toHaveCount(0)
  await expect(anna.page.locator('#viewer')).toHaveCount(0)
})

test('big files: without drive nothing is kept', { tag: '@layout' }, async ({ person, drive }) => {
  const anna = await person('anna'); await named(anna, 'Orto'); await anna.tap(await anna.space('Orto')); const old = await here(anna), before = (await anna.state()).items.length
  await put(anna.page, 'mare.webm', await video(anna.page)); await expect(toast(anna)).toContainText('I file sopra i 10 MB stanno su Google Drive'); await anna.page.waitForTimeout(500)
  expect(await here(anna)).toEqual(old); expect((await anna.state()).items.length).toBe(before); expect(big(drive)).toEqual([])
  const b = toast(anna).getByRole('button', { name: 'Collega Google Drive' }), [ink, paper] = await b.evaluate((e) => { const s = getComputedStyle(e); return [s.color, s.backgroundColor].map((c) => { const [r, g, b] = c.match(/[\d.]+/g).map((v) => { const x = v / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4 }); return 0.2126 * r + 0.7152 * g + 0.0722 * b }) })
  expect((Math.max(ink, paper) + 0.05) / (Math.min(ink, paper) + 0.05), 'it can be read').toBeGreaterThan(4.5); expect((await b.boundingBox()).height).toBeGreaterThanOrEqual(44)
  // one tap connects, and the file goes on its way without choosing it again
  anna.count = 0; await anna.tap(b); anna.within(1); await expect.poll(async () => (await anna.thing('mare.webm'))?.in, { timeout: 15_000 }).toBe('Orto'); expect(alive(drive).length).toBe(1)
})

test('big files: an interrupted one leaves nothing broken', async ({ person, drive }) => {
  test.setTimeout(60_000); const anna = await ownSpace(person), old = await here(anna), file = await video(anna.page), PUT = /^PUT/
  const nothing = async () => { expect(await anna.thing('mare.webm')).toBeUndefined(); expect(alive(drive)).toEqual([]); expect((await here(anna)).filter((k) => !old.includes(k))).toEqual([]) }
  // stopped by who sends it
  let go; drive.next(PUT, () => new Promise((ok) => { go = ok })); await put(anna.page, 'mare.webm', file); await expect.poll(() => !!go).toBe(true)
  await anna.tap(toast(anna).getByRole('button', { name: 'Ferma' })); go(); await quiet(anna); await anna.page.waitForTimeout(500); await nothing()
  // refused halfway
  drive.next(PUT, () => {}); drive.refuse(PUT, 403, 'storageQuotaExceeded'); await put(anna.page, 'mare.webm', file); await expect(toast(anna)).toContainText('Lo spazio su Google Drive è finito', { timeout: 10_000 }); await nothing()
  // the page is closed in the middle
  drive.next(PUT, () => {}); drive.next(PUT, () => new Promise(() => {})); await put(anna.page, 'mare.webm', file); await expect(toast(anna)).toContainText('Invio di mare.webm: 3', { timeout: 10_000 }); await anna.page.reload(); await anna.settle(); await nothing()
})

test('big files: a refusal is told', async ({ person, drive }) => {
  test.setTimeout(60_000); const anna = await ownSpace(person); await anna.tap(anna.button('Condividi')); await anna.page.keyboard.type('bea@example.com'); await anna.page.keyboard.press('Enter'); await expect(toast(anna)).toContainText('Invito mandato')
  const bea = await person('bea', new URL(/https?:\S+/.exec(drive.mails[0].text)[0]).hash); await bea.tap(bea.button('Entra')); await expect.poll(async () => (await bea.state()).here).toBe('Orto'); await bea.settle()
  // Bea may write in the two files of the space, but no longer add to its folder
  const folder = folderOf(drive, 'Orto'); for (const f of drive.files.values()) if (f.parents.includes(folder.id)) f.shared.set('bea', 'writer'); folder.shared.set('bea', 'reader')
  await put(bea.page, 'mare.webm', await video(bea.page)); await expect(toast(bea)).toContainText('Google Drive non ti lascia aggiungere', { timeout: 10_000 }); expect(await bea.thing('mare.webm')).toBeUndefined(); expect(big(drive)).toEqual([])
  // allowed again: it goes in the folder, and Anna can open it
  folder.shared.set('bea', 'writer'); await put(bea.page, 'mare.webm', await video(bea.page)); await expect.poll(async () => (await bea.thing('mare.webm'))?.in, { timeout: 15_000 }).toBe('Orto'); await sync(bea); await sync(anna)
  expect(alive(drive)[0].owner).toBe('bea'); expect(alive(drive)[0].parents).toEqual([folder.id]); await expect.poll(async () => { await sync(anna); return (await anna.thing('mare.webm'))?.in }, { timeout: 10_000 }).toBe('Orto')
  // it is Bea's: Anna does not take it where Bea's friends could not open it
  const t = await anna.thing('mare.webm'); await anna.drag(t, [await anna.page.locator('#toDump').boundingBox().then((b) => ({ x: b.x + b.width / 2, y: b.y + b.height / 2 }))])
  await expect(toast(anna)).toContainText('di un’altra persona'); expect((await anna.thing('mare.webm')).in).toBe('Orto')
  // in a group too: hers go, Bea's stays, and she is told
  await anna.settle(); await add(anna, anna.page, 'nota.txt', 'Pane'); const m = await anna.thing('mare.webm'); await anna.drag(await anna.thing('nota.txt'), [{ x: m.x, y: m.y - 210 }]); await out(anna); await named(anna, 'Casa'); await anna.tap(await anna.space('Orto')); await anna.settle()
  await together(anna, 'Casa', () => anna.thing('nota.txt'), () => anna.thing('mare.webm')); await expect.poll(async () => (await anna.thing('nota.txt')).in).toBe('Casa')
  await expect(toast(anna)).toContainText('di un’altra persona'); expect((await anna.thing('mare.webm')).in).toBe('Orto'); await sync(anna); expect(alive(drive)[0].parents).toEqual([folder.id])
})

test('big files: they move with their space', async ({ person, drive }) => {
  test.setTimeout(60_000); const anna = await ownSpace(person); await put(anna.page, 'mare.webm', await video(anna.page, 11 * MB)); await expect.poll(async () => (await anna.thing('mare.webm'))?.in, { timeout: 15_000 }).toBe('Orto'); await sync(anna)
  const [f] = big(drive), doc = f.appProperties.doc; await openLink(anna); expect(f.parents, 'shared later: it goes in the folder').toEqual([folderOf(drive, 'Orto').id])
  await anna.page.keyboard.press('Escape'); await anna.tap(anna.page.getByRole('button', { name: /^Esci da/ })); await named(anna, 'Casa'); await anna.settle(); await sync(anna)
  await anna.drag(await anna.space('Orto'), [{ x: 60, y: 30, wait: 300 }, async () => { const c = await anna.space('Casa'); return { x: c.x, y: c.y, wait: 1200 } }])
  await expect.poll(async () => (await anna.state()).spaces.find((s) => s.name === 'Orto')?.path).toBe('Casa / Orto'); await sync(anna); expect(f.appProperties.doc).not.toBe(doc)
  // the space it came from is thrown away the next time the app is opened, with everything that is still its own
  await anna.page.reload(); await anna.settle(); const old = () => [...drive.files.values()].filter((x) => x.appProperties.doc === doc && x.appProperties.kind === 'doc' && !x.trashed).length
  await expect.poll(async () => { await sync(anna); return old() }, { timeout: 10_000 }).toBe(0); expect(f.trashed).toBe(false)
  await anna.enter('Casa / Orto'); await anna.settle(); expect(await opened(anna, async () => twice(anna, await anna.thing('mare.webm')))).toContain(f.id)
})

const out = (who) => who.tap(who.page.getByRole('button', { name: /^Esci da/ }))
/** A new space inside the one where one is, and one goes in. */
const inside = async (who, name) => { await who.hold(await who.emptySpot({ inside: true })); await who.tap(who.page.getByLabel('Nome dello spazio')); await who.page.keyboard.type(name); await who.page.keyboard.press('Enter') }
/** Chosen one by one, and put down in that space of the map. */
async function together(who, to, first, ...others) {
  await who.hold(await first()); await who.tap(who.button('Scegline altre')); for (const o of others) await who.tap(await o())
  expect((await who.state()).picked.length).toBe(1 + others.length); await who.tap(who.button('Sposta')); await out(who); await who.tap(await who.space(to))
}
const SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><rect width="400" height="300" fill="#0080ff"/></svg>'

test('big files: a group of files and a space, seen by who is in the other one', async ({ person, drive }) => {
  test.setTimeout(90_000); const anna = await ownSpace(person), up = async (name) => { const t = await anna.thing(name); await anna.drag(t, [{ x: t.x, y: t.y - 130 }]) }
  await add(anna, anna.page, 'mare.svg', SVG); await up('mare.svg'); await put(anna.page, 'mare.webm', await video(anna.page, 11 * MB)); await expect.poll(async () => (await anna.thing('mare.webm'))?.in, { timeout: 15_000 }).toBe('Orto'); await anna.settle()
  await inside(anna, 'Semi'); await add(anna, anna.page, 'nota.txt', 'Pane'); expect((await anna.thing('nota.txt')).in).toBe('Orto / Semi'); await out(anna); await out(anna)
  await named(anna, 'Casa'); await sync(anna); await anna.tap(await anna.space('Casa')); const bea = await person('bea', await openLink(anna)); await anna.page.keyboard.press('Escape'); await out(anna); await anna.tap(await anna.space('Orto')); await anna.settle()
  const where = async (who) => [(await who.thing('mare.svg'))?.in, (await who.thing('mare.webm'))?.in, (await who.thing('nota.txt'))?.in], [f] = big(drive), casa = folderOf(drive, 'Casa').id
  await together(anna, 'Casa', () => anna.thing('mare.svg'), () => anna.thing('mare.webm'), () => anna.space('Orto / Semi'))
  await expect.poll(() => where(anna)).toEqual(['Casa', 'Casa', 'Casa / Semi']); await sync(anna); expect(f.parents, 'where those of the other space can open it').toEqual([casa])
  // Bea has them all, and each of them opens
  await expect.poll(async () => { await sync(bea); return where(bea) }, { timeout: 10_000 }).toEqual(['Casa', 'Casa', 'Casa / Semi'])
  await bea.settle(); expect(await opened(bea, async () => twice(bea, await bea.thing('mare.webm')))).toContain(f.id)
  await twice(bea, await bea.thing('mare.svg')); await shown(bea.page); await expect.poll(async () => { const png = await bea.page.locator('#viewer').screenshot(); return bea.page.evaluate(async (b) => { const m = await createImageBitmap(await (await fetch('data:image/png;base64,' + b)).blob()), c = new OffscreenCanvas(m.width, m.height).getContext('2d'); c.drawImage(m, 0, 0); return [...c.getImageData(m.width >> 1, m.height >> 1, 1, 1).data].slice(0, 3) }, png.toString('base64')) }).toEqual([0, 128, 255]); await bea.tap(close(bea.page))
  await bea.enter('Casa / Semi'); await twice(bea, await bea.thing('nota.txt')); await expect(room(bea.page).locator('body')).toContainText('Pane', { timeout: 10_000 }); await bea.tap(close(bea.page))
  // one tap brings everything back, for Bea too
  anna.count = 0; await anna.tap(anna.button('Annulla')); anna.within(1); await expect.poll(() => where(anna)).toEqual(['Orto', 'Orto', 'Orto / Semi']); await sync(anna); expect(f.trashed).toBe(false); expect(f.parents).not.toContain(casa)
  await expect.poll(async () => { await sync(bea); return where(bea) }, { timeout: 10_000 }).toEqual([undefined, undefined, undefined])
})

test('big files: among the tiles it finds a free place', async ({ person, drive }) => {
  const anna = await ownSpace(person), { page } = anna; await inside(anna, 'Semi'); await out(anna); await out(anna); await anna.tap(page.locator('#crayon')); await anna.tap(anna.button('Mattonelle')); await anna.tap(page.locator('#crayon')); await anna.tap(await anna.space('Orto')); await anna.settle(); expect((await anna.space('Orto / Semi')).w, 'a tile').toBeGreaterThan(0)
  const items = async () => (await anna.state()).items.filter((i) => i.in === 'Orto'), n = (await items()).length; await add(anna, page, 'nota.txt', 'Pane')
  await put(page, 'mare.webm', await video(page, 11 * MB)); await expect.poll(async () => (await anna.thing('mare.webm'))?.in, { timeout: 15_000 }).toBe('Orto'); await anna.settle()
  const l = await items(), k = await anna.space('Orto / Semi'), b = await anna.thing('mare.webm'), a = await anna.thing('nota.txt'), s = await anna.space('Orto'); expect(l.length).toBe(n + 2); expect(b.o.cover).toBeTruthy()
  expect(Math.abs(a.x - b.x) >= (a.w + b.w) / 2 - 1 || Math.abs(a.y - b.y) >= (a.h + b.h) / 2 - 1, 'one does not cover the other').toBe(true)
  expect(Math.abs(k.x - b.x) >= (k.w + b.w) / 2 - 1 || Math.abs(k.y - b.y) >= (k.h + b.h) / 2 - 1, 'nor the tile').toBe(true)
  expect(b.x - b.w / 2).toBeGreaterThanOrEqual(s.x - s.w / 2 - 1); expect(b.x + b.w / 2).toBeLessThanOrEqual(s.x + s.w / 2 + 1)
  expect(await opened(anna, () => twice(anna, b))).toContain(big(drive)[0].id)
})

test('big files: the backup names them', async ({ person, drive: _ }) => {
  const anna = await ownSpace(person); await put(anna.page, 'mare.webm', await video(anna.page, 11 * MB)); await expect.poll(async () => (await anna.thing('mare.webm'))?.in, { timeout: 15_000 }).toBe('Orto'); await anna.tap(anna.page.getByRole('button', { name: /^Esci da/ }))
  await anna.tap(anna.button('Profilo e impostazioni')); const [d] = await Promise.all([anna.page.waitForEvent('download'), anna.tap(anna.button('Scarica una copia'))]), text = readFileSync(await d.path(), 'utf8')
  expect(text).toContain('mare.webm'); expect(text.length, 'only its name and its cover').toBeLessThan(500_000)
})
