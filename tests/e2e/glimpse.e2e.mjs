import { test, expect } from './hands.mjs'
import { doc, nine, test as saved } from './saved.mjs'
import cutouts from '../../src/themes/cutouts.ts'

// what a closed space shows of what is in it
const LOOKS = ['Mattonelle', 'Ritagli']
async function wear(hands, name) { const crayon = hands.page.locator('#crayon'); await hands.tap(crayon); await hands.tap(hands.button(name)); await hands.tap(crayon); hands.count = 0 }
const space = async (hands, path) => (await hands.state()).spaces.find((k) => k.path === path)
const shows = async (hands, path) => (await space(hands, path)).shows
const out = (hands) => hands.tap(hands.page.locator('#exit'))
/** Everything that is in that space, the biggest first. */
async function inside(hands, path) {
  const s = await hands.state(), me = s.spaces.find((k) => k.path === path), deep = (p) => p.startsWith(`${path} / `) && !p.slice(path.length + 3).includes(' / ')
  return { spaces: s.spaces.filter((k) => deep(k.path)), things: s.items.filter((i) => i.in === path), me }
}
const written = (page) => page.evaluate(() => localStorage.getItem('spaces.heads') ?? '')
/** The space takes the name, then a note with that text. */
async function filled(hands, name, text) {
  const { page } = hands; await hands.tap(hands.button('Aggiungi')); await hands.tap(hands.button('Nuovo spazio')); await hands.tap(page.getByLabel('Nome dello spazio')); await page.keyboard.type(name); await page.keyboard.press('Enter')
  await hands.tap(hands.button('Aggiungi')); await hands.tap(hands.button('Scrivi')); await page.keyboard.type(text); await page.keyboard.press('Escape'); await out(hands)
}

test('glimpse: a closed space shows its biggest things', { tag: '@layout' }, async ({ hands, page }) => {
  const many = (tiles) => (page.viewportSize().width > 700 ? 3 : 2) + (tiles ? 1 : 0); expect((await hands.state()).spaces.flatMap((s) => s.shows), 'not in Pastello').toEqual([])
  for (const look of LOOKS) {
    await wear(hands, look); const tiles = look === 'Mattonelle'
    for (const path of ['Spazio con Marco', 'Vacanza', 'Idee di Natale']) {
      const { spaces, things, me } = await inside(hands, path), l = me.shows, all = [...spaces.map((k) => ({ ...k, id: k.path })), ...things]; expect(l.length, `${look}, ${path}`).toBe(Math.min(many(tiles), all.length))
      const ids = l.map((i) => i.id), biggest = things.sort((a, b) => b.w * b.h - a.w * a.h)[0]; expect(ids).toContain(biggest.id)
      // in the space, one beside the other
      const w = (me.w ?? 2 * me.r) / 2, h = (me.h ?? 2 * me.r) / 2
      for (const [n, i] of l.entries()) {
        expect(Math.abs(i.x - me.x) + i.w / 2, 'inside').toBeLessThan(w); expect(Math.abs(i.y - me.y) + i.h / 2, 'inside').toBeLessThan(h)
        for (const o of l.slice(n + 1)) expect(Math.max(Math.abs(i.x - o.x) - (i.w + o.w) / 2, Math.abs(i.y - o.y) - (i.h + o.h) / 2), 'none over another').toBeGreaterThan(-1)
      }
    }
  }
})

test('glimpse: at least one of each kind', { tag: '@layout' }, async ({ hands }) => {
  for (const look of LOOKS) {
    await wear(hands, look)
    for (const path of ['Spazio con Marco', 'Vacanza', 'Ricette']) { const { things, me } = await inside(hands, path), its = new Set(things.map((t) => t.id)), n = me.shows.filter((i) => its.has(i.id)).length; expect(n, 'a thing').toBeGreaterThan(0); expect(me.shows.length - n, 'a space').toBeGreaterThan(0) }
  }
})

test('glimpse: making something bigger shows it', async ({ hands, page }) => {
  await wear(hands, 'Ritagli'); const note = async () => (await hands.state()).items.find((i) => i.text === 'la spiaggia giusta'), { id } = await note(); expect((await shows(hands, 'Vacanza')).map((i) => i.id)).not.toContain(id)
  await hands.enter('Vacanza'); const n = await note(); await hands.tap(n); const b = await page.locator('#shape').boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2, k = 3.4
  await hands.drag({ x, y }, [{ x: Math.min(page.viewportSize().width - 6, n.x + (x - n.x) * k), y: n.y + (y - n.y) * k }], { grab: 0 }); await page.keyboard.press('Escape'); await out(hands)
  expect((await shows(hands, 'Vacanza')).map((i) => i.id)).toContain(id)
})

test('glimpse: a tap on it goes in', { tag: '@layout' }, async ({ hands, page }) => {
  for (const look of LOOKS) {
    await wear(hands, look)
    for (const n of [0, 1]) { const at = (await shows(hands, 'Vacanza'))[n]; await hands.tap(at); expect((await hands.state()).here, `${look}, ${n}`).toBe('Vacanza'); await expect(page.locator('#around button').first()).toBeHidden(); await out(hands) }
  }
})

