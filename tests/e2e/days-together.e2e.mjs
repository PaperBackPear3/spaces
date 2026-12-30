// Two people on the same days and the same lists: two browsers, one fake Drive.
import { expect, openLink, ownSpace, sync, test } from './people.mjs'

const last = async (who, type) => { const s = await who.state(); return s.items.filter((i) => i.type === type && i.in === s.here).at(-1) }
const sheet = (who) => who.page.locator('#lines'), field = (who) => who.page.locator('#lines .row input'), rows = (who) => who.page.locator('#lines li .words'), row = (who, t) => sheet(who).locator('li').filter({ hasText: t }), opened = (who) => who.page.locator('#lines li.open')
const write = async (who, ...l) => { await field(who).focus(); for (const t of l) { await who.page.keyboard.type(t); await who.page.keyboard.press('Enter') } }
/** Until each has what the other did. */
const both = (a, b, check) => expect(async () => { await sync(a); await sync(b); await sync(a); await check() }).toPass({ timeout: 15_000 })
/** Opens the sheet of the list, from the card. */
const openList = async (who) => { await expect.poll(async () => (await last(who, 'todo'))?.text ?? '').toContain('Da fare'); await expect(async () => { const t = await last(who, 'todo'); await who.tap({ x: t.x, y: t.y - t.h / 2 + t.w * 0.1 }); await who.tap(who.button('Scrivi').first()); await expect(sheet(who)).toBeVisible({ timeout: 500 }) }).toPass({ timeout: 8000 }) }
/** Anna has a list in her space, and Bea comes in. */
async function two(person, drive, l) {
  const anna = await ownSpace(person); await anna.tap(anna.button('Aggiungi')); await anna.tap(anna.button('Da fare')); await expect(field(anna)).toBeFocused(); await write(anna, ...l); await anna.page.keyboard.press('Escape'); await sync(anna)
  const hash = await openLink(anna); if (await anna.page.locator('#invite').isVisible()) await anna.page.keyboard.press('Escape'); expect((await anna.state()).here).toBe('Orto'); await sync(anna); drive.share([...drive.files.values()].find((f) => f.mimeType.includes('folder')).id, 'bea')
  const bea = await person('bea', hash.replace('#look=', '#invite=')); await bea.tap(bea.button('Entra')); await expect.poll(async () => (await bea.state()).here).toBe('Orto')
  await both(anna, bea, async () => { expect((await anna.space('Orto')).shared).toBe(true); expect((await bea.space('Orto')).shared).toBe(true) })
  return { anna, bea }
}

test('days: two people at once lose nothing', async ({ person, drive }) => {
  test.setTimeout(90_000)
  const { anna, bea } = await two(person, drive, ['Pane', 'Latte', 'Uova']); await openList(anna); await openList(bea)
  // both join the same line, before either knows of the other
  for (const who of [anna, bea]) await who.tap(who.page.getByRole('button', { name: 'Lo faccio io: Pane' }))
  // Anna gives one to Bea while Bea ticks it; she changes the day of another while Bea writes it; she moves one while Bea adds one
  await anna.tap(row(anna, 'Latte').locator('.words')); await anna.tap(opened(anna).getByRole('button', { name: 'BEA' })); await bea.tap(bea.page.getByRole('checkbox', { name: 'Latte' }))
  await anna.tap(row(anna, 'Uova').locator('.words')); await anna.tap(opened(anna).getByRole('button', { name: 'Domani' })); await anna.page.keyboard.press('Escape')
  await bea.tap(row(bea, 'Uova').locator('.words')); await bea.tap(opened(bea).locator('input')); await bea.page.keyboard.press('End'); await bea.page.keyboard.type(' fresche'); await bea.page.keyboard.press('Enter')
  await row(anna, 'Uova').locator('.words').focus(); await anna.page.keyboard.press('Alt+ArrowUp'); await write(bea, 'Sale')
  await both(anna, bea, async () => {
    for (const who of [anna, bea]) {
      expect(await rows(who).allTextContents()).toEqual(expect.arrayContaining(['Pane', 'Latte', 'Uova fresche', 'Sale'])); expect(await rows(who).count()).toBe(4)
      const { o } = await last(who, 'todo'), id = (t) => Object.keys(o).find((k) => o[k] === t).slice(5), on = (t) => Object.keys(o).filter((k) => k.startsWith(`with_${id(t)}_`) && o[k] === true).map((k) => k.slice(18)).sort()
      expect(on('Pane')).toEqual(['p-anna', 'p-bea']); expect(on('Latte')).toEqual(['p-bea']); expect(o[`done_${id('Latte')}`]).toBe('p-bea'); expect(o[`day_${id('Uova fresche')}`]).toMatch(/^\d{4}-/); expect(o[`order_${id('Uova fresche')}`]).toBeLessThan(o[`order_${id('Latte')}`])
    }
    expect(await rows(anna).allTextContents()).toEqual(await rows(bea).allTextContents())
  })
  // once all has settled: the same on both devices and on the storage, field by field
  const own = (o) => Object.fromEntries(Object.entries(o).filter(([k, v]) => /^(line|day|done|order|todo|with)_/.test(k) && v !== null)), a = await last(anna, 'todo'), b = await last(bea, 'todo')
  const there = [...drive.files.values()].filter((f) => f.appProperties.kind === 'doc').map((f) => JSON.parse(new TextDecoder().decode(f.content))).map((d) => d.objects?.[a.id]).find(Boolean)
  expect(own(a.o)).toEqual(own(b.o)); expect(own(Object.fromEntries(Object.entries(there).map(([k, [v]]) => [k, v])))).toEqual(own(a.o))
  // what Bea has ticked is told to Anna without words, and her own lines from the others
  await expect(row(anna, 'Latte').getByRole('img', { name: 'BEA' })).toBeVisible(); await expect(row(anna, 'Pane')).toHaveClass(/mine/); await expect(row(anna, 'Sale')).not.toHaveClass(/mine/)
})

