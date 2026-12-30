// How it works, by doing: a map to practise on, one thing to do at a time, a finger that shows where.
import { mergeTests } from '@playwright/test'
import { test as alone, expect } from './hands.mjs'
import { test as shared, connect } from './people.mjs'

const test = mergeTests(alone, shared)
const HOW = 'Come funziona', onMap = (page) => page.locator('#guideOpen'), inSettings = (page) => page.locator('#settings').getByRole('button', { name: HOW })

const line = (page) => page.locator('#learn p'), finger = (page) => page.locator('#learnFinger'), bar = (page) => page.locator('#learn')
const dots = (page) => page.locator('#learn i').evaluateAll((all) => all.map((d) => d.className || 'to come'))
/** Where the finger shows, once it is there and has stopped. */
const shown = async (who) => {
  await expect(finger(who.page)).not.toHaveClass(/away/, { timeout: 6000 })
  await finger(who.page).evaluate((f) => Promise.all(f.getAnimations().filter((a) => a.transitionProperty).map((a) => a.finished.catch(() => {}))))
  return finger(who.page).evaluate((f) => { const [x, y] = f.style.translate.split(' ').map(parseFloat), d = ['--dx', '--dy'].map((k) => parseFloat(f.style.getPropertyValue(k))); return { x, y, how: f.className, ...(/drag|throw/.test(f.className) && { to: { x: x + d[0], y: y + d[1] } }) } })
}
/** Does what the finger shows, as it shows it; and writes, when that opens a place to write. */
const follow = async (who, text = 'Orto') => {
  const f = await shown(who)
  if (f.how === 'hold') await who.hold(f); else if (f.how === 'drag') await who.drag(f, [f.to]); else if (f.how === 'throw') await who.fling(f, { x: Math.sign(f.to.x - f.x), y: 0 }); else await who.tap(f)
  if (await who.page.evaluate(() => /^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName))) { await who.page.keyboard.type(text); await who.page.keyboard.press('Escape'); await who.settle() }
  return f
}
/** The page of that step, once one is where it begins: in the space, but for the first and the last, which are on the map. */
const at = async (who, n) => { await who.page.goto(`/?learn=${n}`); await who.settle(); if (n && n < 7) { await expect.poll(async () => (await who.state()).here).not.toBe(''); await who.settle() } }
const done = (page, n) => expect.poll(() => dots(page).then((d) => d[n]), { timeout: 4000 }).toMatch(/^on/)
const inside = async (page, f, id) => { const b = await page.locator(id).boundingBox(); expect(f.x, id).toBeGreaterThan(b.x); expect(f.x, id).toBeLessThan(b.x + b.width); expect(f.y, id).toBeGreaterThan(b.y); expect(f.y, id).toBeLessThan(b.y + b.height) }
/** To another step as the bar goes there: in the place of this page, not after it. */
const skip = async (who, n) => { await who.page.evaluate((n) => location.replace(location.href.replace(/learn=\d+/, `learn=${n}`)), n); await expect(who.page).toHaveURL(new RegExp(`learn=${n}`)); await who.settle() }
const notes = async (who) => (await who.state()).items.filter((i) => i.type === 'note').map((i) => i.text)
/** Every little joy from now on, as it comes: how many specks, of which colours, where, and whether it takes a touch. */
const joys = (page) => page.evaluate(() => { window.__joy = []; new MutationObserver((l) => { for (const m of l) for (const n of m.addedNodes) if (n.id === 'learnJoy') window.__joy.push({ specks: n.children.length, colors: [...new Set([...n.children].map((d) => d.style.background))], at: n.style.translate.split(' ').map(parseFloat), touch: getComputedStyle(n).pointerEvents, big: Math.max(...[...n.children].map((d) => d.getAnimations()[0].effect.getTiming().duration)) }) }).observe(document.body, { childList: true }) })
const names = async (who) => (await who.state()).spaces.map((s) => s.name)
/** What this browser keeps for the site, outside the app's own files. */
const kept = (page) => page.evaluate(async () => ({ local: Object.keys(localStorage).sort(), session: Object.keys(sessionStorage).sort(), stores: (await indexedDB.databases()).map((d) => d.name).sort() }))

