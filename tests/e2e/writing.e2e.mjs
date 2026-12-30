// Writing on the map. A keyboard on the screen is not something a browser under test has: here one is made up, and it says what a real one says.
import { test, expect } from './hands.mjs'

const NOTE = 'la spiaggia giusta', L = { tag: '@layout' }
const field = (page) => page.getByLabel('Testo della nota'), sheet = (page) => page.locator('#writer'), box = (l) => l.boundingBox()
/** From now on, a keyboard that comes when a field takes the focus and goes away with it. `keyboard(page, n)` changes how tall it is. */
async function phone(page) {
  await page.evaluate(() => {
    const v = new EventTarget(), k = (window.__kb = { tall: Math.round(innerHeight * 0.4), up: false, top: 0 }), say = () => { v.dispatchEvent(new Event('resize')); v.dispatchEvent(new Event('scroll')) }
    Object.defineProperties(v, { height: { get: () => innerHeight - (k.up ? k.tall : 0) }, width: { get: () => innerWidth }, offsetTop: { get: () => k.top }, offsetLeft: { get: () => 0 }, scale: { get: () => 1 } })
    // the app has already asked the real one to tell it when it changes: this one speaks through it
    const real = window.visualViewport; Object.defineProperty(window, 'visualViewport', { get: () => v, configurable: true }); k.say = () => { say(); real.dispatchEvent(new Event('resize')) }
    const writes = () => /^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName)
    for (const e of ['focusin', 'focusout']) addEventListener(e, () => setTimeout(() => { if (k.up !== writes()) { k.up = writes(); k.say() } }, 60))
  })
}
const keyboard = async (page, change) => { await page.evaluate((c) => { Object.assign(window.__kb, c); window.__kb.say() }, change); await still(page) }
const still = async (page) => { await page.waitForTimeout(120); await sheet(page).evaluate((e) => Promise.all(e.getAnimations().map((a) => a.finished.catch(() => {})))); await page.waitForFunction(() => !window.spaces.state().moving) }
const line = (page) => page.evaluate(() => visualViewport.offsetTop + visualViewport.height)
const above = async (page) => { const b = await box(sheet(page)); expect(Math.abs((await line(page)) - 8 - (b.y + b.height)), 'on the keyboard').toBeLessThan(1.5); return b }
const edit = async (hands, page, note = NOTE) => { await hands.twice(await hands.thing(note)); await expect(field(page)).toBeFocused(); await still(page) }
/** Nothing there, between the title and the sheet. */
const free = async (hands, page) => { const s = await hands.state(), b = await box(sheet(page)); for (let y = 100; y < b.y - 10; y += 8) for (let x = 12; x < b.x + b.width - 4; x += 8) if (!s.items.some((i) => Math.abs(i.x - x) < i.w / 2 + 6 && Math.abs(i.y - y) < i.h / 2 + 6) && !s.spaces.some((k) => k.path !== s.here && Math.hypot(k.x - x, k.y - y) < k.r * 1.2)) return { x, y } }
const change = async (hands, text) => { await hands.tap(hands.button('Aggiungi')); await hands.tap(hands.button('Scrivi')); await hands.page.keyboard.type(text); await still(hands.page) }

test('writing: just above the keyboard, the same place and size at any zoom', L, async ({ hands, page, hasTouch }) => {
  test.skip(!hasTouch, 'only where one touches')
  await phone(page); await hands.enter('Vacanza'); await edit(hands, page)
  const a = await above(page), look = () => field(page).evaluate((e) => ({ px: getComputedStyle(e).fontSize, scale: e.getBoundingClientRect().height / e.offsetHeight })), l = await look(); expect(l).toEqual({ px: '18px', scale: 1 })
  await hands.tap(hands.button('Fatto')); await expect(sheet(page)).toBeHidden(); await hands.keyboardClosed()
  const n = await hands.thing(NOTE); await hands.pinch(n, 1.7); await edit(hands, page); const b = await above(page); expect(b.x).toBe(a.x); expect(b.width).toBe(a.width); expect(await look()).toEqual(l)
  const done = await box(hands.button('Fatto')); expect(Math.min(done.width, done.height)).toBeGreaterThanOrEqual(44)
})

test('writing: it stays on the keyboard, whatever that does', async ({ hands, page, hasTouch }) => {
  test.skip(!hasTouch, 'only where one touches')
  await phone(page); await hands.enter('Vacanza'); await edit(hands, page); await above(page)
  for (const c of [{ tall: 420 }, { tall: 250 }, { top: 60 }, { top: 0 }, { up: false }, { up: true }]) { await keyboard(page, c); await above(page) }
  // the next time it is already waiting where the keyboard is about to be
  await hands.tap(hands.button('Fatto')); await page.evaluate(() => { const e = document.getElementById('writer'); window.__first = new Promise((ok) => new MutationObserver(() => { if (!e.hidden) ok(e.getBoundingClientRect().bottom) }).observe(e, { attributes: true })) })
  await edit(hands, page); expect(Math.abs((await page.evaluate(() => window.__first)) - (page.viewportSize().height - 250 - 8))).toBeLessThan(2)
})