test('days: one writes while the other changes the rest', async ({ person, drive }) => {
  test.setTimeout(90_000)
  const { anna, bea } = await two(person, drive, ['Pane', 'Latte']); await openList(anna); await openList(bea)
  await anna.tap(row(anna, 'Latte').locator('.words')); await anna.tap(opened(anna).locator('input')); await anna.page.keyboard.press('End'); await anna.page.keyboard.type(' di')
  await bea.tap(bea.page.getByRole('button', { name: 'Lo faccio io: Latte' })); await write(bea, 'Uova')
  await both(anna, bea, async () => { expect(await rows(anna).allTextContents()).toContain('Uova') })
  await expect(opened(anna).locator('input'), 'what one is writing in stays under the fingers').toBeFocused(); await anna.page.keyboard.type(' capra'); await anna.page.keyboard.press('Enter'); await expect(rows(anna)).toHaveText(['Pane', 'Latte di capra', 'Uova'])
  await both(anna, bea, async () => { expect(await rows(bea).allTextContents()).toEqual(['Pane', 'Latte di capra', 'Uova']) })
})

test('days: who has left stays on the lines they were on', async ({ person, drive }) => {
  test.setTimeout(90_000)
  const { anna, bea } = await two(person, drive, ['Pane', 'Latte']); drive.share([...drive.files.values()].find((f) => f.mimeType.includes('folder')).id, 'carlo'); await openList(bea); await bea.tap(bea.page.getByRole('button', { name: 'Lo faccio io: Pane' }))
  await openList(anna); await both(anna, bea, async () => { await expect(row(anna, 'Pane').getByRole('img')).toBeVisible({ timeout: 300 }) })
  const folder = [...drive.files.values()].find((f) => f.mimeType.includes('folder')); folder.shared.delete('bea')
  await expect(async () => { await sync(anna); await anna.tap(row(anna, 'Latte').locator('.words')); expect(await opened(anna).locator('.people button').allTextContents()).not.toContain('BBEA') }).toPass({ timeout: 40_000 })
  await expect(row(anna, 'Pane').getByRole('img'), 'they are not offered any more, and still said').toBeVisible()
})

test('days: from a link one reads and changes nothing', async ({ person }) => {
  test.setTimeout(60_000)
  const anna = await ownSpace(person); await anna.tap(anna.button('Aggiungi')); await anna.tap(anna.button('Da fare')); await write(anna, 'Pane', 'Latte'); await anna.page.keyboard.press('Escape'); await sync(anna)
  const bea = await person('bea', await openLink(anna)); await expect.poll(async () => (await last(bea, 'todo'))?.text ?? '', { timeout: 8000 }).toContain('Pane'); const was = JSON.stringify((await last(bea, 'todo')).o)
  const t = await last(bea, 'todo'); await bea.tap({ x: t.x - t.w * 0.385, y: t.y - t.h / 2 + t.w * 0.26 }); expect(JSON.stringify((await last(bea, 'todo')).o)).toBe(was)
  await openList(bea); await expect(rows(bea)).toHaveText(['Pane', 'Latte']); await expect(field(bea)).toBeHidden(); await expect(bea.page.getByRole('checkbox').first()).toBeDisabled(); await expect(rows(bea).first()).toBeDisabled(); await expect(sheet(bea).locator('.me')).toHaveCount(0)
  await bea.tap(bea.button('Fatto')); await expect(sheet(bea)).toBeHidden(); expect(JSON.stringify((await last(bea, 'todo')).o)).toBe(was)
})