test('glimpse: opening it, each flies to its place', { tag: '@layout' }, async ({ hands, page }) => {
  for (const look of LOOKS) {
    await wear(hands, look); const before = await space(hands, 'Vacanza')
    await page.evaluate(() => { window.__f = []; const look = () => { const s = window.spaces.state(), v = s.spaces.find((k) => k.path === 'Vacanza'); window.__f.push({ open: v.open, r: v.r, shows: v.shows, items: s.items.filter((i) => i.in === 'Vacanza') }); if (window.__f.length < 90) requestAnimationFrame(look) }; requestAnimationFrame(look) })
    await hands.tap(before.shows[0]); await expect.poll(() => page.evaluate(() => window.__f.length)).toBe(90); const f = (await page.evaluate(() => window.__f)).filter((q) => q.open < 1 && q.shows.length)
    const ids = before.shows.map((i) => i.id), near = f.at(-1); expect(f.length, 'it is seen opening').toBeGreaterThan(2); for (const q of f) expect(q.shows.map((i) => i.id), 'always the same ones').toEqual(ids)
    // when it is almost open they are where they will stay
    if (near.open > 0.9) for (const i of near.shows) { const real = near.items.find((o) => o.id === i.id); if (real) expect(Math.hypot(real.x - i.x, real.y - i.y), look).toBeLessThan(near.r * 0.08) }
    await out(hands)
  }
})

test('glimpse: choosing takes the space, not what shows', { tag: '@layout' }, async ({ hands, page }) => {
  await wear(hands, 'Ritagli'); const { width, height } = page.viewportSize(), top = async () => (await hands.state()).spaces.filter((k) => !k.path.includes(' / '))
  await hands.hold(await hands.space('Vacanza')); await hands.tap(hands.button('Scegline altre')); const one = (await hands.state()).picked; expect(one.length).toBe(1)
  await hands.tap((await shows(hands, 'Spazio con Marco'))[0]); const two = (await hands.state()).picked; expect(two.length).toBe(2)
  const things = new Set((await hands.state()).items.map((i) => i.id)); expect(two.some((id) => things.has(id))).toBe(false)
  const from = await hands.emptySpot(); await hands.drag(from, [{ x: width - 8, y: height * 0.7 }]); const all = (await hands.state()).picked, caught = (await top()).filter((k) => k.x > from.x && k.x < width - 8 && k.y > from.y && k.y < height * 0.7)
  expect(all.some((id) => things.has(id))).toBe(false); expect(all.length).toBeGreaterThanOrEqual(caught.length)
})

test('glimpse: it follows what changes', async ({ hands }) => {
  for (const look of LOOKS) {
    await wear(hands, look); const ids = async () => (await shows(hands, 'Idee di Natale')).map((i) => i.id), was = await ids(), n = (await hands.state()).items.find((i) => i.in === 'Idee di Natale' && i.type === 'note'); expect(was).toContain(n.id)
    await hands.enter('Idee di Natale'); await hands.tap(await hands.thing(n.text)); await hands.tap(hands.button('Elimina')); await out(hands); await expect.poll(ids).not.toContain(n.id)
    await hands.tap(hands.button('Annulla')); await expect.poll(ids).toEqual(was)
    // several together, into another space
    await hands.enter('Idee di Natale'); await hands.hold(await hands.thing(n.text)); await hands.tap(hands.button('Scegline altre')); for (const i of (await hands.state()).items.filter((i) => i.in === 'Idee di Natale' && i.id !== n.id)) await hands.tap(i)
    await hands.tap(hands.button('Sposta')); await out(hands); const c = await hands.space('Cozzaglia'); await hands.tap({ x: c.x, y: c.y - (c.h ?? c.r) * 0.1 })
    await expect.poll(ids).toEqual([]); await hands.tap(hands.button('Annulla')); await expect.poll(async () => (await ids()).length).toBe(was.length); await hands.page.keyboard.press('Escape')
    while ((await hands.state()).here) await out(hands)
  }
})