test('writing: it grows with the words, up to a limit', async ({ hands, page, hasTouch }) => {
  test.skip(!hasTouch, 'only where one touches')
  await phone(page); await hands.enter('Vacanza'); await change(hands, 'una'); const one = (await above(page)).height
  await page.keyboard.press('Enter'); await page.keyboard.type('due'); await still(page); expect((await above(page)).height).toBe(one + 26)
  for (const w of ['tre', 'quattro', 'cinque', 'sei', 'sette', 'otto']) { await page.keyboard.press('Enter'); await page.keyboard.type(w) }
  await still(page); expect((await above(page)).height).toBe(one + 4 * 26)
  expect(await field(page).evaluate((e) => e.scrollHeight - e.clientHeight - e.scrollTop), 'the line being written is in sight').toBeLessThan(14)
})

test('writing: the note changes on the map, outlined and in sight', L, async ({ hands, page, hasTouch }) => {
  test.skip(!hasTouch, 'only where one touches')
  await phone(page); await hands.enter('Vacanza')
  for (const w of ['mare', 'mare e monti']) {
    if (w === 'mare') { await change(hands, w) } else { await page.keyboard.type(' e monti'); await still(page) }
    const n = await hands.thing(w), s = await box(sheet(page)); expect(n.y + n.h / 2, 'over the sheet').toBeLessThanOrEqual(s.y); expect(n.y - n.h / 2).toBeGreaterThan(60); expect(n.x - n.w / 2).toBeGreaterThanOrEqual(0)
    // coral, just outside its left edge
    const seen = await page.evaluate(({ x, y, w }) => { const m = document.getElementById('map'), D = m.width / innerWidth, d = m.getContext('2d').getImageData((x - w / 2 - 12) * D, y * D, 24 * D, 1).data; for (let i = 0; i < d.length; i += 4) if (d[i] > 235 && d[i + 1] < 175 && d[i + 2] < 165) return true; return false }, n); expect(seen, 'outlined').toBe(true)
  }
  expect(await sheet(page).evaluate((e) => getComputedStyle(e).backgroundColor), 'of the same paper').not.toBe('rgba(0, 0, 0, 0)')
})

test('writing: the map stays where it was', L, async ({ hands, page, hasTouch }) => {
  test.skip(!hasTouch, 'only where one touches')
  await phone(page); await hands.enter('Vacanza'); const at = async () => { const s = await hands.space('Vacanza'); return { x: s.x, y: s.y, r: s.r } }
  const was = await at(), same = async (why) => { const n = await at(); expect(Math.hypot(n.x - was.x, n.y - was.y), why).toBeLessThan(1.5); expect(n.r).toBeCloseTo(was.r, 0) }
  const low = (await hands.state()).items.filter((i) => i.in === 'Vacanza' && i.type === 'note').sort((a, b) => b.y - a.y)[0]
  await edit(hands, page, low.text); const m = await at(); expect(m.r, 'never nearer').toBeCloseTo(was.r, 0); expect(m.x).toBeCloseTo(was.x, 0)
  await hands.tap(hands.button('Fatto')); await still(page); await same('back')
  // touching outside, and moving it on purpose
  await edit(hands, page, low.text); await hands.tap(await free(hands, page)); await still(page); await same('back, touching outside')
  await edit(hands, page, low.text); const p = await at(); await hands.pan({ x: 200, y: 300 }, { x: 120, y: 260 }); await still(page); const q = await at(); expect(Math.hypot(q.x - (p.x - 80), q.y - (p.y - 40)), 'where I have put it').toBeLessThan(12)
})

test('writing: of a long note one sees the end', L, async ({ hands, page, hasTouch }) => {
  test.skip(!hasTouch, 'only where one touches')
  await phone(page); await hands.enter('Vacanza'); await change(hands, 'riga '.repeat(60)); await page.waitForTimeout(700); await still(page); const n = (await hands.state()).items.find((i) => i.text.startsWith('riga')), s = await box(sheet(page))
  const end = n.y + n.h / 2, room = s.y - 76; expect(end, 'over the sheet').toBeLessThanOrEqual(s.y); if (page.viewportSize().height < 900) expect(n.h, 'on a phone there is no room for all of it').toBeGreaterThan(room)
  if (n.h > room) expect(end).toBeGreaterThan(s.y - 60); else expect(n.y - n.h / 2, 'all of it is in sight').toBeGreaterThanOrEqual(76)
})

