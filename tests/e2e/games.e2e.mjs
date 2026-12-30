import { test, expect } from './hands.mjs'

const thing = async (hands, id) => (await hands.state()).items.find((i) => i.id === id)
/** The centre of a tic-tac-toe cell on screen: board 88% of the card, 6% of padding. */
const cell = (g, i) => ({ x: g.x - g.w / 2 + g.w * (0.06 + (0.88 * ((i % 3) + 0.5)) / 3), y: g.y - g.h / 2 + g.w * (0.06 + (0.88 * (Math.floor(i / 3) + 0.5)) / 3) })
const moves = (g) => Object.keys(g.o).filter((k) => /^m0_\d+$/.test(k)).length
const add = async (hands, label, type) => { await hands.tap(hands.button('Aggiungi')); await hands.tap(hands.button(label)); const s = await hands.state(); return s.items.filter((i) => i.type === type && i.in === s.here).at(-1).id }

test('games: two taps and you play right away', async ({ hands }) => {
  await hands.enter('Idee di Natale')
  const id = await add(hands, 'Tris', 'game'); hands.within(2)
  await expect(async () => { await hands.tap(cell(await thing(hands, id), 4)); expect(moves(await thing(hands, id))).toBe(1) }).toPass({ timeout: 4000 })
  for (const i of [0, 1, 2, 7]) await hands.tap(cell(await thing(hands, id), i))
  expect(moves(await thing(hands, id)), 'one tap per move').toBe(5)
  await hands.tap(cell(await thing(hands, id), 8)); expect((await thing(hands, id)).o.match, 'won: a tap does not wipe it away').toBeUndefined()
  await hands.tap(hands.button('Rigioca')); expect((await thing(hands, id)).o.match).toBe(1)
  await hands.tap(hands.button('Annulla')); expect((await thing(hands, id)).o.match ?? 0, 'and it comes back').toBe(0)
})

test('games: with others I play only my turn', async ({ hands, page }) => {
  await hands.enter('Spazio con Marco'); const { id } = await hands.thing('Tris')
  await hands.tap(await thing(hands, id)); await hands.tap(hands.button('Gioca')) // small on screen: it gets closer
  if (moves(await thing(hands, id)) === 0) await hands.tap(cell(await thing(hands, id), 0))
  expect(moves(await thing(hands, id))).toBe(1)
  await hands.tap(cell(await thing(hands, id), 2))
  expect(moves(await thing(hands, id)), 'the other person has to move').toBe(1); await expect(page.locator('#toast')).toContainText('altra persona')
})

test('games: a tap picks it up, and only Play makes taps into moves', async ({ hands, page }) => {
  await hands.enter('Idee di Natale'); const id = await add(hands, 'Tris', 'game'), board = () => thing(hands, id), free = async () => hands.tap(await hands.emptySpot())
  await free(); const was = await board(); await hands.tap(cell(was, 4)); expect(moves(await board())).toBe(0); await expect(page.locator('#around button')).toHaveText(['Gioca', 'Modifica', 'Elimina'])
  hands.count = 0; await hands.tap(hands.button('Gioca')); await hands.tap(cell(await board(), 4)); expect(moves(await board())).toBe(1); await hands.tap(cell(await board(), 0)); expect(moves(await board())).toBe(2); hands.within(3)
  // any other touch ends it, and Escape too
  await free(); await hands.tap(cell(await board(), 1)); expect(moves(await board())).toBe(2); await expect(page.locator('#around button')).toHaveText(['Gioca', 'Rigioca', 'Modifica', 'Elimina'])
  await hands.tap(hands.button('Gioca')); await page.keyboard.press('Escape'); expect((await hands.state()).here).toBe('Idee di Natale'); await hands.tap(cell(await board(), 1)); expect(moves(await board())).toBe(2); await free()
  // two taps are its first choice, as for everything
  await hands.twice(cell(await board(), 1)); expect(moves(await board())).toBe(2); await expect(page.locator('#around')).toBeHidden(); await hands.tap(cell(await board(), 1)); expect(moves(await board())).toBe(3)
  // and it is moved from anywhere, without playing
  await free(); const a = await board(), n = moves(a); await hands.drag(cell(a, 0), [{ x: cell(a, 0).x + 40, y: cell(a, 0).y + 50 }]); const b = await board(); expect(Math.hypot(b.x - a.x, b.y - a.y)).toBeGreaterThan(20); expect(moves(b)).toBe(n)
})

for (const name of ['Forza 4', 'Quadretti']) test(`games: ${name} can be added and played`, async ({ hands }) => {
  await hands.enter('Idee di Natale'); const id = await add(hands, name, 'game')
  await expect(async () => { const g = await thing(hands, id); await hands.tap({ x: g.x - g.w * 0.29, y: g.y - g.h * 0.2 }); expect(moves(await thing(hands, id))).toBeGreaterThan(0) }).toPass({ timeout: 4000 })
})

test('calendar: two taps to add it, one to open a day, one to mark it', async ({ hands, page }) => {
  await hands.enter('Idee di Natale'); const id = await add(hands, 'Calendario', 'calendar'); hands.within(2)
  const marks = (o) => Object.entries(o).filter(([k, v]) => k.startsWith('d_') && v === true).length
  await expect(async () => { const g = await thing(hands, id); await hands.tap({ x: g.x, y: g.y + g.h * 0.12 }); await expect(page.locator('#lines')).toBeVisible({ timeout: 500 }) }).toPass({ timeout: 4000 })
  expect(marks((await thing(hands, id)).o)).toBe(0); await hands.tap(hands.button('Ci sono')); expect(marks((await thing(hands, id)).o)).toBe(1); await hands.tap(hands.button('Ci sono')); expect(marks((await thing(hands, id)).o)).toBe(0)
})