test('learn: one thing to do, in one line', async ({ learner, page }) => {
  await expect(line(page)).toHaveText('Tieni premuto un punto vuoto'); expect((await dots(page))[0]).toBe('now'); expect((await dots(page)).slice(1).every((d) => d === 'to come')).toBe(true)
  await expect(bar(page)).toHaveAttribute('aria-label', 'Come funziona'); await expect(page.locator('#learn span')).toHaveAttribute('aria-label', 'Passo 1 di 8'); expect((await dots(page)).length).toBe(8)
  expect(await line(page).evaluate((p) => p.scrollWidth <= p.clientWidth && p.getBoundingClientRect().height < 30), 'one line, whole').toBe(true)
  // the map to practise on is empty, and has no way into itself
  expect(await names(learner)).toEqual([]); await expect(page.locator('#guideOpen')).toBeHidden(); await learner.keyboardNeverOpened()
})

test('learn: a finger shows where, and never takes a touch', async ({ learner, page }) => {
  const f = await shown(learner), v = page.viewportSize()
  expect(f.how).toBe('hold'); expect(Math.abs(f.x - v.width / 2)).toBeLessThan(2); expect(f.y).toBeGreaterThan(v.height / 2); expect(f.y).toBeLessThan(v.height - 110)
  expect(await page.evaluate(({ x, y }) => document.elementFromPoint(x, y).id, f), 'what is under it is the map').toBe('map')
  expect(await finger(page).evaluate((e) => [getComputedStyle(e).pointerEvents, e.ariaHidden])).toEqual(['none', 'true'])
  // it goes away while the person's own finger is down, and what is touched answers as always
  await learner.tap(learner.button('Profilo e impostazioni')); await expect(page.locator('#settings')).toBeVisible(); await expect(finger(page)).toHaveClass(/away/)
  await learner.tap(learner.button('Chiudi le impostazioni')); expect((await shown(learner)).how).toBe('hold')
})

test('learn: making a space', async ({ learner, page }) => {
  learner.count = 0; await learner.hold(await shown(learner)); learner.within(1)
  expect(await names(learner)).toEqual(['da nominare']); expect((await learner.state()).here).toBe('da nominare')
  await done(page, 0); await expect(finger(page)).toHaveClass(/away/)
})

test('learn: done by hand, the next one comes', async ({ learner, page }) => {
  await learner.hold(await shown(learner)); await expect(line(page)).toHaveText('Tocca il titolo e dagli un nome', { timeout: 4000 })
  expect((await dots(page)).slice(0, 2)).toEqual(['on', 'now']); await expect(page).toHaveURL(/[?&]learn=1$/)
  // from where the person has got to: in the space just made, wherever it was put
  expect((await learner.state()).here).toBe('da nominare'); expect((await shown(learner)).how).toBe('tap')
})

test('learn: giving it a name', async ({ learner, page, hasTouch }) => {
  await learner.hold(await shown(learner)); await expect(line(page)).toHaveText('Tocca il titolo e dagli un nome', { timeout: 4000 })
  const f = await shown(learner), title = await page.locator('#name').boundingBox()
  expect(f.x).toBeGreaterThan(title.x); expect(f.x).toBeLessThan(title.x + title.width); expect(f.y).toBeGreaterThan(title.y); expect(f.y).toBeLessThan(title.y + title.height)
  learner.count = 0; await learner.tap(f); await page.keyboard.type('Orto')
  // with a finger it is written on the sheet over the keyboard, with a mouse in the title itself
  await expect(page.locator('#writer')).toHaveClass(hasTouch ? /sheet/ : /^$/); await expect(finger(page)).toHaveClass(/away/); expect((await dots(page))[1], 'not done while it is being written').toBe('now')
  await page.keyboard.press('Enter'); await learner.settle(); learner.within(1)
  await done(page, 1); expect(await names(learner)).toEqual(['Orto']); await learner.keyboardClosed()
})

test('learn: next and back always find the right scene', async ({ learner, page }) => {
  const next = learner.button('Avanti'), back = learner.button('Indietro')
  await expect(back).toBeHidden(); await learner.tap(next)
  await expect(page).toHaveURL(/[?&]learn=1$/); await learner.settle(); await expect(line(page)).toHaveText('Tocca il titolo e dagli un nome')
  // the space the step before would have left, and one is in it
  await expect.poll(async () => (await learner.state()).here).toBe('da nominare'); expect(await names(learner)).toEqual(['da nominare']); expect((await shown(learner)).how).toBe('tap')
  await learner.tap(back); await expect(page).toHaveURL(/[?&]learn=0$/); await learner.settle()
  await expect(line(page)).toHaveText('Tieni premuto un punto vuoto'); expect(await names(learner)).toEqual([]); expect((await shown(learner)).how).toBe('hold')
})

