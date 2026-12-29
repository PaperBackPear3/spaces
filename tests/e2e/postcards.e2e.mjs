// Pasted links. The sites are played here: what the real ones answer is in tests/unit/previews.test.ts.
import { readFileSync } from 'node:fs'
import { test, expect } from './hands.mjs'

const VIDEO = 'https://www.youtube.com/watch?v=abcdefghijk&list=PLprivate&t=42'
const CORS = { 'access-control-allow-origin': '*' }
const picture = readFileSync(new URL('../../public/icon-512.png', import.meta.url))

/** A site that answers when it is told to. `asked` is everything that went out. */
async function site(page, { nonsense = false } = {}) {
  let answer; const asked = [], ready = new Promise((ok) => { answer = ok })
  await page.route(/youtube\.com|ytimg\.com/, async (r) => {
    asked.push({ url: r.request().url(), headers: await r.request().allHeaders() })
    await ready
    if (nonsense) return r.fulfill({ headers: CORS, contentType: 'text/html', body: '<h1>Come back later</h1>' })
    if (r.request().url().includes('oembed')) return r.fulfill({ headers: CORS, json: { title: 'Il mare d&#39;inverno', thumbnail_url: 'https://i.ytimg.com/vi/abcdefghijk/hqdefault.jpg' } })
    return r.fulfill({ headers: CORS, contentType: 'image/png', body: picture })
  })
  return { asked, answer }
}
/** Pasting from the keyboard, or from another app: what was copied is known to the page only. */
const pasted = (page, plain, html = '') => page.evaluate(([plain, html]) => {
  const d = new DataTransfer(); d.setData('text/plain', plain); if (html) d.setData('text/html', html)
  document.body.dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true }))
}, [plain, html])
const links = async (hands) => (await hands.state()).items.filter((i) => i.type === 'link' && i.in === 'Vacanza')
const newest = async (hands, before) => (await links(hands)).find((i) => !before.some((b) => b.id === i.id))

test('postcard: a pasted link gets its picture and title', async ({ hands, page }) => {
  const s = await site(page); s.answer()
  await hands.enter('Vacanza'); const before = await links(hands); await pasted(page, VIDEO)
  await expect.poll(async () => (await newest(hands, before))?.text).toBe("Il mare d'inverno"); await hands.keyboardNeverOpened()
  const o = (await newest(hands, before)).o
  expect(o.ref).toBeTruthy(); expect(o.aspect).toBe(1); expect(o.url, 'it still opens what was pasted').toBe(VIDEO)
  expect(s.asked.length, 'title and picture, once').toBe(2)
  for (const a of s.asked) { expect(a.headers.cookie).toBeUndefined(); expect(a.headers.referer).toBeUndefined(); expect(a.url, 'only the video, not who shared it').not.toMatch(/PLprivate|42/) }
})

test('postcard: the card is there at once', async ({ hands, page }) => {
  const s = await site(page)
  await hands.enter('Vacanza'); const before = await links(hands); await pasted(page, VIDEO)
  await expect.poll(async () => (await newest(hands, before))?.text).toContain('youtube.com/watch'); const low = (await newest(hands, before)).h
  s.answer(); await expect.poll(async () => (await newest(hands, before)).h).toBeGreaterThan(low * 1.5)
})

test('postcard: undone while waiting, it does not come back', async ({ hands, page }) => {
  const s = await site(page)
  await hands.enter('Vacanza'); const before = await links(hands); await pasted(page, VIDEO); await expect.poll(async () => !!(await newest(hands, before))).toBe(true)
  await hands.tap(hands.button('Annulla')); s.answer(); await page.waitForTimeout(400)
  expect(await newest(hands, before)).toBeUndefined()
})

test('postcard: other links ask nobody', async ({ hands, page }) => {
  // `hands` fails at the first request to the outside
  await hands.enter('Vacanza'); const before = await links(hands); await pasted(page, 'https://www.example.com/a/page'); await page.waitForTimeout(400)
  expect((await newest(hands, before)).text).toBe('example.com/a/page')
})

test('postcard: when the site does not answer the card stays', async ({ hands, page }) => {
  // first silent, then an answer that means nothing. Refusals and time running out are in the unit tests
  const s = await site(page, { nonsense: true }), same = async () => { expect((await newest(hands, before)).text).toContain('youtube.com/watch'); expect(await page.locator('#toast span').textContent()).toBe('') }
  await hands.enter('Vacanza'); const before = await links(hands); await pasted(page, VIDEO); await expect.poll(() => s.asked.length).toBe(1); await same()
  s.answer(); await page.waitForTimeout(400); await same(); expect(s.asked.length, 'it does not insist').toBe(1)
})

test('postcard: a piece of a page keeps its link', async ({ hands, page }) => {
  await hands.enter('Vacanza'); const before = await links(hands)
  await pasted(page, 'Dieci giorni a piedi', '<a href="https://www.example.com/walk"><h2>Dieci giorni a piedi</h2></a>')
  await expect.poll(async () => (await newest(hands, before))?.text).toBe('Dieci giorni a piedi'); expect((await newest(hands, before)).o.url).toBe('https://www.example.com/walk')
  const now = await links(hands); await pasted(page, 'vedi qui per i treni', '<p>vedi <a href="https://www.example.com/t">qui</a> per i treni</p>')
  await expect.poll(async () => (await hands.thing('vedi qui per i treni'))?.type, 'words with a link among them are words').toBe('note'); expect((await links(hands)).length).toBe(now.length)
})

test('postcard: it moves without its picture', async ({ fresh: hands, page }) => {
  const s = await site(page); s.answer()
  await hands.tap(hands.button('Apri il dump')); await pasted(page, VIDEO); await expect(page.locator('#grid').getByRole('button', { name: "Il mare d'inverno" })).toBeVisible()
  await page.evaluate(() => window.spaces.flush())
  // as when the picture has not arrived yet from another device
  await page.evaluate(() => new Promise((ok, no) => { const r = indexedDB.open('spaces'); r.onsuccess = () => { const t = r.result.transaction('files', 'readwrite'); t.objectStore('files').clear(); t.oncomplete = () => { r.result.close(); ok() }; t.onerror = no } }))
  await page.reload(); await hands.settle()
  await hands.hold(await hands.emptySpot()); const [space] = (await hands.state()).spaces
  await hands.tap(page.getByRole('button', { name: /^Esci da/ })); await hands.tap(hands.button('Apri il dump')); await hands.tap(page.getByRole('button', { name: /^Vedi tutto/ }))
  await hands.drag(page.locator('#grid').getByRole('button', { name: "Il mare d'inverno" }), [async () => { const p = await hands.space(space.path); return { x: p.x, y: p.y } }])
  await expect.poll(async () => (await hands.thing("Il mare d'inverno"))?.in).toBe(space.path); expect((await hands.state()).dump).toBe(0)
})
