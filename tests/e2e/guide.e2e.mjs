// How it works: the page of small pictures for who has just arrived. Where it is found, what it shows, how one leaves it.
import { mergeTests } from '@playwright/test'
import { test as alone, expect } from './hands.mjs'
import { test as shared, connect } from './people.mjs'

const test = mergeTests(alone, shared)

const HOW = 'Come funziona', FIND = 'Entra in uno spazio condiviso'
const onMap = (page) => page.locator('#guideOpen'), guide = (page) => page.locator('#guide'), scenes = (page) => page.locator('#guide .scene')
const opened = async (who) => { await who.tap(onMap(who.page)); await expect(guide(who.page)).toBeVisible() }
const fromSettings = async (who) => { await who.tap(who.button('Profilo e impostazioni')); await who.tap(who.page.locator('#settings').getByRole('button', { name: HOW })); await expect(guide(who.page)).toBeVisible() }
const titles = (page) => page.locator('#guide h3').allTextContents()
const empty = async (who) => { const s = await who.state(); expect([s.spaces, s.items, s.dump]).toEqual([[], [], 0]) }
const box = async (l) => { const b = await l.boundingBox(); return { left: b.x, top: b.y, right: b.x + b.width, bottom: b.y + b.height } }
/** What moves in each picture: the finger, how many times it presses, and how many other things change. */
const told = (page) => scenes(page).evaluateAll((all) => all.map((s) => {
  const rounds = s.getAnimations({ subtree: true }), finger = s.querySelector('.finger'), of = (e) => rounds.filter((a) => a.effect.target === e).flatMap((a) => a.effect.getKeyframes())
  const changes = (a) => new Set(a.effect.getKeyframes().map((k) => [k.opacity, k.transform, k.scale, k.backgroundColor].join())).size > 1
  return {
    state: [...new Set(rounds.map((a) => a.playState))].join(), places: new Set(of(finger).map((k) => k.transform).filter(Boolean)).size,
    presses: of(finger.lastElementChild).filter((k, i, l) => Number(k.scale) < 1 && Number(l[i - 1]?.scale) === 1).length,
    answers: rounds.filter((a) => !finger.contains(a.effect.target) && changes(a)).length, seen: getComputedStyle(finger).opacity, at: finger.getBoundingClientRect().x,
  }
}))

test('guide: on an empty map it is one tap away', async ({ fresh, page }) => {
  const b = await box(onMap(page)), v = page.viewportSize(); await expect(onMap(page)).toHaveText(HOW)
  expect(Math.abs((b.left + b.right) / 2 - v.width / 2), 'in the middle').toBeLessThan(2); expect(b.bottom - b.top).toBeGreaterThanOrEqual(44); expect(b.top).toBeGreaterThan(v.height * 0.25); expect(b.bottom).toBeLessThan(v.height * 0.6)
  fresh.count = 0; await opened(fresh); fresh.within(1)
  await expect(guide(page).getByRole('heading', { name: HOW })).toBeVisible(); await expect(page.getByRole('dialog', { name: HOW })).toBeVisible()
  await fresh.keyboardNeverOpened(); await empty(fresh)
})

test('guide: the button is only on an empty map', async ({ fresh, page }) => {
  await expect(onMap(page)).toBeVisible()
  await fresh.hold(await fresh.emptySpot()); expect((await fresh.state()).spaces.length).toBe(1); await expect(onMap(page)).toBeHidden()
  await fresh.tap(page.getByRole('button', { name: /^Esci da/ })); await expect(onMap(page), 'on the map with a space on it').toBeHidden()
  await fresh.tap(fresh.button('Annulla')); await expect.poll(async () => (await fresh.state()).spaces.length).toBe(0); await expect(onMap(page)).toBeVisible()
})

test('guide: always in the settings', async ({ hands, page }) => {
  await expect(onMap(page), 'the example map is not empty').toBeHidden()
  await fromSettings(hands); expect((await titles(page)).length).toBeGreaterThan(5)
  await hands.tap(hands.button('Chiudi la guida')); await expect(guide(page)).toHaveCount(0)
  await expect(page.locator('#settings'), 'one step back').toBeVisible(); await expect(page.locator('#settings').getByRole('button', { name: HOW })).toBeVisible()
})