test('writing: one way to finish, and the usual ones', async ({ hands, page, hasTouch }) => {
  test.skip(!hasTouch, 'only where one touches')
  await phone(page); await hands.enter('Vacanza')
  await change(hands, 'prima'); hands.within(2); await hands.tap(hands.button('Fatto')); await expect(sheet(page)).toBeHidden(); expect((await hands.thing('prima')).in).toBe('Vacanza')
  await edit(hands, page, 'prima'); await page.keyboard.press('End'); await page.keyboard.type(' e dopo'); await page.keyboard.press('Escape'); await expect(sheet(page)).toBeHidden(); await still(page); await hands.keyboardClosed(); expect((await hands.state()).here, 'only that').toBe('Vacanza')
  await hands.tap(hands.button('Annulla')); expect(await hands.thing('prima'), 'one undo').toBeDefined()
  // something else is touched: it does what it always does, and the map does not come back from there
  await edit(hands, page, 'prima'); await hands.tap(await hands.space('Vacanza / Dove dormire')); await still(page); await expect(sheet(page)).toBeHidden(); expect((await hands.state()).here).toBe('Vacanza / Dove dormire')
})

test('writing: the name of a space, on the same sheet', L, async ({ hands, page, hasTouch }) => {
  test.skip(!hasTouch, 'only where one touches')
  await phone(page); await hands.enter('Vacanza'); const name = page.locator('#name'), was = await hands.space('Vacanza')
  await hands.tap(name); hands.within(1); await expect(page.locator('#inline')).toBeFocused(); await still(page); await above(page); await expect(page.locator('#inline')).toHaveValue('Vacanza')
  await page.keyboard.type('Mare'); await expect(name).toHaveValue('Mare'); const s = await hands.space('Mare'); expect(Math.hypot(s.x - was.x, s.y - was.y), 'the map does not move').toBeLessThan(1)
  await page.keyboard.type(' x'.repeat(40)); expect((await page.locator('#inline').inputValue()).length).toBe(40)
  await page.keyboard.press('Enter'); await expect(sheet(page)).toBeHidden(); await hands.keyboardClosed()
  await hands.tap(hands.button('Annulla')); await expect(name).toHaveValue('Vacanza'); await expect(hands.button('Annulla')).toBeHidden()
})

test('writing: in a pane too', L, async ({ hands, page, hasTouch }) => {
  test.skip(!hasTouch, 'only where one touches')
  await phone(page); const pin = async (n) => { await hands.hold(await hands.space(n)); await hands.tap(page.locator('#around').getByRole('button', { name: 'Fissa' })) }
  await pin('Vacanza'); await pin('Idee di Natale'); await page.waitForTimeout(700); await hands.settle(); await hands.tap(await page.evaluate(() => window.spaces.many().all))
  const used = () => page.evaluate(() => window.spaces.panes().find((p) => p.on)); await hands.tap(page.locator('.pane > div').filter({ has: page.locator('b', { hasText: /^Vacanza$/ }) })); await page.waitForTimeout(700); await still(page); const before = await used()
  await change(hands, 'dal riquadro'); await page.waitForTimeout(700); await still(page)
  const s = await box(sheet(page)), p = await used(), n = p.items.find((i) => i.text === 'dal riquadro'); await above(page)
  expect(p.box.y + p.box.h, 'over the sheet').toBeLessThanOrEqual(s.y); expect(n.y - n.h / 2).toBeGreaterThanOrEqual(p.box.y - 1); expect(n.y + n.h / 2).toBeLessThanOrEqual(p.box.y + p.box.h + 1)
  await hands.tap(hands.button('Fatto')); await page.waitForTimeout(700); await still(page); expect((await used()).box, 'as it was').toEqual(before.box)
})

test('writing: with a mouse, in place', async ({ hands, page, hasTouch }) => {
  test.skip(hasTouch, 'only with a mouse')
  await hands.enter('Vacanza'); await edit(hands, page); await page.waitForTimeout(700); await hands.settle(); const f = await box(field(page)), n = await hands.thing(NOTE)
  expect(f.x).toBeGreaterThan(n.x - n.w / 2); expect(f.y).toBeGreaterThan(n.y - n.h / 2 - 1); expect(f.x + f.width).toBeLessThan(n.x + n.w / 2 + 12); await expect(page.locator('#wrote')).toBeHidden(); await field(page).blur()
  await hands.tap(page.locator('#name')); await expect(page.locator('#name')).toBeFocused(); await expect(sheet(page)).toBeHidden()
})