test('learn: doing something else breaks nothing', async ({ learner, page }) => {
  await learner.tap(learner.button('Avanti')); await learner.settle(); await expect.poll(async () => (await learner.state()).here).toBe('da nominare'); await shown(learner)
  // out of the space: nothing is said, and the finger shows the way back in
  await learner.tap(page.getByRole('button', { name: /^Esci da/ })); expect((await learner.state()).here).toBe('')
  const f = await shown(learner), s = await learner.space('da nominare'); expect(Math.hypot(f.x - s.x, f.y - s.y)).toBeLessThan(3); await expect(page.locator('#toast')).toBeHidden()
  await learner.tap(f); expect((await learner.state()).here).toBe('da nominare'); await expect(line(page)).toHaveText('Tocca il titolo e dagli un nome')
  // the space thrown away: what the step needs is gone, and after a while its scene comes back
  await learner.tap(page.getByRole('button', { name: /^Esci da/ })); const k = await learner.space('da nominare'); await learner.fling({ x: k.x, y: k.y }, { x: 0, y: -1 })
  expect(await names(learner)).toEqual([]); await expect(finger(page)).toHaveClass(/away/)
  // the page is loaded again for it: for a moment there is no map to ask
  await expect.poll(() => page.evaluate(() => window.spaces?.state().spaces.map((k) => k.name) ?? null).catch(() => null), { timeout: 12000 }).toEqual(['da nominare']); await learner.settle(); await expect(line(page)).toHaveText('Tocca il titolo e dagli un nome')
})

test('learn: a map to practise on, and nothing of it is kept', async ({ fresh, page }) => {
  // my own map first, with something on it
  await fresh.hold(await fresh.emptySpot()); await page.evaluate(() => window.spaces.flush()); const mine = await names(fresh)
  // what the device keeps is looked at from here: leaving my own map writes where I was in it
  await page.goto('/?learn'); await fresh.settle(); expect(await names(fresh)).toEqual([]); const before = await kept(page)
  await fresh.hold(await shown(fresh)); await expect(line(page)).toHaveText('Tocca il titolo e dagli un nome', { timeout: 4000 })
  await fresh.tap(await shown(fresh)); await page.keyboard.type('Di prova'); await page.keyboard.press('Enter'); await fresh.settle(); expect(await names(fresh)).toEqual(['Di prova'])
  await page.evaluate(() => window.spaces.flush()); expect(await kept(page), 'nothing written on the device').toEqual(before)
  await page.goto('/'); await fresh.settle(); expect(await names(fresh), 'my own map is as it was').toEqual(mine)
})

test('learn: the X, Esc and Back leave', async ({ learner, page }) => {
  // who came straight here has no page of the app behind: the map, then
  const x = learner.button('Chiudi la guida'), b = await x.boundingBox(), v = page.viewportSize(); expect(b.width).toBeGreaterThanOrEqual(44); expect(b.x + b.width).toBeLessThanOrEqual(v.width)
  learner.count = 0; await learner.tap(x); learner.within(1); await expect(page).toHaveURL(/\/$/); await learner.settle(); await expect(bar(page)).toHaveCount(0); await expect(page.locator('#guideOpen')).toBeVisible()
  await page.goto('/?learn=1'); await learner.settle(); await expect.poll(async () => (await learner.state()).here).toBe('da nominare')
  // Esc is one step back, as everywhere: first out of the space, then out of here
  await page.keyboard.press('Escape'); await learner.settle(); expect((await learner.state()).here).toBe(''); await expect(bar(page)).toBeVisible()
  await page.keyboard.press('Escape'); await expect(page).toHaveURL(/\/$/); await learner.settle(); await expect(bar(page)).toHaveCount(0)
})