test('guide: with a storage connected it waits for the first round', { tag: '@layout' }, async ({ person }) => {
  const bea = await person('bea'), how = onMap(bea.page), find = bea.page.locator('#findShared')
  await expect(how).toBeVisible(); await expect(find).toBeHidden(); const before = await box(how)
  await connect(bea); await bea.tap(bea.button('Chiudi le impostazioni')); await expect(find).toHaveText(FIND); await expect(how).toBeVisible()
  const a = await box(how), b = await box(find), v = bea.page.viewportSize()
  expect(a, 'it has not moved').toEqual(before); expect(a.bottom, 'one above the other').toBeLessThanOrEqual(b.top - 8)
  for (const r of [a, b]) { expect(r.left).toBeGreaterThanOrEqual(0); expect(r.right).toBeLessThanOrEqual(v.width); expect(r.top).toBeGreaterThan(70) }
  // opened again, the storage is slow to answer: until it has, an empty map may not be empty at all
  let go; const held = new Promise((ok) => { go = ok })
  await bea.page.route('https://www.googleapis.com/**', async (r) => { await held; await r.fallback() })
  await bea.page.reload(); await bea.settle(); await bea.page.waitForTimeout(400)
  await expect(how).toBeHidden(); await expect(find).toBeHidden()
  go(); await expect(find).toBeVisible({ timeout: 9000 }); await expect(how).toBeVisible(); expect(await box(how)).toEqual(before)
})

test('guide: a card for each screen, with what it does', async ({ fresh, page }) => {
  await opened(fresh)
  expect((await titles(page)).slice(0, 7)).toEqual(['Crea uno spazio', 'Entra ed esci', 'Mettici quello che vuoi', 'Sposta, o butta via', 'Il dump', 'Fallo tuo', 'Il tuo profilo'])
  const cards = await page.locator('#guide li').evaluateAll((all) => all.map((c) => ({ pictures: c.querySelectorAll('.scene').length, title: c.querySelector('h3').textContent.trim().length, says: c.querySelector('p').textContent.trim().length, order: [...c.children].map((e) => e.tagName).join() })))
  for (const c of cards) { expect(c.pictures).toBe(1); expect(c.title).toBeGreaterThan(3); expect(c.says).toBeGreaterThan(40); expect(c.says, 'one or two short sentences').toBeLessThan(200); expect(c.order).toBe('DIV,H3,P') }
  // the pictures say nothing to who cannot see them: the words under them do
  expect(await scenes(page).evaluateAll((all) => all.every((s) => s.ariaHidden === 'true' && !s.querySelector('button, a, input, [tabindex]')))).toBe(true)
})

test('guide: in each picture a finger taps and something happens', async ({ fresh, page }) => {
  await opened(fresh); const first = await told(page)
  expect(first.length).toBeGreaterThanOrEqual(7)
  for (const s of first) { expect(s.state).toBe('running'); expect(s.places, 'the finger goes somewhere').toBeGreaterThanOrEqual(2); expect(s.presses, 'and presses').toBeGreaterThanOrEqual(1); expect(s.answers, 'and the screen answers').toBeGreaterThanOrEqual(1) }
  // not only written down: on the screen, it moves
  for (let i = 0; i < first.length; i++) await expect.poll(async () => (await told(page))[i].at !== first[i].at, { timeout: 9000 }).toBe(true)
  // drawn with the crayon of the real spaces, not left blank
  expect(await page.locator('#guide .place canvas').evaluateAll((all) => all.map((c) => c.getContext('2d').getImageData(c.width / 2, c.height / 2, 1, 1).data[3]))).not.toContain(0)
})

