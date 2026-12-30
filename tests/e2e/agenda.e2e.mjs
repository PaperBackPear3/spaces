import { test, expect } from './hands.mjs'
import { alone, arrives, ended, leave, put, reopens } from './device.mjs'
import * as saved from './saved.mjs'
import * as served from './served.mjs'

// what to do and what is coming, from every space: a button that is always there, a panel, and the map that goes to the thing
const { doc, NAMES } = saved, L = { tag: '@layout' }
const knob = (page) => page.locator('#agenda'), panel = (page) => page.locator('#agendaList'), rows = (page) => page.locator('#agendaList .go > span'), row = (page, text) => page.locator('#agendaList li').filter({ hasText: text })
const everybody = (page) => panel(page).getByRole('button', { name: 'Di tutti' }), open = async (hands) => { await hands.tap(knob(hands.page)); await expect(panel(hands.page)).toBeVisible() }
const card = async (hands, id) => (await hands.state()).items.find((i) => i.id === id), kind = async (hands, type, where) => (await hands.state()).items.find((i) => i.type === type && i.in === where)
const day = (n = 0) => { const d = new Date(); d.setHours(12); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
/** Lines on a card: words, in how many days, and what else. */
const lines = (...l) => Object.fromEntries(l.flatMap(([text, n, more = {}], i) => [[`line_l${i}`, text], [`order_l${i}`, i], ...(n === undefined ? [] : [[`day_l${i}`, day(n)]]), ...Object.entries(more).map(([k, v]) => [`${k}_l${i}`, v])]))
const at = { x: 0, y: 0, w: 0.4 }
/** A map with those spaces: name, what is in it, and what is written of it on my map. */
const map = (...l) => [doc('map', { me: { type: 'me', who: 'test' }, ...Object.fromEntries(l.map(([n, , place = {}], i) => [n, { type: 'place', x: (i % 3) * 320, y: Math.floor(i / 3) * 320, r: 140, ...place }])), ...l.reduce((o, [, , , more]) => ({ ...o, ...more }), {}) }), ...l.map(([n, things]) => doc(n, { [n]: { type: 'space', name: n, color: '#b3def5' }, ...things }))]
/** A tap on a row, wherever it is in the list. */
const goTo = async (hands, text) => { const r = row(hands.page, text).locator('.go'); await r.evaluate((e) => e.scrollIntoView({ block: 'center' })); await hands.tap(r) }
/** The day is open, with that line in it, and the card is whole in what is left of the screen. */
async function read(hands, find, text) {
  const sheet = hands.page.locator('#lines'); await expect(sheet.locator('li .words').filter({ hasText: text })).toBeVisible(); await hands.settle(); const c = await find(), b = await sheet.boundingBox(), v = hands.page.viewportSize()
  expect(c.y + c.h / 2 <= b.y || c.x + c.w / 2 <= b.x, 'not under the sheet').toBe(true); expect(c.x - c.w / 2).toBeGreaterThanOrEqual(0); expect(c.x + c.w / 2).toBeLessThanOrEqual(v.width); expect(c.y - c.h / 2).toBeGreaterThanOrEqual(0); expect(c.w).toBeGreaterThan(180)
}
/** It is there, whole, near the middle and big enough to be read. */
async function reached(hands, find, where) {
  await expect.poll(async () => (await hands.state()).here).toBe(where); const c = await find(), v = hands.page.viewportSize()
  expect(Math.abs(c.x - v.width / 2)).toBeLessThan(3); expect(Math.abs(c.y - v.height / 2)).toBeLessThan(3); expect(c.w).toBeGreaterThan(280); expect(c.w).toBeLessThanOrEqual(v.width); expect(c.h).toBeLessThanOrEqual(v.height)
}

test('agenda: the button is there when there is something, with how much is for today', async ({ hands, page }) => {
  await expect(knob(page)).toHaveAccessibleName('Agenda: 3 da fare entro oggi'); await expect(knob(page).locator('b')).toHaveText('3')
  await hands.enter('Vacanza / Dove dormire'); await expect(knob(page)).toBeVisible()
})
test('agenda: left open for a night, it knows it is another day', async ({ hands, page }) => {
  await expect(knob(page).locator('b')).toHaveText('3'); await hands.settle()
  // Farina is for tomorrow
  await page.evaluate(() => { const D = Date, day = 864e5; window.Date = class extends D { constructor(...a) { if (a.length) super(...a); else super(D.now() + day) } static now() { return D.now() + day } }; document.dispatchEvent(new Event('visibilitychange')) })
  await expect(knob(page).locator('b')).toHaveText('4')
})
saved.test('agenda: on a map with nothing to do there is no button', async ({ visit, page }) => {
  const hands = await visit(map(['Uno', { n: { type: 'note', parent: 'Uno', text: 'una nota', ...at } }])); await hands.tap(await hands.space('Uno')); await expect.poll(() => hands.thing('una nota')).toBeDefined(); await expect(knob(page)).toBeHidden()
  // it comes with the first thing to do, and goes away with the last
  await hands.tap(hands.button('Aggiungi')); await hands.tap(hands.button('Da fare')); await expect(page.locator('#lines .row input')).toBeFocused(); await page.keyboard.type('Pane'); await page.keyboard.press('Enter'); await page.keyboard.press('Escape'); await expect(knob(page)).toBeVisible(); await expect(knob(page)).toHaveAccessibleName('Agenda'); await expect(knob(page).locator('b')).toBeHidden()
})

test('agenda: late, today, the next days, and what has no day', async ({ hands, page }) => {
  await open(hands); await hands.tap(everybody(page)); hands.within(2)
  await expect(panel(page).locator('h3')).toHaveText(['In ritardo', 'Oggi', 'Prossimi giorni', 'Senza giorno'])
  await expect(rows(page)).toHaveText(['Rileggere il finale', 'Pagare la caparra della casetta', 'Trovare un titolo', 'Farina', 'Mascarpone', 'Traghetto alle 9', 'Cena sul terrazzo', 'Farlo leggere a qualcuno', 'Tocca a te: Forza 4'])
  await expect(row(page, 'Mascarpone').locator('small')).toContainText('Ricette')
})

test('agenda: mine first, and those of everybody with one tap', async ({ hands, page }) => {
  await open(hands); hands.within(1); await expect(rows(page)).toHaveText(['Rileggere il finale', 'Pagare la caparra della casetta', 'Trovare un titolo', 'Farina', 'Traghetto alle 9', 'Cena sul terrazzo', 'Farlo leggere a qualcuno', 'Tocca a te: Forza 4'])
  await expect(everybody(page)).toHaveAttribute('aria-pressed', 'false'); await hands.tap(everybody(page)); await expect(everybody(page)).toHaveAttribute('aria-pressed', 'true')
  await expect(row(page, 'Mascarpone').getByRole('img')).toHaveAccessibleName('Marco'); await expect(row(page, 'Cena').getByRole('img')).toHaveCount(0); await expect(knob(page).locator('b'), 'the number is always about me').toHaveText('3')
})

test('agenda: ticked right there, and undone', async ({ hands, page }) => {
  await open(hands); const was = await rows(page).allTextContents(), box = page.getByRole('checkbox', { name: 'Pagare la caparra della casetta' }), done = async () => (await kind(hands, 'calendar', 'Vacanza')).o.done_l0 ?? null
  await hands.tap(box); hands.within(2); await expect(box).toBeChecked(); await expect(rows(page), 'nothing runs away from under the finger').toHaveText(was); await expect(knob(page).locator('b')).toHaveText('2'); expect(await done()).toBeTruthy()
  await hands.tap(box); await expect(box).not.toBeChecked(); expect(await done()).toBe(null); await hands.tap(box); await expect(box).toBeChecked()
  await hands.tap(hands.button('Annulla')); await expect(box).not.toBeChecked(); expect(await done()).toBe(null); await expect(panel(page)).toBeVisible()
  // the next time it is not there any more
  await hands.tap(box); await expect(box).toBeChecked(); await hands.tap(hands.button('Chiudi l\'agenda')); await open(hands); await expect(rows(page)).toHaveText(was.filter((t) => !t.startsWith('Pagare')))
  await expect(row(page, 'Traghetto').getByRole('checkbox'), 'a note has nothing to tick').toHaveCount(0)
})

test('agenda: a tap on a row goes to that thing @layout', async ({ hands, page }) => {
  await open(hands)
  // the colour just outside the card, from when the map has stopped: lit, and then as it was
  await page.evaluate(() => { const c = document.getElementById('map'), g = c.getContext('2d'), k = c.width / innerWidth; window.__seen = []; window.__watch = setInterval(() => { const s = window.spaces.state(), i = s.items.find((i) => i.type === 'todo' && i.in === 'La città nebbiosa'); if (s.moving || s.here !== 'La città nebbiosa' || !i) return; const l = [...g.getImageData(0, i.y * k, (i.x - i.w / 2) * k, 1).data]; window.__seen.push(l.filter((v, n) => n % 4 === 0 && v > 230 && l[n + 2] < 180).length) }, 60) })
  await goTo(hands, 'Rileggere il finale'); hands.within(2); await expect(panel(page)).toBeHidden(); await reached(hands, () => kind(hands, 'todo', 'La città nebbiosa'), 'La città nebbiosa')
  await expect.poll(() => page.evaluate(() => { const l = window.__seen; return l.some((n) => n > 1) && l.at(-1) === 0 }), { timeout: 8000 }).toBe(true); await page.evaluate(() => clearInterval(window.__watch))
  await expect(page.locator('#around'), 'it is only shown, not chosen').toBeHidden(); await hands.keyboardNeverOpened()
})

test('agenda: on a calendar the day opens too @layout', async ({ hands, page, hasTouch }) => {
  await open(hands); await goTo(hands, 'Traghetto'); hands.within(2); await read(hands, () => kind(hands, 'calendar', 'Vacanza'), 'Traghetto'); expect((await hands.state()).here).toBe('Vacanza'); if (hasTouch) await hands.keyboardNeverOpened()
  await page.keyboard.press('Escape'); await expect(page.locator('#lines')).toBeHidden(); expect((await hands.state()).here).toBe('Vacanza')
})

saved.test('agenda: a calendar turns to the right month, only here', async ({ visit, page }) => {
  const hands = await visit(map(['Uno', { c: { type: 'calendar', parent: 'Uno', ...lines(['Treno', 70]), ...at } }])), month = async () => (await card(hands, 'c')).text, name = (n) => new Intl.DateTimeFormat('it', { month: 'long', year: 'numeric' }).format(new Date(`${day(n)}T12:00`))
  await expect(knob(page)).toBeVisible(); await open(hands); await goTo(hands, 'Treno'); await read(hands, () => card(hands, 'c'), 'Treno'); await expect.poll(async () => (await month()).toLowerCase()).toContain(name(70))
  expect((await card(hands, 'c')).o.month, 'nobody else sees it turn').toBeUndefined()
  await page.reload(); await hands.settle(); await hands.tap(await hands.space('Uno')); await expect.poll(async () => ((await card(hands, 'c'))?.text ?? '').toLowerCase()).toContain(name(0))
})

test('agenda: from inside one space to inside another', async ({ hands, page }) => {
  await hands.enter('Vacanza / Dove dormire'); await open(hands); await goTo(hands, 'Farina'); hands.within(2); await reached(hands, () => kind(hands, 'todo', 'Ricette'), 'Ricette')
  await hands.tap(hands.button('Esci da Ricette')); expect((await hands.state()).here ?? '').toBe('')
})

test('agenda: a game that waits for me', async ({ hands, page }) => {
  await open(hands); await goTo(hands, 'Tocca a te'); await reached(hands, () => kind(hands, 'game', 'Cozzaglia'), 'Cozzaglia'); const g = await kind(hands, 'game', 'Cozzaglia')
  await hands.tap(g); await hands.tap(hands.button('Gioca')); await hands.tap({ x: g.x, y: g.y }); await expect.poll(async () => (await kind(hands, 'game', 'Cozzaglia')).o.m0_1).toBeDefined()
  await open(hands); await expect(row(page, 'Tocca a te')).toHaveCount(0)
})

saved.test('agenda: the closed spaces are known without reading them', async ({ visit, page }) => {
  const spaces = ['Uno', 'Due', 'Tre', ...NAMES.slice(3)].map((n, i) => [n, i > 2 ? {} : { [`t${i}`]: { type: 'todo', parent: n, ...lines([`cosa ${n}`, i]), ...at } }]), hands = await visit(map(...spaces), 1), kept = () => page.evaluate(() => localStorage.getItem('spaces.outside') ?? '')
  await expect.poll(async () => ['Uno', 'Due', 'Tre'].every(((k) => (n) => k.includes(`cosa ${n}`))(await kept()))).toBe(true)
  await page.reload(); await hands.settle(); await expect(knob(page).locator('b')).toHaveText('1'); await page.waitForTimeout(2600); expect((await hands.state()).read, 'nor a while later').toEqual(['map'])
  // and the button does not come after the map: it is there with it
  await page.addInitScript(() => { const see = () => { const c = document.getElementById('map'), k = document.getElementById('agenda'); if (window.spaces && c && k) window.__first ??= !k.hidden; else requestAnimationFrame(see) }; see() }); await page.reload(); await hands.settle(); expect(await page.evaluate(() => window.__first)).toBe(true)
  // looking at them reads them, and there is nothing to wait for
  await open(hands); await expect(rows(page)).toHaveText(['cosa Uno', 'cosa Due', 'cosa Tre']); await hands.tap(page.getByRole('checkbox', { name: 'cosa Tre' })); await expect(page.getByRole('checkbox', { name: 'cosa Tre' })).toBeChecked()
  await page.evaluate(() => window.spaces.flush()); await expect.poll(async () => (await kept()).includes('cosa Tre')).toBe(false)
})
saved.test('agenda: a space never listed is read once, when nothing moves', async ({ visit, page }) => {
  const hands = await visit(map(['Uno', { t: { type: 'todo', parent: 'Uno', ...lines(['cosa', 0]), ...at } }])); await expect(knob(page).locator('b')).toHaveText('1')
  await page.evaluate(() => localStorage.removeItem('spaces.outside')); await page.reload(); await hands.settle(); await expect(knob(page).locator('b')).toHaveText('1', { timeout: 8000 })
})

saved.test('agenda: what is there and what is not', async ({ visit, page }) => {
  await page.route((u) => u.hostname !== '127.0.0.1', (r) => r.abort())
  const one = (parent, text, more) => ({ type: 'todo', parent, ...lines([text, 0]), ...at, ...more })
  const hands = await visit(map(
    ['Mio', { a: one('Mio', 'mia'), b: one('Mio', 'buttata', { _deleted: true }), lock: { type: 'todo', key: 'chiave-segreta', ...lines(['chiave-segreta', 0]) }, sotto: { type: 'space', parent: 'Mio', name: 'Sotto', x: 0.5, y: 0.5, r: 0.2, _deleted: true }, c: one('sotto', 'in uno spazio buttato') }, {}, { d: one('dump', 'nel dump'), e: one('map', 'sulla mappa', { x: 0, y: -260, w: 90 }) }],
    ['Lasciato', { f: one('Lasciato', 'di prima') }, { _deleted: true }], ['Guardato', { g: one('Guardato', 'da guardare') }, { watch: 'somebody-s-link' }],
  ))
  await expect(knob(page).locator('b')).toHaveText('2'); await open(hands); await expect(rows(page)).toHaveText(['sulla mappa', 'mia']); await expect(row(page, 'sulla mappa').locator('small')).toHaveText('La mia mappa')
  await hands.tap(everybody(page)); await expect(rows(page)).toHaveText(['sulla mappa', 'mia', 'da guardare']); await expect(page.getByRole('checkbox', { name: 'da guardare' })).toBeDisabled()
  expect(await page.evaluate(() => JSON.stringify({ ...localStorage })), 'a key is not kept aside').not.toContain('chiave-segreta')
})

saved.test('agenda: what others have written is only words', async ({ visit, page }) => {
  const bad = '<img src=x onerror="window.__bad=1"><b>grassetto</b>', hands = await visit(map([bad.slice(0, 40), { t: { type: 'todo', parent: bad.slice(0, 40), ...lines([bad, 0], ['x'.repeat(5000), 0], ...Array.from({ length: 300 }, (_, i) => [`riga ${i}`])), ...at } }]))
  await expect(knob(page).locator('b')).toHaveText('2'); await open(hands); await expect(rows(page).first()).toHaveText(bad); expect(await panel(page).locator('img, b').count()).toBe(0); expect(await page.evaluate(() => window.__bad)).toBeUndefined()
  const b = await panel(page).boundingBox(), r = await row(page, 'xxxx').boundingBox(); expect(r.x + r.width).toBeLessThanOrEqual(b.x + b.width); expect(r.height).toBeLessThan(100)
  // the first ones, and the others when one asks for them
  expect(await rows(page).count()).toBe(60); const more = panel(page).getByRole('button', { name: 'Mostra tutti (302)' }); await more.scrollIntoViewIfNeeded(); await hands.tap(more); await expect(rows(page)).toHaveCount(302)
})

served.test('agenda: who comes next never sees what was of somebody else', async ({ person, baseURL }) => {
  served.test.setTimeout(90_000)
  const who = await alone(person, baseURL), page = who.page, ORTO = 'ab12cd34ef56a7b8c9d0', { connect, openSettings, sync } = served, seen = () => page.evaluate(() => sessionStorage.getItem('seen')), forget = () => page.evaluate(() => sessionStorage.removeItem('seen')), kept = () => page.evaluate(() => localStorage.getItem('spaces.outside') ?? '')
  const annas = [doc('map', { me: { type: 'me', name: 'Anna', color: '#b3def5' }, [ORTO]: { type: 'place', x: 0, y: 0, r: 140 }, m: { type: 'todo', parent: 'map', ...lines(['potare', 0]), x: 0, y: -260, w: 90 } }), doc(ORTO, { [ORTO]: { type: 'space', name: 'Orto', color: '#b4e6d0' }, t: { type: 'todo', parent: ORTO, ...lines(['seminare', 0]), ...at } })]
  await put(who, annas); await connect(who); await expect(knob(page).locator('b')).toHaveText('2'); await sync(who); expect(await kept()).toContain('seminare')
  // from the first frame of every page that opens from now on
  await page.addInitScript(() => { const see = () => { const k = document.getElementById('agenda'), l = document.getElementById('agendaList'); if (k && window.spaces && (!k.hidden || l.textContent.trim())) sessionStorage.setItem('seen', 'yes'); requestAnimationFrame(see) }; see() })
  await openSettings(who); await leave(who); expect(await kept()).not.toMatch(/seminare|potare|Orto/); await page.waitForTimeout(300); expect(await seen(), 'after signing out').toBe(null)
  who.who.user = 'bea'; await connect(who); await sync(who); expect(await seen(), 'and for who signs in').toBe(null)
  await openSettings(who); await leave(who); who.who.user = 'anna'; await connect(who); await expect(knob(page).locator('b')).toHaveText('2'); await sync(who); expect(await kept()).toContain('seminare')
  // without anybody signing out: up to the moment the page opens again it is still Anna's
  await ended(who); await page.evaluate(() => addEventListener('pagehide', () => sessionStorage.removeItem('seen'))); await reopens(who, () => arrives(who, 'carlo')); await sync(who); await page.waitForTimeout(300); expect(await seen(), 'nor when nobody has signed out').toBe(null); expect(await kept()).not.toMatch(/seminare|potare/)
  // the browser has thrown away the documents, and not this
  await page.goto('/licenses.txt'); await page.evaluate(() => localStorage.setItem('spaces.outside', JSON.stringify({ map: [{ card: 'm', in: 'map', name: '', color: '#ffffff', it: { id: 'l0', text: 'potare', todo: true } }] }))); await forget()
  await page.evaluate(() => new Promise((ok) => { const r = indexedDB.open('spaces'); r.onsuccess = () => { const t = r.result.transaction('docs', 'readwrite'); t.objectStore('docs').clear(); t.oncomplete = () => { r.result.close(); ok() } } })); await page.route('https://www.googleapis.com/**', (r) => r.abort())
  await page.goto('/'); await who.settle(); await page.waitForTimeout(300); expect(await seen(), 'nor what is left without its documents').toBe(null)
})

test('agenda: with several panes open', async ({ hands, page }) => {
  const pane = async () => (await page.evaluate(() => window.spaces.panes())).find((p) => p.on)
  for (const n of ['Vacanza', 'Idee di Natale']) { await hands.hold(await hands.space(n)); await hands.tap(page.locator('#around').getByRole('button', { name: 'Fissa' })) } await page.waitForTimeout(700); await hands.settle()
  await hands.tap((await page.evaluate(() => window.spaces.many())).all); await expect.poll(() => page.evaluate(() => window.spaces.panes().length)).toBe(3)
  await open(hands); await goTo(hands, 'Traghetto'); await expect.poll(async () => (await pane()).place).toBe('Vacanza'); await hands.settle()
  await expect.poll(async () => { const p = await pane(), c = p.items.find((i) => i.type === 'calendar'); return !!c && c.x - c.w / 2 >= p.box.x - 1 && c.x + c.w / 2 <= p.box.x + p.box.w + 1 && c.y - c.h / 2 >= p.box.y - 1 && c.y + c.h / 2 <= p.box.y + p.box.h + 1 && c.w > p.box.w * 0.4 }).toBe(true)
})

test('agenda: three ways out', async ({ hands, page }) => {
  const shut = async () => { await expect(panel(page)).toBeHidden(); await expect(knob(page)).toHaveAttribute('aria-expanded', 'false'); expect((await hands.state()).here ?? '').toBe('') }
  await open(hands); await hands.tap(hands.button('Chiudi l\'agenda')); await shut(); await open(hands); await page.keyboard.press('Escape'); await shut(); await open(hands); await hands.tap(knob(page)); await shut()
  await open(hands); await hands.tap({ x: 60, y: page.viewportSize().height - 130 }); await shut()
})

test('agenda: with the keyboard', async ({ hands, page }) => {
  await expect(knob(page)).toBeVisible(); await knob(page).focus(); await page.keyboard.press('Enter'); await expect(panel(page)).toBeFocused(); await expect(panel(page)).toHaveAccessibleName('Agenda'); await page.keyboard.press('Tab'); await expect(everybody(page)).toBeFocused(); await page.keyboard.press('Enter'); await expect(everybody(page)).toHaveAttribute('aria-pressed', 'true'); await expect(everybody(page)).toBeFocused()
  await page.keyboard.press('Tab'); await page.keyboard.press('Tab'); const first = page.getByRole('checkbox', { name: 'Rileggere il finale' }); await expect(first).toBeFocused(); await page.keyboard.press('Space'); await expect(first).toBeChecked(); await expect(first, 'the keyboard stays where it was').toBeFocused()
  await page.keyboard.press('Escape'); await expect(panel(page)).toBeHidden(); await expect(knob(page)).toBeFocused()
  await page.keyboard.press('Enter'); await row(page, 'Farina').locator('.go').focus(); await page.keyboard.press('Enter'); await expect.poll(async () => (await hands.state()).here).toBe('Ricette')
})

test('agenda: it fits every screen @layout', async ({ hands, page }) => {
  const v = page.viewportSize(), over = (a, b) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height, others = page.locator('#bar button:visible, #dock button:visible, #name:visible, #here:visible')
  await expect(knob(page)).toBeVisible()
  for (const where of [null, 'Vacanza']) { if (where) await hands.enter(where); const k = await knob(page).boundingBox(); expect(Math.min(k.width, k.height)).toBeGreaterThanOrEqual(44); expect(k.x + k.width).toBeLessThanOrEqual(v.width); for (const b of await others.all()) expect(over(k, await b.boundingBox()), await b.evaluate((e) => e.id)).toBe(false) }
  await open(hands); await hands.tap(everybody(page)); const p = await panel(page).boundingBox(); expect(p.x).toBeGreaterThanOrEqual(0); expect(p.x + p.width).toBeLessThanOrEqual(v.width); expect(p.y + p.height).toBeLessThanOrEqual(v.height); expect(p.height, 'the map is still there').toBeLessThan(v.height * 0.6)
  for (const b of await panel(page).locator('button:visible').all()) { const q = await b.boundingBox(); expect(q.height).toBeGreaterThanOrEqual(44); expect(q.width).toBeGreaterThanOrEqual(44) }
  for (const b of await page.locator('#dock button:visible, #me').all()) expect(over(p, await b.boundingBox())).toBe(false)
})