/** One of the parts of a look: the rows move sideways. */
const part = async (hands, name) => { await hands.button(name).evaluate((b) => b.scrollIntoView({ block: 'nearest', inline: 'nearest' })); await hands.tap(hands.button(name)) }
test('glimpse: only the name, when asked', { tag: '@layout' }, async ({ fresh, page }) => {
  await filled(fresh, 'Regali', 'una bici rossa'); await filled(fresh, 'Orto', 'pomodori'); await wear(fresh, 'Ritagli'); expect((await shows(fresh, 'Regali')).length).toBe(1); expect(await written(page)).toContain('bici')
  const crayon = page.locator('#crayon'); await fresh.enter('Regali'); await fresh.tap(crayon); fresh.count = 0; await part(fresh, 'Modifica'); await part(fresh, 'Solo il nome'); fresh.within(2); await expect(fresh.button('Solo il nome')).toHaveAttribute('aria-pressed', 'true'); await fresh.tap(crayon); await out(fresh)
  expect(await shows(fresh, 'Regali')).toEqual([]); expect((await shows(fresh, 'Orto')).length, 'only that one').toBe(1)
  const kept = await written(page); expect(kept).toContain('Regali'); expect(kept).toContain('pomodori'); expect(kept, 'what is inside is not written anywhere else').not.toContain('bici')
  await page.evaluate(() => window.spaces.flush()); await page.reload(); await fresh.settle(); expect(await shows(fresh, 'Regali')).toEqual([]); expect((await shows(fresh, 'Orto')).length).toBe(1)
  // and the other way round
  await fresh.enter('Regali'); await fresh.tap(crayon); await part(fresh, 'Modifica'); await part(fresh, 'Si vede dentro'); await fresh.tap(crayon); await out(fresh); expect((await shows(fresh, 'Regali')).length).toBe(1)
  // as around it again, it goes with all the others
  await fresh.enter('Regali'); await wear(fresh, 'Come il resto'); await out(fresh); await wear(fresh, 'Pastello'); expect(await shows(fresh, 'Orto')).toEqual([]); expect(await written(page)).not.toMatch(/bici|pomodori/)
})

test('glimpse: one taken away leaves nothing written', async ({ fresh, page }) => {
  await filled(fresh, 'Regali', 'una bici rossa'); await wear(fresh, 'Ritagli'); expect(await written(page)).toContain('bici')
  await fresh.hold(await fresh.space('Regali')); await fresh.tap(fresh.button('Elimina')); await expect.poll(() => written(page)).not.toContain('bici')
})

test('glimpse: too small, only the name', { tag: '@layout' }, async ({ hands, page }) => {
  await wear(hands, 'Ritagli'); const { width, height } = page.viewportSize(); expect((await shows(hands, 'Vacanza')).length).toBeGreaterThan(0)
  for (let i = 0; i < 6 && (await space(hands, 'Vacanza')).r > 58; i++) await hands.pinch({ x: width / 2, y: height / 2 }, 0.7)
  const s = await space(hands, 'Vacanza'); expect(s.r).toBeLessThan(60); expect(s.shows).toEqual([])
})

const theme = cutouts
saved('glimpse: nothing is read to show it', { tag: '@layout' }, async ({ visit, page }) => {
  const hands = await visit(nine(theme)), s = await hands.state(); expect(s.read).toEqual(['map']); expect(s.items).toEqual([])
  const seen = s.spaces.filter((k) => k.shows.length); expect(seen.length).toBeGreaterThan(0); for (const k of seen) expect(k.shows.map((i) => i.id)).toEqual([`${k.name}-note`])
  // going in reads that one, and what was seen is what is there
  await hands.tap(await hands.space('Cinque')); await expect.poll(async () => (await hands.thing('nota Cinque'))?.in).toBe('Cinque'); expect((await hands.state()).read.sort()).toEqual(['Cinque', 'map']); await expect(page.locator('#toast')).toBeHidden()
})
saved('glimpse: turned on, it is there at once', async ({ visit, page }) => {
  const hands = await visit(nine()); expect((await hands.state()).read).toEqual(['map']); expect(await written(page)).not.toContain('nota'); await wear(hands, 'Ritagli')
  await expect.poll(async () => (await hands.state()).spaces.filter((k) => k.r > 60 && !k.shows.length).length).toBe(0); await expect.poll(async () => (await written(page)).match(/nota /g)?.length).toBe(9)
  await page.evaluate(() => window.spaces.flush()); await page.reload(); await hands.settle(); expect((await hands.state()).read).toEqual(['map'])
})
saved('glimpse: one that cannot be read shows its name', async ({ visit, page }) => {
  const docs = nine(theme); docs[1] = { format: 1, id: 'Uno', objects: { Uno: 'rovinato' } }; const hands = await visit(docs), s = await hands.state()
  expect(s.spaces.length).toBe(9); expect(s.spaces.find((k) => k.name === 'Cinque').shows.length).toBe(1); await hands.tap(await hands.space('Cinque')); await expect.poll(async () => (await hands.thing('nota Cinque'))?.in).toBe('Cinque'); expect(page.isClosed()).toBe(false)
})
saved('glimpse: one with a whole world inside is written in a few words', async ({ visit, page }) => {
  const big = doc('Uno', { Uno: { type: 'space', name: 'Uno', color: '#b3def5' }, ...Object.fromEntries(Array.from({ length: 300 }, (_, i) => [`n${i}`, { type: 'note', parent: 'Uno', x: 0.1, y: 0.1, w: 0.2 + i / 2000, z: i, text: `nota ${i} `.repeat(200) }])) }), docs = nine(theme); docs[1] = big
  const hands = await visit(docs); expect((await written(page)).length).toBeLessThan(9000); expect((await hands.state()).spaces.find((k) => k.name === 'Uno').shows[0].id).toBe('n299')
})