test('guide: keeping and sharing only where a storage can be connected', async ({ fresh, page }) => {
  await opened(fresh); expect((await titles(page)).at(-1)).toBe('Ovunque, e in compagnia'); await expect(page.locator('#guide li').last().locator('p')).toContainText('colleghi Google Drive')
  // in the example map the storage is a pretend one: there is nothing to keep, and nobody to invite
  await page.goto('/?demo'); await fresh.settle(); await fromSettings(fresh)
  expect(await titles(page)).not.toContain('Ovunque, e in compagnia'); expect((await titles(page)).length).toBe(7); await expect(guide(page)).not.toContainText('Drive')
})

test('guide: in the language in use', async ({ fresh, page }) => {
  await opened(fresh); for (const name of ['Vacanza', 'Ricette', 'Dove dormire', 'da nominare', 'la spiaggia giusta', 'Butta qui.', 'Fatto']) await expect(scenes(page).filter({ hasText: name }).first()).toBeAttached()
  await fresh.tap(fresh.button('Chiudi la guida')); await fresh.tap(fresh.button('Profilo e impostazioni')); await fresh.tap(fresh.button('English')); await fresh.tap(fresh.button('Close settings'))
  await expect(onMap(page)).toHaveText('How it works'); await opened(fresh)
  await expect(page.getByRole('dialog', { name: 'How it works' })).toBeVisible(); expect((await titles(page))[0]).toBe('Make a space'); await expect(fresh.button('Close the guide')).toBeVisible()
  for (const name of ['Holiday', 'Recipes', 'Where to sleep', 'unnamed', 'the right beach', 'Drop it here.', 'Done']) await expect(scenes(page).filter({ hasText: name }).first()).toBeAttached()
  await expect(guide(page)).not.toContainText(/Vacanza|Ricette|Fatto|spazio/); await expect(guide(page).getByRole('link', { name: 'Example map' })).toBeVisible()
})

test('guide: nothing moves for who asked for less motion', async ({ fresh, page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' }); await opened(fresh)
  const first = await told(page); await page.waitForTimeout(500); const later = await told(page)
  for (const s of first) { expect(s.state).toBe('paused'); expect(s.seen, 'the finger is there, at the moment of the tap').toBe('1') }
  expect(later.map((s) => s.at)).toEqual(first.map((s) => s.at)); expect(await guide(page).evaluate((g) => g.getAnimations().length), 'the page itself does not fade in').toBe(0)
})

test('guide: one tap and it is gone', async ({ fresh, page }) => {
  const x = fresh.button('Chiudi la guida'), inSight = async () => {
    const b = await box(x), v = page.viewportSize(); expect(b.top).toBeGreaterThanOrEqual(0); expect(b.right).toBeLessThanOrEqual(v.width); expect(b.bottom).toBeLessThan(v.height / 3)
    expect(await x.evaluate((el) => { const r = el.getBoundingClientRect(); return el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)) }), 'nothing over it').toBe(true)
  }
  await opened(fresh); await inSight(); await guide(page).evaluate((g) => g.scrollTo(0, g.scrollHeight)); await inSight()
  fresh.count = 0; await fresh.tap(x); fresh.within(1); await expect(guide(page)).toHaveCount(0)
  await empty(fresh); await expect(page.locator('button:visible')).toHaveCount(5); await expect(page.locator('#toast')).toBeHidden()
  await opened(fresh); await page.keyboard.press('Escape'); await expect(guide(page)).toHaveCount(0); await empty(fresh); await expect(onMap(page)).toBeVisible()
  // a page has the X and nothing else to leave it with
  await opened(fresh); expect(await guide(page).getByRole('button').count()).toBe(1); await fresh.keyboardNeverOpened()
})

test('guide: from there to the example map', async ({ fresh, page }) => {
  await opened(fresh); const link = guide(page).getByRole('link', { name: 'Mappa di esempio' })
  await link.evaluate((a) => a.scrollIntoView({ block: 'center' })); await fresh.tap(link)
  await expect(page).toHaveURL(/\?demo$/); await fresh.settle(); expect((await fresh.state()).spaces.map((s) => s.path)).toContain('Vacanza')
  await fromSettings(fresh); await expect(guide(page).getByRole('link')).toHaveCount(0)
})

