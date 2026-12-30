import { test, expect } from './hands.mjs'

const last = async (hands, type) => { const s = await hands.state(); return s.items.filter((i) => i.type === type && i.in === s.here).at(-1) }
/** The middle of a day of the month one is in. */
const day = async (hands, d) => { const c = await last(hands, 'calendar'), now = new Date(), i = d - 1 + ((new Date(now.getFullYear(), now.getMonth(), 1).getDay() + 6) % 7); return { x: c.x - c.w / 2 + c.w * (0.04 + ((i % 7 + 0.5) * 0.92) / 7), y: c.y - c.h / 2 + c.w * (0.225 + (Math.floor(i / 7) + 0.5) * 0.125) } }
const name = (d) => { const n = new Date(); return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}` }
const sheet = (page) => page.locator('#lines'), field = (page) => page.locator('#lines .row input'), rows = (page) => page.locator('#lines li .words')
const lines = ({ o }) => Object.keys(o).filter((k) => k.startsWith('line_')).map((k) => { const id = k.slice(5); return { text: o[k], day: o[`day_${id}`], todo: o[`todo_${id}`], done: o[`done_${id}`], order: o[`order_${id}`] } }).sort((a, b) => a.order - b.order)
const marks = ({ o }) => Object.entries(o).filter(([k, v]) => k.startsWith('d_') && v === true).map(([k]) => k)
/** A calendar big enough to be touched, in a space where one is alone. */
const calendar = async (hands) => { await hands.enter('Idee di Natale'); await hands.tap(hands.button('Aggiungi')); await hands.tap(hands.button('Calendario')); await expect.poll(async () => (await last(hands, 'calendar'))?.text ?? '').toContain('Calendario'); hands.count = 0 }
const open = async (hands, d) => { await expect(async () => { await hands.tap(await day(hands, d)); await expect(sheet(hands.page)).toBeVisible({ timeout: 500 }) }).toPass({ timeout: 5000 }) }
const write = async (page, ...l) => { for (const t of l) { await page.keyboard.type(t); await page.keyboard.press('Enter') } }

test('days: one tap opens a day, and the keyboard waits', async ({ hands, page, hasTouch }) => {
  await calendar(hands); await open(hands, 12); hands.within(1); await expect(sheet(page).locator('h2')).toContainText('12')
  expect(marks(await last(hands, 'calendar')), 'opening it says nothing for me').toEqual([])
  if (hasTouch) await hands.keyboardNeverOpened(); else await expect(field(page), 'with a mouse one writes at once').toBeFocused()
})

test('days: written, Enter, and the next one', async ({ hands, page }) => {
  await calendar(hands); await open(hands, 12); await hands.tap(field(page)); await write(page, 'Treno alle 9', 'Cena da Bea'); await expect(rows(page)).toHaveText(['Treno alle 9', 'Cena da Bea']); await expect(field(page)).toHaveValue('')
  expect(lines(await last(hands, 'calendar')).map((l) => [l.text, l.day])).toEqual([['Treno alle 9', name(12)], ['Cena da Bea', name(12)]])
  await hands.tap(hands.button('Annulla')); await expect(rows(page), 'one step is one line, and not a letter').toHaveText(['Treno alle 9'])
  // half written, and one goes away: it is there all the same
  await hands.tap(field(page)); await page.keyboard.type('Valigia'); await hands.tap(sheet(page).getByRole('button', { name: 'Fatto' })); await expect(sheet(page)).toBeHidden(); await hands.keyboardClosed()
  expect(lines(await last(hands, 'calendar')).map((l) => l.text)).toEqual(['Treno alle 9', 'Valigia'])
})

test('days: a note, or something to do', async ({ hands, page }) => {
  await calendar(hands); await open(hands, 12); await hands.tap(field(page)); await write(page, 'Compleanno di Bea'); await expect(page.getByRole('checkbox')).toHaveCount(0)
  await hands.tap(sheet(page).getByRole('button', { name: 'Da fare' })); await write(page, 'Comprare la torta'); await expect(page.getByRole('checkbox')).toHaveCount(1)
  await hands.tap(page.getByRole('checkbox', { name: 'Comprare la torta' })); await expect(page.getByRole('checkbox')).toBeChecked()
  expect(lines(await last(hands, 'calendar')).map((l) => [l.todo, !!l.done])).toEqual([[false, false], [true, true]])
})

test('days: my mark is inside the day, and those already there count', async ({ hands, page }) => {
  await calendar(hands); await open(hands, 12); const me = sheet(page).getByRole('button', { name: 'Ci sono', exact: true }); await expect(me).toHaveAttribute('aria-pressed', 'false')
  await hands.tap(me); hands.within(2); await expect(me).toHaveAttribute('aria-pressed', 'true'); expect(marks(await last(hands, 'calendar')).map((k) => k.slice(2, 12))).toEqual([name(12)]); expect((await last(hands, 'calendar')).text).toContain('una persona il giorno 12')
  await hands.tap(me); await expect(me).toHaveAttribute('aria-pressed', 'false'); expect(marks(await last(hands, 'calendar'))).toEqual([])
})

test('days: from one day to another, and out', async ({ hands, page }) => {
  await calendar(hands); await open(hands, 5); hands.count = 0; await hands.tap(await day(hands, 6)); hands.within(1); await expect(sheet(page).locator('h2')).toContainText('6')
  await page.keyboard.press('Escape'); await expect(sheet(page)).toBeHidden(); expect((await hands.state()).here, 'one step, not two').toBe('Idee di Natale')
  await open(hands, 7); await hands.tap(await hands.emptySpot()); await expect(sheet(page)).toBeHidden(); await expect(page.locator('#dock')).toBeVisible()
})

test('to do: two taps and you write', async ({ hands, page }) => {
  await hands.enter('Idee di Natale'); await hands.tap(hands.button('Aggiungi')); await hands.tap(hands.button('Da fare')); hands.within(2); await expect(field(page)).toBeFocused()
  await write(page, 'Pane', 'Latte', 'Uova'); await expect(rows(page)).toHaveText(['Pane', 'Latte', 'Uova']); expect(lines(await last(hands, 'todo')).map((l) => l.text), 'however fast one writes').toEqual(['Pane', 'Latte', 'Uova'])
  expect((await last(hands, 'todo')).text).toBe('Da fare, 3 da fare: Pane, Latte, Uova')
})

test('to do: one tap ticks it, and it goes to the bottom', async ({ hands, page }) => {
  await hands.enter('Idee di Natale'); await hands.tap(hands.button('Aggiungi')); await hands.tap(hands.button('Da fare')); await write(page, 'Pane', 'Latte'); await page.keyboard.press('Escape'); await hands.settle()
  const first = async () => { const t = await last(hands, 'todo'); return { x: t.x - t.w * 0.385, y: t.y - t.h / 2 + t.w * 0.26 } }
  hands.count = 0; await hands.tap(await first()); hands.within(1); expect((await last(hands, 'todo')).text).toBe('Da fare, 1 da fare: Latte'); await expect(page.locator('#around')).toBeHidden()
  // the words are what one picks it up with, as everything else
  const t = await last(hands, 'todo'); await hands.tap({ x: t.x, y: t.y - t.h / 2 + t.w * 0.1 }); await expect(page.locator('#around button')).toHaveText(['Scrivi', 'Copia', 'Modifica', 'Elimina'])
  await hands.tap(hands.button('Scrivi')); await expect(rows(page)).toHaveText(['Latte', 'Pane']); await expect(page.locator('#lines li').last()).toHaveClass('done')
  await hands.tap(page.getByRole('checkbox', { name: 'Pane' })); await expect(rows(page)).toHaveText(['Pane', 'Latte'])
})

test('days: the sheet leaves the calendar in sight @layout', async ({ hands, page }) => {
  await calendar(hands); await open(hands, 12); await hands.tap(field(page)); await write(page, 'Uno', 'Due', 'Tre'); await hands.settle()
  const b = await sheet(page).boundingBox(), c = await last(hands, 'calendar'), v = page.viewportSize(); expect(b.x).toBeGreaterThanOrEqual(0); expect(b.x + b.width).toBeLessThanOrEqual(v.width); expect(b.y + b.height).toBeLessThanOrEqual(v.height)
  expect(c.y + c.h / 2 <= b.y + 1 || c.x + c.w / 2 <= b.x + 1, 'one is not over the other').toBe(true); expect(c.y - c.h / 2).toBeGreaterThanOrEqual(0)
  for (const k of await sheet(page).locator('button:visible, input:visible').all()) { const q = await k.boundingBox(); expect(q.height).toBeGreaterThanOrEqual(44); expect(q.width).toBeGreaterThanOrEqual(44) }
})

/* ---------- a line, opened ---------- */
const row = (page, text) => sheet(page).locator('li').filter({ hasText: text }), opened = (page) => page.locator('#lines li.open'), chip = (page, name) => opened(page).getByRole('button', { name, exact: true })
const day0 = (n = 0) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
/** A list in a space where one is alone, or in one with others. */
const list = async (hands, l, space = 'Idee di Natale') => { await hands.enter(space); await hands.tap(hands.button('Aggiungi')); await hands.tap(hands.button('Da fare')); await expect(field(hands.page)).toBeFocused(); await write(hands.page, ...l); await expect(rows(hands.page)).toHaveText(l); hands.count = 0 }
const show = (l) => l.evaluate((e) => e.scrollIntoView({ block: 'center' }))

test('to do: a line is changed, or taken away', async ({ hands, page, hasTouch }) => {
  await list(hands, ['Pane', 'Latte', 'Uova']); await field(page).blur(); const was = await page.evaluate(() => window.__keyboard)
  await hands.tap(row(page, 'Latte').locator('.words')); const words = opened(page).locator('input'); await expect(words).toHaveValue('Latte')
  if (hasTouch) { expect(await page.evaluate(() => window.__keyboard), 'the keyboard waits: one may want only its day').toBe(was); await hands.tap(words) } else await expect(words).toBeFocused()
  await page.keyboard.press('End'); await page.keyboard.type(' fresco'); await page.keyboard.press('Enter'); await expect(rows(page)).toHaveText(['Pane', 'Latte fresco', 'Uova']); await hands.keyboardClosed()
  await hands.tap(hands.button('Annulla')); await expect(rows(page), 'all that was written is one step').toHaveText(['Pane', 'Latte', 'Uova'])
  hands.count = 0; await hands.tap(row(page, 'Latte').locator('.words')); await hands.tap(chip(page, 'Elimina')); hands.within(2); await expect(rows(page)).toHaveText(['Pane', 'Uova'])
  await hands.tap(hands.button('Annulla')); await expect(rows(page)).toHaveText(['Pane', 'Latte', 'Uova'])
  // left without words, it was not wanted
  await hands.tap(row(page, 'Uova').locator('.words')); await opened(page).locator('input').fill(''); await page.keyboard.press('Enter'); await expect(rows(page)).toHaveText(['Pane', 'Latte'])
})

test('to do: put in order by dragging', async ({ hands, page }) => {
  await list(hands, ['Pane', 'Latte', 'Uova']); const at = async (t) => { const b = await row(page, t).boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 } }
  const [a, c] = [await at('Pane'), await at('Uova')]; await hands.drag(a, [{ x: c.x, y: c.y + 8 }]); await expect(rows(page)).toHaveText(['Latte', 'Uova', 'Pane']); hands.within(1); await expect(opened(page), 'it was carried, not opened').toHaveCount(0)
  expect(lines(await last(hands, 'todo')).map((l) => l.text)).toEqual(['Latte', 'Uova', 'Pane'])
  await hands.tap(hands.button('Annulla')); await expect(rows(page)).toHaveText(['Pane', 'Latte', 'Uova'])
  await row(page, 'Uova').locator('.words').focus(); await page.keyboard.press('Alt+ArrowUp'); await expect(rows(page)).toHaveText(['Pane', 'Uova', 'Latte']); await page.keyboard.press('Alt+ArrowUp'); await expect(rows(page), 'and again, without looking for it').toHaveText(['Uova', 'Pane', 'Latte'])
})

test('to do: a line gets a day', async ({ hands, page }) => {
  await list(hands, ['Bollette']); const day = async () => lines(await last(hands, 'todo'))[0].day ?? null
  await hands.tap(rows(page).first()); await hands.tap(chip(page, 'Domani')); hands.within(2); expect(await day()).toBe(day0(1)); await expect(chip(page, 'Domani')).toHaveAttribute('aria-pressed', 'true')
  await hands.tap(chip(page, 'Oggi')); expect(await day()).toBe(day0()); await hands.tap(chip(page, 'Togli il giorno')); expect(await day()).toBe(null); await expect(chip(page, 'Togli il giorno')).toHaveCount(0)
  // any other day, in the same sheet
  hands.count = 0; await hands.tap(chip(page, 'Un altro giorno')); await expect(field(page)).toBeHidden(); await hands.tap(chip(page, 'Mese dopo')); await hands.tap(opened(page).locator('.grid button').nth(9)); hands.within(3)
  const n = new Date(); n.setDate(1); n.setMonth(n.getMonth() + 1); expect(await day()).toBe(`${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-10`); await expect(field(page)).toBeVisible()
  // the way back is one step at a time
  await hands.tap(opened(page).getByRole('button', { name: /^Un altro giorno/ })); await page.keyboard.press('Escape'); await expect(field(page)).toBeVisible(); await expect(opened(page)).toHaveCount(1); await page.keyboard.press('Escape'); await expect(opened(page)).toHaveCount(0); await expect(sheet(page)).toBeVisible()
  // where one is alone, there is nobody to choose
  await hands.tap(rows(page).first()); await expect(opened(page).locator('.people')).toHaveCount(0); await expect(sheet(page).locator('.me')).toHaveCount(0)
})

test('days: a line of a list is on its day, and a tick is one', async ({ hands, page }) => {
  await list(hands, ['Bollette']); await hands.tap(rows(page).first()); await hands.tap(chip(page, 'Oggi')); await page.keyboard.press('Escape'); await page.keyboard.press('Escape'); await expect(sheet(page)).toBeHidden()
  await hands.tap(hands.button('Aggiungi')); await hands.tap(hands.button('Calendario')); await expect.poll(async () => (await last(hands, 'calendar'))?.text ?? '').toContain('Calendario'); await open(hands, new Date().getDate())
  await expect(rows(page)).toHaveText(['Bollette']); await hands.tap(page.getByRole('checkbox', { name: 'Bollette' })); await expect(page.getByRole('checkbox')).toBeChecked()
  expect(lines(await last(hands, 'todo'))[0].done, 'ticked where it was written').toBeTruthy(); expect(lines(await last(hands, 'calendar')), 'and not copied here').toEqual([])
  await page.keyboard.press('Escape'); expect((await last(hands, 'todo')).text).toBe('Da fare, niente da fare')
})

test('days: moved to another day, and never left without one', async ({ hands, page }) => {
  await calendar(hands); await open(hands, 12); await hands.tap(field(page)); await write(page, 'Treno'); await hands.tap(rows(page).first()); await expect(chip(page, 'Togli il giorno'), 'without a day it would be nowhere').toHaveCount(0)
  await hands.tap(opened(page).getByRole('button', { name: /^Un altro giorno/ })); await hands.tap(opened(page).locator('.grid button').nth(12)); await expect(rows(page)).toHaveCount(0); expect(lines(await last(hands, 'calendar'))[0].day).toBe(name(13))
  await page.keyboard.press('Escape'); await open(hands, 13); await expect(rows(page)).toHaveText(['Treno'])
  await hands.tap(rows(page).first()); await hands.tap(chip(page, 'Da fare')); expect(lines(await last(hands, 'calendar'))[0].todo, 'and what was a note becomes something to do').toBe(true)
})

test('days: late is seen, and only until it is done', async ({ hands, page }) => {
  await list(hands, ['Bollette', 'Pane']); await hands.tap(rows(page).first()); await hands.tap(chip(page, 'Un altro giorno')); await hands.tap(chip(page, 'Mese prima')); await hands.tap(opened(page).locator('.grid button').first()); await page.keyboard.press('Escape')
  await expect(row(page, 'Bollette').locator('.late')).toBeVisible(); await expect(row(page, 'Pane').locator('.late')).toHaveCount(0)
  await hands.tap(page.getByRole('checkbox', { name: 'Bollette' })); await expect(sheet(page).locator('.late')).toHaveCount(0)
})

test('days: who is on a line, me with one tap', async ({ hands, page }) => {
  await list(hands, ['Bollette', 'Pane'], 'Vacanza'); const who = async (t) => { const { o } = await last(hands, 'todo'), id = Object.keys(o).find((k) => o[k] === t).slice(5); return Object.keys(o).filter((k) => k.startsWith(`with_${id}_`) && o[k] === true).length }
  const me = page.getByRole('button', { name: 'Lo faccio io: Bollette' }); await expect(me).toHaveAttribute('aria-pressed', 'false'); await hands.tap(me); hands.within(1)
  await expect(me).toHaveAttribute('aria-pressed', 'true'); await expect(row(page, 'Bollette')).toHaveClass(/mine/); await expect(row(page, 'Pane')).not.toHaveClass(/mine/); expect(await who('Bollette')).toBe(1)
  // somebody else, from the people of the line
  hands.count = 0; await hands.tap(row(page, 'Pane').locator('.words')); await hands.tap(chip(page, 'Marco')); hands.within(2); await expect(chip(page, 'Marco')).toHaveAttribute('aria-pressed', 'true'); await expect(chip(page, 'Tu')).toHaveAttribute('aria-pressed', 'false'); expect(await who('Pane')).toBe(1)
  await hands.tap(hands.button('Annulla')); await expect(chip(page, 'Marco')).toHaveAttribute('aria-pressed', 'false'); await hands.tap(chip(page, 'Marco')); await page.keyboard.press('Escape'); await expect(row(page, 'Pane').getByRole('img', { name: 'Marco' })).toBeVisible()
  await hands.tap(me); await expect(me).toHaveAttribute('aria-pressed', 'false'); expect(await who('Bollette')).toBe(0)
})

const coversNothing = async ({ hands, page }) => {
  await hands.enter('Vacanza'); await hands.tap(hands.button('Aggiungi')); await hands.tap(hands.button('Da fare')); await write(page, 'Pane', 'Latte'); await page.keyboard.press('Escape'); await hands.settle()
  const s = await hands.state(), t = await last(hands, 'todo'), over = (i) => Math.abs(i.x - t.x) < (i.w + t.w) / 2 - 1 && Math.abs(i.y - t.y) < (i.h + t.h) / 2 - 1
  expect(s.items.filter((i) => i.id !== t.id && i.in === 'Vacanza' && over(i)).map((i) => i.text)).toEqual([])
  expect(s.spaces.filter((k) => k.path.startsWith('Vacanza / ') && Math.hypot(Math.max(0, Math.abs(k.x - t.x) - t.w / 2), Math.max(0, Math.abs(k.y - t.y) - t.h / 2)) < k.r - 1).map((k) => k.name), 'nor the edge of a space').toEqual([])
  const v = page.viewportSize(); expect(t.x).toBeGreaterThan(0); expect(t.x).toBeLessThan(v.width); expect(t.y).toBeGreaterThan(0); expect(t.y).toBeLessThan(v.height)
}
test('to do: a new card covers nothing', { tag: '@layout' }, coversNothing)
test.describe('a phone 412 wide', () => { test.use({ viewport: { width: 412, height: 839 } }); test('to do: a new card covers nothing, on a wider and lower phone', async ({ hands, page }) => { await coversNothing({ hands, page }) }) })

test('days: with the keyboard', async ({ hands, page }) => {
  await list(hands, ['Pane', 'Latte']); const at = () => page.evaluate(() => document.activeElement.getAttribute('aria-label') ?? document.activeElement.textContent)
  const go = async (name) => { for (let i = 0; i < 40 && await at() !== name; i++) await page.keyboard.press('Shift+Tab'); expect(await at()).toBe(name) }
  await page.getByRole('checkbox', { name: 'Pane' }).focus(); await page.keyboard.press('Space'); await expect(page.getByRole('checkbox', { name: 'Pane' })).toBeChecked(); expect(await at(), 'one goes on from there').toBe('Pane')
  await page.keyboard.press('Space'); await expect(page.getByRole('checkbox', { name: 'Pane' })).not.toBeChecked()
  await field(page).focus(); await go('Latte'); await page.keyboard.press('Enter'); await expect(opened(page)).toHaveCount(1); await opened(page).getByRole('button', { name: 'Oggi' }).focus(); await page.keyboard.press('Enter'); expect(lines(await last(hands, 'todo'))[1].day).toBe(day0())
  await page.keyboard.press('Escape'); await page.keyboard.press('Escape'); await expect(sheet(page)).toBeHidden()
})

test('days: an open line stays in the sheet @layout', async ({ hands, page }) => {
  await list(hands, ['Pane', 'Latte', 'Uova', 'Sale'], 'Vacanza'); await field(page).blur(); const l = row(page, 'Uova').locator('.words'); await show(l); await hands.tap(l); await page.waitForTimeout(300)
  const inside = async () => {
    const v = page.viewportSize(), b = await sheet(page).boundingBox(); expect(b.y).toBeGreaterThanOrEqual(0); expect(b.y + b.height).toBeLessThanOrEqual(v.height)
    for (const k of await opened(page).locator('button:visible, input:visible').all()) { const q = await k.boundingBox(); expect(q.height, await k.textContent()).toBeGreaterThanOrEqual(43.5); expect(q.width).toBeGreaterThanOrEqual(43.5) }
  }
  await inside(); await hands.tap(chip(page, 'Un altro giorno')); await inside(); const g = await opened(page).locator('.grid').boundingBox(), b = await sheet(page).boundingBox(); expect(g.y + g.height, 'the whole month').toBeLessThanOrEqual(b.y + b.height)
})

for (const look of ['Ritagli', 'Mattonelle', 'Quaderno']) test(`days: drawn in every look, and from outside (${look})`, async ({ hands, page }, info) => {
  await list(hands, ['Bollette', 'Pane', 'Latte'], 'Idee di Natale'); await hands.tap(rows(page).first()); await hands.tap(chip(page, 'Oggi')); await page.keyboard.press('Escape'); await hands.tap(page.getByRole('checkbox', { name: 'Pane' })); await page.keyboard.press('Escape')
  await hands.tap(page.locator('#exit')); await hands.tap(page.locator('#crayon')); await hands.tap(hands.button(look)); await hands.tap(page.locator('#crayon')); await page.screenshot({ path: info.outputPath('outside.png') })
  await hands.tap(await hands.space('Idee di Natale')); const t = await last(hands, 'todo'); expect(t.text).toBe('Da fare, 2 da fare: Bollette, Latte'); await page.screenshot({ path: info.outputPath('inside.png') })
  // the same taps, whatever it looks like
  await hands.tap(await emptyOf(hands, t)); await hands.tap(hands.button('Scrivi').first()); await expect(sheet(page)).toBeVisible(); await expect(rows(page)).toHaveText(['Bollette', 'Latte', 'Pane'])
})
/** Its title: there one picks it up. */
const emptyOf = async (hands, t) => ({ x: t.x, y: t.y - t.h / 2 + t.w * 0.1 })

test('to do: a full list says so, and loses nothing', async ({ fresh: hands, page }) => {
  const s = '000000001-0000-test', o = (v) => Object.fromEntries(Object.entries(v).map(([k, x]) => [k, [x, s]])), all = Object.assign({}, ...Array.from({ length: 1000 }, (_, i) => ({ [`line_a${i}`]: `riga ${i}`, [`order_a${i}`]: i })))
  const docs = [{ format: 1, id: 'map', objects: { s1: o({ type: 'place', x: 0, y: 0, r: 150 }) } }, { format: 1, id: 's1', objects: { s1: o({ type: 'space', name: 'Casa', color: '#ffb9b0' }), l1: o({ parent: 's1', type: 'todo', x: 0, y: 0, w: 0.5, ...all }) } }]
  await hands.tap(hands.button('Profilo e impostazioni')); const [chooser] = await Promise.all([page.waitForEvent('filechooser'), hands.tap(hands.button('Riprendi una copia'))]); await chooser.setFiles({ name: 'casa.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ app: 'spaces', format: 1, docs, files: [] })) })
  await expect.poll(async () => (await hands.state()).spaces.length).toBe(1); await expect(page.getByText('Copia ripresa')).toBeVisible(); await expect(page.locator('#settings')).toBeHidden(); await hands.enter('Casa'); await expect.poll(async () => (await last(hands, 'todo'))?.text ?? '').toContain('1000 da fare')
  await expect(async () => { await hands.tap(await emptyOf(hands, await last(hands, 'todo'))); await hands.tap(hands.button('Scrivi').first()); await expect(sheet(page)).toBeVisible({ timeout: 500 }) }).toPass({ timeout: 6000 })
  await hands.tap(field(page)); await page.keyboard.type('x'); await expect(page.locator('#toast')).toContainText('mille righe'); await expect(field(page)).toHaveValue(''); expect(lines(await last(hands, 'todo')).length).toBe(1000)
})

test('to do: in the dump it is the same list', async ({ hands, page }) => {
  await list(hands, ['Bollette', 'Pane']); await hands.tap(rows(page).first()); await hands.tap(chip(page, 'Oggi')); await page.keyboard.press('Escape'); await page.keyboard.press('Escape'); await hands.settle()
  const t = await last(hands, 'todo'), n = (await hands.state()).dump; await hands.drag(await emptyOf(hands, t), [page.locator('#toDump')]); await expect.poll(async () => (await hands.state()).dump).toBe(n + 1)
  await hands.tap(hands.button('Apri il dump')); await hands.tap(page.locator('#dumpAll')); await expect(page.locator('#dump').getByRole('button', { name: 'Da fare, 2 da fare: Bollette, Pane' })).toBeVisible()
})