test('learn: it fits every screen', { tag: '@layout' }, async ({ learner, page }) => {
  test.setTimeout(60_000)
  const v = page.viewportSize(), box = async (l) => { const b = await l.boundingBox(); return b && { left: b.x, top: b.y, right: b.x + b.width, bottom: b.y + b.height } }
  const apart = (a, b) => a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top
  const fits = async (lines = 1) => {
    const b = await box(bar(page)); expect(b.left).toBeGreaterThanOrEqual(0); expect(b.right).toBeLessThanOrEqual(v.width); expect(b.bottom, 'it leaves the map in sight').toBeLessThan(v.height * 0.4)
    expect(await line(page).evaluate((p) => p.scrollWidth <= p.clientWidth && Math.round(p.getBoundingClientRect().height / parseFloat(getComputedStyle(p).lineHeight))), 'whole, in so many lines').toBeLessThanOrEqual(lines)
    for (const k of await page.locator('#learn button:visible').all()) { const r = await k.boundingBox(); expect(r.width).toBeGreaterThanOrEqual(44); expect(r.height).toBeGreaterThanOrEqual(44); expect(await k.evaluate((e) => e.scrollWidth <= e.clientWidth), 'not cut').toBe(true) }
    // nothing of the app is under it: the title, the pencil, the profile, the buttons at the bottom, undo
    for (const id of ['chip', 'crayon', 'me', 'paste', 'plus', 'toDump', 'undo']) { const k = page.locator(`#${id}`); if (await k.isVisible()) expect(apart(b, await box(k)), id).toBe(true) }
    return b
  }
  for (let n = 0; n < 8; n++) {
    await at(learner, n); const f = await shown(learner), b = await fits(n < 7 ? 1 : 2)
    // what the finger shows is on the screen, and not under the bar
    for (const q of [f, ...(f.to ? [f.to] : [])]) { expect(q.x).toBeGreaterThan(0); expect(q.x).toBeLessThan(v.width); expect(q.y).toBeGreaterThan(0); expect(q.y).toBeLessThan(v.height) }
    expect(f.x < b.left || f.x > b.right || f.y < b.top || f.y > b.bottom, `step ${n + 1}`).toBe(true)
  }
  // while a name is written the line is still in sight, over the sheet
  await at(learner, 1); await learner.tap(await shown(learner)); await page.keyboard.type('Orto'); await fits(); await page.keyboard.press('Enter')
})