test('guide: the map behind feels nothing', async ({ fresh, page }) => {
  const paste = () => page.evaluate(() => { const d = new DataTransfer(); d.setData('text/plain', 'intruso'); document.body.dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true })) })
  await opened(fresh); const zoom = (await fresh.state()).zoom
  await page.keyboard.type('ciao'); await page.keyboard.press('+'); await page.keyboard.press('ArrowLeft'); await page.keyboard.press('Delete'); await paste(); await fresh.settle()
  await empty(fresh); expect((await fresh.state()).zoom).toBe(zoom); await expect(guide(page)).toBeVisible(); await fresh.keyboardNeverOpened()
  // the same paste, once the page is gone, is for the map
  await fresh.tap(fresh.button('Chiudi la guida')); await paste(); await expect.poll(async () => (await fresh.state()).items.map((i) => i.text)).toEqual(['intruso'])
})

test('guide: it fits every screen', { tag: '@layout' }, async ({ fresh, page }) => {
  await opened(fresh); const v = page.viewportSize()
  const sizes = await scenes(page).evaluateAll((all) => all.map((s) => { const r = s.getBoundingClientRect(), stage = s.firstElementChild.getBoundingClientRect(); return { left: r.left, right: r.right, width: r.width, ratio: r.width / r.height, unit: parseFloat(getComputedStyle(s.firstElementChild).fontSize), stage: stage.width } }))
  for (const s of sizes) {
    expect(s.left).toBeGreaterThanOrEqual(0); expect(s.right).toBeLessThanOrEqual(v.width); expect(s.width, 'big enough to read').toBeGreaterThanOrEqual(280); expect(s.width, 'and still small').toBeLessThanOrEqual(520)
    expect(s.ratio).toBeCloseTo(36 / 23, 1); expect(Math.abs(s.unit * 36 - s.width), 'everything in it grows with it').toBeLessThan(1); expect(Math.abs(s.stage - s.width)).toBeLessThan(1)
  }
  expect(await guide(page).evaluate((g) => g.scrollWidth <= g.clientWidth), 'nothing scrolls sideways').toBe(true)
  // what is written on the buttons of the pictures stays on them
  expect(await page.locator('#guide .pill, #guide .chip').evaluateAll((all) => all.filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent))).toEqual([])
  const text = await page.locator('#guide li p').evaluateAll((all) => all.map((p) => { const r = p.getBoundingClientRect(); return [r.left, r.right] }))
  for (const [left, right] of text) { expect(left).toBeGreaterThanOrEqual(0); expect(right).toBeLessThanOrEqual(v.width) }
  const b = await box(fresh.button('Chiudi la guida')); expect(b.right).toBeLessThanOrEqual(v.width); expect(b.top).toBeGreaterThanOrEqual(0)
})

test('guide: loaded only when opened', async ({ fresh, page, context }) => {
  const asked = []; page.on('request', (r) => asked.push(r.url())); const its = () => asked.filter((u) => /\/assets\/(guide|example)[^/]*$/.test(u)).map((u) => u.replace(/^.*\/assets\/([a-z]+).*\.(\w+)$/, '$1.$2')).sort()
  await page.reload(); await fresh.settle(); await expect(onMap(page)).toBeVisible(); expect(asked.length, 'the app itself was asked for').toBeGreaterThan(0); expect(its()).toEqual([])
  await opened(fresh); expect(its()).toEqual(['example.js', 'guide.css', 'guide.js'])
  // and from the second time it needs no network, as the rest
  await fresh.tap(fresh.button('Chiudi la guida'))
  await page.waitForFunction(async () => { const c = await caches.open('spaces'); const f = await (await fetch('files.json')).json(); return (await c.keys()).length > f.length })
  await context.setOffline(true); await page.reload(); await fresh.settle(); await opened(fresh); expect((await titles(page)).length).toBeGreaterThanOrEqual(7); await context.setOffline(false)
})
