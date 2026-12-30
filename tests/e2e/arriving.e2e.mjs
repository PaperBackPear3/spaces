// Something a link brings: from Claude through `mcp/`, or from anybody.
import { test, expect } from './hands.mjs'

const bar = (page) => page.locator('#arriving'), LINK = '#add=Prove+0.9.1&line=Aprire+l%27agenda&line=Scrivere+sul+calendario'
/** The page is there already: the link comes as one would open it, in a page of its own. */
const comes = async (hands, page, link, at = '/?demo') => { await page.goto('about:blank'); await page.goto(at + link); await expect(bar(page)).toBeVisible(); await hands.settle() }
const lists = async (hands) => (await hands.state()).items.filter((i) => i.o.title === 'Prove 0.9.1')

test('arriving: it waits, and nothing is written before the tap', { tag: '@layout' }, async ({ hands, page }) => {
  const before = (await hands.state()).items.length; await comes(hands, page, LINK); await expect(bar(page)).toContainText('Prove 0.9.1'); expect((await hands.state()).items.length).toBe(before)
  expect(new URL(page.url()).hash, 'it has left the address').toBe('')
  const a = await bar(page).boundingBox(), v = page.viewportSize(); expect(a.x).toBeGreaterThanOrEqual(0); expect(a.x + a.width).toBeLessThanOrEqual(v.width)
  for (const id of ['#plus', '#paste', '#toDump']) { const b = await page.locator(id).boundingBox(); expect(b.y >= a.y + a.height || b.x >= a.x + a.width || b.x + b.width <= a.x, id).toBe(true) }
})

test('arriving: one tap puts it in the space where one is, and undo takes it away', async ({ hands, page }) => {
  await comes(hands, page, LINK); await hands.enter('Vacanza'); await expect(bar(page)).toBeVisible(); await hands.tap(hands.button('Metti qui')); await expect(bar(page)).toBeHidden()
  await expect.poll(async () => (await lists(hands)).map((i) => i.in)).toEqual(['Vacanza']); expect((await lists(hands))[0].text).toContain('2 da fare: Aprire l\'agenda, Scrivere sul calendario'); await hands.keyboardNeverOpened()
  await hands.tap(hands.button('Annulla')); await expect.poll(async () => (await lists(hands)).length).toBe(0)
})

test('arriving: left alone it is gone, and it does not come back with the page', async ({ fresh: hands, page }) => {
  await comes(hands, page, LINK, '/'); await hands.tap(hands.button('Lascia stare')); await expect(bar(page)).toBeHidden(); expect((await hands.state()).items.length).toBe(0)
  await comes(hands, page, LINK, '/'); await hands.tap(hands.button('Metti qui')); await expect.poll(async () => (await lists(hands)).length).toBe(1); await page.evaluate(() => window.spaces.flush())
  await page.reload(); await hands.settle(); await expect(bar(page)).toBeHidden(); expect((await lists(hands)).length).toBe(1)
})

test('arriving: whoever writes the link cannot do anything else', async ({ fresh: hands, page }) => {
  const asked = [], here = new URL(page.url()).host; page.on('request', (r) => { if (!r.url().startsWith('data:') && !r.url().startsWith('blob:')) asked.push(new URL(r.url())) })
  await comes(hands, page, `#add=${encodeURIComponent('<img src=x onerror="window.done=1"> https://example.com/segreto')}`, '/'); await expect(bar(page).locator('img')).toHaveCount(0); await hands.tap(hands.button('Metti qui'))
  await expect.poll(async () => (await hands.state()).items.map((i) => i.type)).toEqual(['note']); expect(await page.evaluate(() => window.done)).toBeUndefined()
  expect(asked.filter((u) => u.host !== here || u.href.includes('segreto')).map(String), 'no site is told').toEqual([])
})