test('learn: nothing moves for who asked for less motion', async ({ learner, page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' }); const f = await shown(learner)
  expect(await finger(page).evaluate((e) => e.getAnimations({ subtree: true }).length)).toBe(0)
  // still, and still saying where: the finger with its ring around
  expect(await finger(page).evaluate((e) => [...e.querySelectorAll('i')].map((k) => Number(getComputedStyle(k).opacity) > 0.3))).toEqual([true, true]); expect(f.how).toBe('hold')
  await joys(page); await learner.hold(f); await done(page, 0); expect(await page.evaluate(() => window.__joy), 'the dot fills, and that is all').toEqual([])
  expect(await page.locator('#learn i').first().evaluate((d) => d.getAnimations().length)).toBe(0)
  await expect(line(page)).toHaveText('Tocca il titolo e dagli un nome', { timeout: 4000 }); expect((await shown(learner)).how).toBe('tap')
  expect(await finger(page).evaluate((e) => e.getAnimations({ subtree: true }).length)).toBe(0)
  // carried and thrown: the finger where one takes it, and a ring where it goes
  await at(learner, 4); const d = await shown(learner); expect(d.how).toBe('drag'); expect(await finger(page).locator('u').evaluate((u) => getComputedStyle(u).display)).toBe('block')
})

test('learn: with a keyboard, and said aloud', async ({ learner, page }) => {
  // what there is to do is said when it changes, and where one is can be asked
  await expect(line(page)).toHaveAttribute('role', 'status'); await expect(page.getByRole('group', { name: 'Come funziona' })).toBeVisible(); await expect(page.getByRole('img', { name: 'Passo 1 di 8' })).toBeVisible()
  const focused = () => page.evaluate(() => document.activeElement?.textContent || document.activeElement?.ariaLabel)
  // on, back and out are buttons like any other, and going on or back leaves one on the same button
  await learner.button('Avanti').focus(); await page.keyboard.press('Enter'); await expect(page).toHaveURL(/[?&]learn=1/); await learner.settle()
  await expect(line(page)).toHaveText('Tocca il titolo e dagli un nome'); await expect(page.getByRole('img', { name: 'Passo 2 di 8' })).toBeVisible(); expect(await focused()).toBe('Avanti')
  await learner.button('Indietro').focus(); await page.keyboard.press('Enter'); await expect(page).toHaveURL(/[?&]learn=0/); await learner.settle(); await expect(line(page)).toHaveText('Tieni premuto un punto vuoto'); expect(await focused()).toBe('Avanti')
  await learner.button('Chiudi la guida').focus(); await page.keyboard.press('Enter'); await expect(page).toHaveURL(/\/$/); await learner.settle(); await expect(bar(page)).toHaveCount(0)
})

test.describe(() => {
  test.use({ locale: 'en-GB' })
  test('learn: in the language in use', async ({ learner, page }) => {
    await expect(line(page)).toHaveText('Hold an empty spot'); await expect(learner.button('Next')).toBeVisible(); await expect(learner.button('Close the guide')).toBeVisible(); await expect(page.getByRole('img', { name: 'Step 1 of 8' })).toBeVisible()
    await learner.hold(await shown(learner)); await expect(line(page)).toHaveText('Tap the title and name it', { timeout: 4000 }); await expect(learner.button('Back')).toBeVisible()
    // changed halfway, from the profile: the line follows, and the bar never covers the page of the settings
    await learner.tap(learner.button('Profile and settings')); expect(await bar(page).evaluate((b) => { const r = b.getBoundingClientRect(); return document.elementFromPoint(r.x + r.width / 2, r.y + 20).closest('#settings') !== null })).toBe(true)
    await learner.tap(learner.button('Italiano')); await learner.tap(learner.button('Chiudi le impostazioni')); await expect(line(page)).toHaveText('Tocca il titolo e dagli un nome'); await expect(learner.button('Indietro')).toBeVisible()
  })
})

test('learn: going out and in', async ({ learner, page }) => {
  await at(learner, 2); await expect(line(page)).toHaveText('Esci con la freccia e rientra'); expect(await names(learner)).toEqual(['Vacanza'])
  const out = await shown(learner); expect(out.how).toBe('tap'); await inside(page, out, '#exit')
  learner.count = 0; await learner.tap(out); expect((await learner.state()).here).toBe(''); expect((await dots(page))[2], 'only half of it').toBe('now')
  const back = await shown(learner), s = await learner.space('Vacanza'); expect(Math.hypot(back.x - s.x, back.y - s.y)).toBeLessThan(3)
  await learner.tap(back); learner.within(2); expect((await learner.state()).here).toBe('Vacanza'); await done(page, 2)
})

test('learn: adding a note', async ({ learner, page }) => {
  await at(learner, 3); await expect(line(page)).toHaveText('Premi + e scrivi una nota'); expect(await notes(learner)).toEqual([])
  const plus = await shown(learner); await inside(page, plus, '#plus'); learner.count = 0; await learner.tap(plus)
  const entry = await shown(learner), b = await page.locator('#menu').getByRole('button', { name: 'Scrivi' }).boundingBox(); expect(Math.hypot(entry.x - b.x - b.width / 2, entry.y - b.y - b.height / 2)).toBeLessThan(3)
  await learner.tap(entry); learner.within(2); await page.keyboard.type('la crema'); await expect(finger(page)).toHaveClass(/away/); expect((await dots(page))[3], 'not while it is being written').toBe('now')
  await page.keyboard.press('Escape'); await learner.settle(); expect(await notes(learner)).toEqual(['la crema']); await done(page, 3)
  // a note with nothing written is not one: the step is still to do
  await at(learner, 3); await learner.tap(await shown(learner)); await learner.tap(await shown(learner)); await page.keyboard.press('Escape'); await learner.settle()
  expect(await notes(learner)).toEqual([]); expect((await dots(page))[3]).toBe('now'); await inside(page, await shown(learner), '#plus')
})

test('learn: moving it', async ({ learner, page }) => {
  await at(learner, 4); await expect(line(page)).toHaveText('Tienila premuta e trascinala')
  const f = await shown(learner), [n] = (await learner.state()).items; expect(f.how).toBe('drag'); expect(Math.hypot(f.x - n.x, f.y - n.y)).toBeLessThan(3); expect(Math.hypot(f.to.x - f.x, f.to.y - f.y)).toBeGreaterThan(80)
  learner.count = 0; await learner.drag(f, [f.to]); learner.within(1)
  const [m] = (await learner.state()).items; expect(Math.hypot(m.x - f.to.x, m.y - f.to.y), 'where it was put').toBeLessThan(30); await done(page, 4)
})

test('learn: throwing it away, and undo', async ({ learner, page }) => {
  await at(learner, 5); await expect(line(page)).toHaveText('Lanciala via, poi tocca Annulla'); const was = await notes(learner); expect(was.length).toBe(1)
  const f = await shown(learner); expect(f.how).toBe('throw'); const v = page.viewportSize(); expect(Math.min(f.to.x, v.width - f.to.x), 'towards an edge').toBeLessThan(40)
  learner.count = 0; await learner.fling(f, { x: Math.sign(f.to.x - f.x), y: 0 }); expect(await notes(learner)).toEqual([]); expect((await dots(page))[5], 'only half of it').toBe('now')
  const undo = await shown(learner); expect(undo.how).toBe('tap'); await inside(page, undo, '#undo')
  await learner.tap(undo); learner.within(2); expect(await notes(learner)).toEqual(was); await done(page, 5)
})

test('learn: colouring with the pencil', async ({ learner, page }) => {
  await at(learner, 6); await expect(line(page)).toHaveText('Colora lo spazio con la matita'); const was = (await learner.space('Vacanza')).seen
  const pencil = await shown(learner); await inside(page, pencil, '#crayon'); learner.count = 0; await learner.tap(pencil); await expect(page.locator('#look')).toBeVisible()
  // a crayon that is not the one it has
  const crayon = await shown(learner); expect(await page.evaluate(({ x, y }) => { const b = document.elementFromPoint(x, y).closest('#colors button'); return b && b.getAttribute('aria-pressed') }, crayon)).toBe('false')
  await learner.tap(crayon); expect((await learner.space('Vacanza')).seen).not.toBe(was); expect((await dots(page))[6], 'the pencil is still out').toBe('now')
  const fatto = await shown(learner); expect(await page.evaluate(({ x, y }) => document.elementFromPoint(x, y).closest('button')?.textContent, fatto)).toBe('Fatto')
  await learner.tap(fatto); learner.within(3); await expect(page.locator('#look')).toBeHidden(); await done(page, 6)
})

test('learn: keeping and sharing are shown only where a storage can be connected', async ({ learner, page }) => {
  await at(learner, 7); await expect(line(page)).toHaveText('Dal profilo, con Google Drive, la ritrovi ovunque e la condividi')
  const f = await shown(learner); expect(f.how).toBe('here'); await inside(page, f, '#me')
  // nothing to do there: it is the end, and Done leaves
  await expect(learner.button('Avanti')).toHaveCount(0); await expect(page.locator('#learn .hot')).toHaveText('Fatto'); expect((await dots(page)).at(-1)).toBe('now')
  await learner.tap(page.locator('#learn .hot')); await expect(page).toHaveURL(/\/$/); await learner.settle(); await expect(bar(page)).toHaveCount(0)
})

test('learn: following the finger goes all the way', async ({ learner, page }) => {
  test.setTimeout(60_000)
  // whatever it shows is done, and nothing else: twelve things, and one is at the end
  for (let i = 0; i < 12; i++) { await follow(learner); await learner.settle() }
  await expect(line(page)).toHaveText('Dal profilo, con Google Drive, la ritrovi ovunque e la condividi', { timeout: 6000 }); expect((await dots(page)).slice(0, 7).every((d) => d.startsWith('on'))).toBe(true)
  const s = await learner.state(); expect(s.spaces.map((k) => k.name)).toEqual(['Orto']); expect(s.items.map((i) => i.text)).toEqual(['Orto']); expect(s.here).toBe('Orto'); await expect(page.locator('#toast')).toBeHidden()
})

test('learn: a little joy for a thing really done', async ({ learner, page }) => {
  const f = await shown(learner); await joys(page); await learner.hold(f); await done(page, 0)
  const [joy, ...more] = await page.evaluate(() => window.__joy); expect(more).toEqual([])
  // a few specks of the crayons of the look, where the finger was, for less than a second, and nothing can be touched on them
  expect(joy.specks).toBe(7); expect(joy.colors.length).toBeGreaterThan(3); expect(joy.colors.every((c) => /^rgb/.test(c))).toBe(true); expect(joy.touch).toBe('none'); expect(joy.big).toBeLessThan(1000)
  expect(Math.hypot(joy.at[0] - f.x, joy.at[1] - f.y)).toBeLessThan(3); expect((await dots(page))[0]).toBe('on just')
  await expect(page.locator('#learnJoy')).toHaveCount(0, { timeout: 1500 })
  // it does not make the next one wait
  await expect(line(page)).toHaveText('Tocca il titolo e dagli un nome', { timeout: 1500 }); expect(await page.evaluate(() => window.__joy.length)).toBe(1)
})

test('learn: no joy for going on without doing, and more of it at the end', async ({ learner, page }) => {
  // looked for from the first moment of every page: going on loads another one
  await page.addInitScript(() => { window.__joys = 0; addEventListener('DOMContentLoaded', () => new MutationObserver((l) => { for (const m of l) for (const n of m.addedNodes) if (n.id === 'learnJoy') window.__joys++ }).observe(document.body, { childList: true })) })
  await page.reload(); await learner.settle(); await shown(learner)
  for (const n of [1, 2]) { await learner.tap(learner.button('Avanti')); await expect(page).toHaveURL(new RegExp(`learn=${n}`)); await learner.settle(); await shown(learner); expect(await page.evaluate(() => window.__joys)).toBe(0); expect((await dots(page))[n - 1], 'passed, not done').toBe('on') }
  await learner.tap(learner.button('Indietro')); await learner.settle(); await shown(learner); expect(await page.evaluate(() => window.__joys)).toBe(0)
  // the last thing there is to do: a bit more, once
  await at(learner, 6); await joys(page); for (let i = 0; i < 3; i++) await follow(learner); await done(page, 6)
  const all = await page.evaluate(() => window.__joy); expect(all.length).toBe(1); expect(all[0].specks).toBe(16); expect(all[0].big).toBeLessThan(1000); expect(all[0].touch).toBe('none')
  // and none for what is only shown
  await expect(line(page)).toHaveText(/Google Drive/, { timeout: 3000 }); await page.waitForTimeout(600); expect(await page.evaluate(() => window.__joy.length)).toBe(1)
})

test('learn: one tap from the empty map and from the settings', async ({ fresh, page }) => {
  const b = await onMap(page).boundingBox(), v = page.viewportSize(); await expect(onMap(page)).toHaveText(HOW)
  expect(Math.abs(b.x + b.width / 2 - v.width / 2), 'in the middle').toBeLessThan(2); expect(b.height).toBeGreaterThanOrEqual(44); expect(b.y).toBeGreaterThan(v.height * 0.25); expect(b.y + b.height).toBeLessThan(v.height * 0.6)
  fresh.count = 0; await fresh.tap(onMap(page)); fresh.within(1); await expect(page).toHaveURL(/[?&]learn=0/); await fresh.settle()
  await expect(line(page)).toHaveText('Tieni premuto un punto vuoto'); expect(await names(fresh)).toEqual([]); await fresh.keyboardNeverOpened()
  // who is practising is already there: no way into it again, on the map or in the settings
  await expect(onMap(page)).toBeHidden(); await fresh.tap(fresh.button('Profilo e impostazioni')); await expect(inSettings(page)).toBeHidden(); await expect(page.locator('#dataText')).toHaveText('Questa è una mappa di esempio: qui non si salva niente.')
  // from the settings of one's own map, and of the example map, which is not empty
  for (const map of ['/', '/?demo']) {
    await page.goto(map); await fresh.settle(); await fresh.tap(fresh.button('Profilo e impostazioni')); fresh.count = 0; await fresh.tap(inSettings(page)); fresh.within(1)
    await expect(page).toHaveURL(/[?&]learn=0/); await fresh.settle(); await expect(line(page)).toHaveText('Tieni premuto un punto vuoto'); expect(await names(fresh), 'a map of its own').toEqual([])
  }
})

test('learn: the button is only on an empty map', async ({ fresh, page }) => {
  await expect(onMap(page)).toBeVisible()
  await fresh.hold(await fresh.emptySpot()); expect((await fresh.state()).spaces.length).toBe(1); await expect(onMap(page)).toBeHidden()
  await fresh.tap(page.getByRole('button', { name: /^Esci da/ })); await expect(onMap(page), 'on the map with a space on it').toBeHidden()
  await fresh.tap(fresh.button('Annulla')); await expect.poll(async () => (await fresh.state()).spaces.length).toBe(0); await expect(onMap(page)).toBeVisible()
})

test('learn: with a storage connected the button waits for the first round', { tag: '@layout' }, async ({ person }) => {
  const box = async (l) => { const b = await l.boundingBox(); return { left: b.x, top: b.y, right: b.x + b.width, bottom: b.y + b.height } }
  const bea = await person('bea'), how = onMap(bea.page), find = bea.page.locator('#findShared')
  await expect(how).toBeVisible(); await expect(find).toBeHidden(); const before = await box(how)
  await connect(bea); await bea.tap(bea.button('Chiudi le impostazioni')); await expect(find).toHaveText('Entra in uno spazio condiviso'); await expect(how).toBeVisible()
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

test('learn: my own map is as I left it', async ({ fresh, page }) => {
  // a space with its name, just written and not yet saved by the clock
  await fresh.hold(await fresh.emptySpot()); await fresh.tap(page.getByLabel('Nome dello spazio')); await page.keyboard.type('Casa'); await page.keyboard.press('Enter')
  await fresh.tap(fresh.button('Profilo e impostazioni')); await fresh.tap(inSettings(page)); await expect(page).toHaveURL(/[?&]learn=0/); await fresh.settle(); expect(await names(fresh)).toEqual([])
  await follow(fresh); await expect(line(page)).toHaveText('Tocca il titolo e dagli un nome', { timeout: 4000 }); await follow(fresh, 'Di prova'); expect(await names(fresh)).toEqual(['Di prova'])
  await fresh.tap(fresh.button('Chiudi la guida')); await expect(page).not.toHaveURL(/learn/); await fresh.settle()
  expect(await names(fresh), 'what was mine, and nothing of what I tried').toEqual(['Casa'])
  await page.reload(); await fresh.settle(); expect(await names(fresh), 'and it was saved').toEqual(['Casa'])
})

test('learn: leaving goes back where one was', async ({ fresh, page }) => {
  const gone = async () => { await expect(page).not.toHaveURL(/learn|#/); await fresh.settle(); await expect(bar(page)).toHaveCount(0) }
  const into = async (from) => { await fresh.tap(from); await expect(page).toHaveURL(/[?&]learn=0/); await fresh.settle(); await shown(fresh) }
  // from the empty map, with the X: the map again
  await into(onMap(page)); fresh.count = 0; await fresh.tap(fresh.button('Chiudi la guida')); fresh.within(1); await gone(); await expect(onMap(page)).toBeVisible(); await expect(page.locator('#settings')).toBeHidden()
  // from the settings: the settings again, with Esc, with the Back button of the phone, and with Done at the end
  const settings = async () => { if (await page.locator('#settings').isHidden()) await fresh.tap(fresh.button('Profilo e impostazioni')); await into(inSettings(page)) }
  await settings(); await page.keyboard.press('Escape'); await gone(); await expect(page.locator('#settings')).toBeVisible(); await expect(inSettings(page)).toBeVisible()
  await settings(); await follow(fresh); await expect(line(page)).toHaveText('Tocca il titolo e dagli un nome', { timeout: 4000 }); await page.goBack(); await gone(); await expect(page.locator('#settings')).toBeVisible()
  await settings(); await skip(fresh, 7); await fresh.tap(page.locator('#learn .hot')); await gone(); await expect(page.locator('#settings')).toBeVisible()
  // and from the example map, to the example map
  await page.goto('/?demo'); await fresh.settle(); await settings(); await fresh.tap(fresh.button('Chiudi la guida')); await expect(page).toHaveURL(/\?demo(=)?$/); await fresh.settle()
  await expect(page.locator('#settings')).toBeVisible(); expect(await names(fresh)).toContain('Vacanza')
})

test('learn: loaded only when opened, and it works offline', async ({ fresh, page, context }) => {
  const asked = []; page.on('request', (r) => asked.push(r.url())); const its = () => [...new Set(asked.filter((u) => /\/assets\/(tutorial|practice|example)[^/]*$/.test(u)).map((u) => u.replace(/^.*\/assets\/([a-z]+).*\.(\w+)$/, '$1.$2')))].sort()
  await page.reload(); await fresh.settle(); await expect(onMap(page)).toBeVisible(); expect(asked.length, 'the app itself was asked for').toBeGreaterThan(0); expect(its()).toEqual([])
  await fresh.tap(onMap(page)); await expect(page).toHaveURL(/[?&]learn=0/); await fresh.settle(); await shown(fresh); expect(its(), 'with the names of the example, for its space and its note').toEqual(['example.js', 'practice.js', 'tutorial.css', 'tutorial.js'])
  await fresh.tap(fresh.button('Chiudi la guida')); await expect(page).not.toHaveURL(/learn/); await fresh.settle()
  // from the second time it needs no network, as the rest: there and back
  await page.waitForFunction(async () => { const c = await caches.open('spaces'); const f = await (await fetch('files.json')).json(); return (await c.keys()).length > f.length })
  await context.setOffline(true); await fresh.tap(onMap(page)); await expect(page).toHaveURL(/[?&]learn=0/); await fresh.settle()
  await follow(fresh); await expect(line(page)).toHaveText('Tocca il titolo e dagli un nome', { timeout: 4000 }); await skip(fresh, 4); expect((await shown(fresh)).how).toBe('drag')
  await fresh.tap(fresh.button('Chiudi la guida')); await expect(page).not.toHaveURL(/learn/); await fresh.settle(); await expect(onMap(page)).toBeVisible(); await context.setOffline(false)
})
