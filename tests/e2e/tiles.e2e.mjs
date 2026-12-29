import { test, expect } from './hands.mjs'
import { SVG } from './samples.mjs'
import { add, covered, shown, twice } from './viewing.mjs'

const crayon = (hands) => hands.page.locator('#crayon')
async function wear(hands, name) { await hands.tap(crayon(hands)); await hands.tap(hands.button(name)); await hands.tap(crayon(hands)); hands.count = 0 }
const top = (s) => s.spaces.filter((k) => !k.path.includes(' / '))
const within = (s, path) => s.spaces.filter((k) => k.path.startsWith(`${path} / `) && !k.path.slice(path.length + 3).includes(' / '))
const names = async (hands) => top(await hands.state()).sort((a, b) => a.y - b.y || a.x - b.x).map((k) => k.name)
const rect = (k) => ({ x: k.x - k.w / 2, y: k.y - k.h / 2, w: k.w, h: k.h })
/** Where each is, to the pixel. */
const map = async (hands) => Object.fromEntries(top(await hands.state()).map((k) => [k.name, [k.x, k.y, k.w ?? k.r, k.h ?? k.r].map(Math.round)]))
/** No holes and none over another: with half of the gap around each, they are the whole rectangle. */
function fits(l, W, H, gap = 0) {
  expect(l.reduce((t, k) => t + (k.w + gap) * (k.h + gap), 0)).toBeCloseTo((W - gap) * (H - gap), -2)
  const r = l.map(rect); r.forEach((a, i) => r.slice(i + 1).forEach((b) => expect(Math.max(a.x - b.x - b.w, b.x - a.x - a.w, a.y - b.y - b.h, b.y - a.y - a.h)).toBeGreaterThan(gap - 0.1)))
}
const gapOn = ({ width, height }) => 12 * Math.min(1, Math.min(width, height) / 470)
const edge = (k, side) => ({ left: { x: k.x - k.w / 2 + 10, y: k.y }, right: { x: k.x + k.w / 2 - 10, y: k.y }, over: { x: k.x, y: k.y - k.h / 2 + 10 }, under: { x: k.x, y: k.y + k.h / 2 - 10 } })[side]
const free = async (hands) => Object.fromEntries(top(await hands.state()).map((k) => [k.name, [k.x, k.y, k.r].map((v) => +v.toFixed(2))]))
/** Where the first of the demo that nobody else sees are. */
const MINE = 'Idee di Natale', OTHER = 'La città nebbiosa'
/** On a phone the tiles are in columns that go down, on a wide screen in rows: an edge between two of them is on another side. */
const wide = (page) => { const { width, height } = page.viewportSize(); return width > height }

test('tiles: they fill the screen', { tag: '@layout' }, async ({ hands, page }) => {
  for (const [look, gap] of [['Mattonelle', () => 0], ['Quaderno', gapOn]]) {
    await wear(hands, look)
    const { width, height } = page.viewportSize()
    for (const [w, h] of [[width, height], [height, width], [width, height]]) {
      await page.setViewportSize({ width: w, height: h }); await page.waitForFunction((w) => { const s = window.spaces.state(); return innerWidth === w && !s.moving && Math.max(...s.spaces.filter((k) => !k.path.includes(' / ')).map((k) => k.x + k.w / 2)) > w - 14 && Math.max(...s.spaces.filter((k) => !k.path.includes(' / ')).map((k) => k.x + k.w / 2)) <= w + 0.1 }, w)
      fits(top(await hands.state()), w, h, gap({ width: w, height: h }))
    }
  }
})

test('tiles: inside too, and the things have one of their own', { tag: '@layout' }, async ({ hands, page }) => {
  await wear(hands, 'Mattonelle'); await hands.enter('Vacanza')
  const s = await hands.state(), { width, height } = page.viewportSize(), l = within(s, 'Vacanza'), v = s.spaces.find((k) => k.path === 'Vacanza')
  expect(v.x).toBeCloseTo(width / 2, 0); expect(v.y).toBeCloseTo(height / 2, 0); expect(v.w).toBeGreaterThan(width - 1); expect(v.h).toBeGreaterThan(height - 1)
  for (const i of s.items.filter((i) => i.in === 'Vacanza')) {
    expect(i.x - i.w / 2 > 0 && i.x + i.w / 2 < width && i.y - i.h / 2 > 0 && i.y + i.h / 2 < height, `${i.text} is on the screen`).toBe(true)
    for (const k of l.map(rect)) expect(i.x > k.x && i.x < k.x + k.w && i.y > k.y && i.y < k.y + k.h, `${i.text} is over no space`).toBe(false)
  }
  // a note put somewhere stays there, and so do the others
  const at = (await hands.state()).items.filter((i) => i.in === 'Vacanza'), n = at.find((i) => i.text === 'la spiaggia giusta'), to = { x: n.x, y: n.y - 45 }
  await hands.drag(n, [to]); const after = await hands.thing(n.text); expect(Math.hypot(after.x - to.x, after.y - to.y)).toBeLessThan(3)
  for (const i of at.filter((i) => i.id !== n.id)) { const k = (await hands.state()).items.find((k) => k.id === i.id); expect(Math.hypot(k.x - i.x, k.y - i.y)).toBeLessThan(1) }
})

test('tiles: on the middle it goes in', { tag: '@layout' }, async ({ hands }) => {
  await wear(hands, 'Mattonelle')
  await hands.drag(await hands.space(MINE), [() => hands.space(OTHER)]); hands.within(1)
  await expect.poll(() => hands.space(`${OTHER} / ${MINE}`)).toBeDefined(); await hands.settle()
  const { width, height } = hands.page.viewportSize(); fits(top(await hands.state()), width, height)
})

test('tiles: on the edge it takes that place', { tag: '@layout' }, async ({ hands, page }) => {
  await wear(hands, 'Mattonelle'); const last = 'Cozzaglia', first = 'Spazio con Marco', side = wide(page) ? 'left' : 'over', was = await map(hands); let line = null
  await hands.drag(await hands.space(last), [async () => ({ ...edge(await hands.space(first), side), wait: 700 }), async () => { line = (await hands.state()).border; return edge(await hands.space(first), side) }]); hands.within(1)
  expect(line, 'the line is there before letting go').toBe(''); expect((await hands.state()).here, 'and it did not go in').toBe('')
  const now = await map(hands), k = await hands.space(last), f = await hands.space(first); expect(now).not.toEqual(was)
  expect(k.x - k.w / 2).toBeLessThan(1); expect(k.y - k.h / 2).toBeLessThan(1) // the first of all
  expect(f.x + f.y).toBeGreaterThan(k.x + k.y)
  const { width, height } = page.viewportSize(); fits(top(await hands.state()), width, height)
})

test('tiles: undo puts all of them back', { tag: '@layout' }, async ({ hands, page }) => {
  await wear(hands, 'Mattonelle'); const was = await map(hands), back = async () => { await hands.tap(hands.button('Annulla')); expect(await map(hands)).toEqual(was) }
  await hands.drag(await hands.space('Cozzaglia'), [async () => edge(await hands.space('Spazio con Marco'), wide(page) ? 'left' : 'over')]); expect(await map(hands)).not.toEqual(was); await back()
  await hands.drag(await hands.space(MINE), [() => hands.space(OTHER)]); await expect.poll(() => hands.space(`${OTHER} / ${MINE}`)).toBeDefined(); await hands.settle(); await expect(hands.button('Annulla')).toBeVisible()
  await hands.tap(hands.button('Annulla')); await expect.poll(() => map(hands)).toEqual(was)
  await hands.fling(await hands.space(MINE), { x: -1, y: 0 }); expect(await hands.space(MINE)).toBeUndefined(); await back()
})

test('tiles: changing look moves nothing', { tag: '@layout' }, async ({ hands, page }) => {
  const was = await free(hands)
  await wear(hands, 'Mattonelle'); await hands.drag(await hands.space('Cozzaglia'), [async () => edge(await hands.space('Spazio con Marco'), wide(page) ? 'left' : 'over')])
  await pull(hands, MINE, 1.5)
  await page.keyboard.press('Escape'); await wear(hands, 'Pastello'); expect(await free(hands)).toEqual(was)
  // one born among the tiles is not over another when they are free again
  await wear(hands, 'Mattonelle'); const order = await names(hands); await plus(hands, 'Nuovo spazio'); await hands.tap(page.locator('#exit')); await wear(hands, 'Pastello')
  const l = top(await hands.state()), k = l.find((k) => k.name === 'da nominare'); for (const o of l.filter((o) => o !== k)) expect(Math.hypot(o.x - k.x, o.y - k.y), o.name).toBeGreaterThan((o.r + k.r) * 0.95)
  await wear(hands, 'Mattonelle'); expect((await names(hands)).filter((n) => order.includes(n)).length).toBe(order.length)
})
/** A tile at the bottom of a phone has its middle under a message or the buttons: one touches it where it is free. */
const high = (k) => ({ x: k.x - k.w * 0.35, y: k.y - k.h * 0.4 })
const plus = async (hands, name) => { await hands.tap(hands.button('Aggiungi')); await hands.tap(hands.button(name)) }

test('tiles: it stops on a whole one', { tag: '@layout' }, async ({ hands, page }) => {
  await wear(hands, 'Mattonelle'); const was = await map(hands), { width, height } = page.viewportSize(), a = { x: width * 0.6, y: height * 0.5 }
  const centred = async (path) => { const k = await hands.space(path); expect(k.x).toBeCloseTo(width / 2, 0); expect(k.y).toBeCloseTo(height / 2, 0); expect(Math.min(k.w / width, k.h / height)).toBeCloseTo(1, 2) }
  await hands.pan(a, { x: a.x - 90, y: a.y + 40 }); expect(await map(hands), 'the whole map springs back').toEqual(was)
  await hands.enter('Spazio con Marco'); const s = await hands.space('Spazio con Marco'), beside = top(await hands.state()).filter((k) => Math.abs(k.y - s.y) < s.h / 2 && k.x > s.x).sort((a, b) => a.x - b.x)[0]
  const p = await hands.emptySpot({ inside: true }); await hands.pan(p, { x: p.x - 22, y: p.y }); expect((await hands.state()).here).toBe('Spazio con Marco'); await centred('Spazio con Marco')
  await hands.pan(p, { x: Math.max(4, p.x - 150), y: p.y }); const { here } = await hands.state(); await centred(here); if (p.x > 100) expect(here).toBe(beside.name)
})

/** Pulls the handle: `scale` times as far from the middle. `during` looks at the map before letting go. */
async function pull(hands, path, scale, during = async () => {}) {
  await hands.hold(high(await hands.space(path))); const s = await hands.space(path), b = await hands.page.locator('#shape').boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2
  const to = { x: s.x + (x - s.x) * scale, y: s.y + (y - s.y) * scale }
  await hands.drag({ x, y }, [{ ...to, wait: 600 }, async () => { await during(to); return to }], { grab: 0 })
}
test('tiles: three sizes, and it stays under the finger', { tag: '@layout' }, async ({ hands, page }) => {
  await wear(hands, 'Mattonelle'); const size = async () => (await hands.space(MINE)).size, was = await map(hands), first = await size(), { width, height } = page.viewportSize(), over = (a, b) => Math.abs(a.x - b.x) < Math.max(a.w, b.w) / 2 && Math.abs(a.y - b.y) < Math.max(a.h, b.h) / 2
  const a = await hands.space(MINE); await pull(hands, MINE, 0.55); const small = await size(), b = await hands.space(MINE); expect(small).toBe(first / 2); expect(over(a, b)).toBe(true); fits(top(await hands.state()), width, height)
  await page.keyboard.press('Escape'); await pull(hands, MINE, 0.3); expect(await size(), 'there is nothing smaller').toBe(1)
  await page.keyboard.press('Escape'); await pull(hands, MINE, 1.03); expect(await size(), 'by a little it does not change').toBe(1)
  await page.keyboard.press('Escape'); await hands.tap(hands.button('Annulla')); expect(await map(hands)).toEqual(was)
})

test('tiles: while pulling, one sees how they will settle', { tag: '@layout' }, async ({ hands }) => {
  await wear(hands, 'Mattonelle'); let during; const was = await map(hands)
  await pull(hands, MINE, 0.55, async () => { during = await map(hands) }); expect(during).not.toEqual(was); expect(await map(hands), 'letting go changes nothing more').toEqual(during)
})

test('tiles: they glide to their place', { tag: '@layout' }, async ({ hands, page }) => {
  await wear(hands, 'Mattonelle'); const was = await map(hands); await hands.drag(await hands.space(MINE), [() => hands.space(OTHER)]); await expect.poll(() => hands.space(`${OTHER} / ${MINE}`)).toBeDefined(); await hands.settle(); const now = await map(hands)
  await page.evaluate(() => { window.__seen = []; const look = () => { window.__seen.push(window.spaces.state().spaces.filter((k) => !k.path.includes(' / ')).map((k) => [k.name, k.x, k.y])); if (window.__seen.length < 60) requestAnimationFrame(look) }; requestAnimationFrame(look) })
  await hands.tap(hands.button('Annulla')); await expect.poll(() => map(hands)).toEqual(was); await expect.poll(() => page.evaluate(() => window.__seen.length)).toBe(60)
  const seen = await page.evaluate(() => window.__seen), who = Object.keys(now).filter((n) => Math.hypot(now[n][0] - was[n][0], now[n][1] - was[n][1]) > 60); expect(who.length).toBeGreaterThan(0)
  for (const n of who) { const path = seen.map((f) => f.find((k) => k[0] === n)), half = path.filter((k) => Math.hypot(k[1] - was[n][0], k[2] - was[n][1]) > 4 && Math.hypot(k[1] - now[n][0], k[2] - now[n][1]) > 4); expect(half.length, `${n} is seen on its way`).toBeGreaterThan(2) }
})

/** Two spaces chosen: the first held, then "Scegli altre", then the other. */
async function two(hands, a, b) { await hands.hold(high(await hands.space(a))); await hands.tap(hands.button('Scegli altre')); await hands.tap(high(await hands.space(b))); expect((await hands.state()).picked.length).toBe(2); hands.count = 0 }
test('tiles: several on the middle go in', { tag: '@layout' }, async ({ hands }) => {
  await wear(hands, 'Mattonelle'); await plus(hands, 'Nuovo spazio'); await hands.tap(hands.page.locator('#exit'))
  const was = await map(hands); await two(hands, MINE, 'da nominare'); await hands.drag(await hands.space(MINE), [() => hands.space(OTHER)]); hands.within(1)
  await expect.poll(async () => within(await hands.state(), OTHER).map((k) => k.name).sort()).toEqual([MINE, 'da nominare'].sort()); await hands.settle()
  await hands.tap(hands.button('Annulla')); await expect.poll(() => map(hands)).toEqual(was)
})

test('tiles: several on the edge stay together', { tag: '@layout' }, async ({ hands, page }) => {
  await wear(hands, 'Mattonelle'); const was = await map(hands), first = 'Spazio con Marco', reading = async () => { const l = top(await hands.state()), [u, v] = wide(page) ? ['x', 'y'] : ['y', 'x']; return l.sort((a, b) => a[u] - a[u === 'x' ? 'w' : 'h'] / 2 - (b[u] - b[u === 'x' ? 'w' : 'h'] / 2) || a[v] - b[v]).map((k) => k.name) }
  await two(hands, OTHER, 'Cozzaglia'); await hands.drag(await hands.space(OTHER), [async () => ({ ...edge(await hands.space(first), wide(page) ? 'left' : 'over'), wait: 200 })]); hands.within(1)
  await expect.poll(() => map(hands)).not.toEqual(was); await hands.settle(); const l = await reading(); expect(l.indexOf(OTHER)).toBeLessThan(l.indexOf(first)); expect(l.indexOf('Cozzaglia')).toBeLessThan(l.indexOf(first))
  await hands.tap(hands.button('Annulla')); await expect.poll(() => map(hands), 'one undo for all').toEqual(was)
})

test('tiles: several with a note, on an edge: the note goes into what holds that edge', async ({ hands, page }) => {
  await wear(hands, 'Mattonelle'); await hands.enter(MINE); await plus(hands, 'Nuovo spazio'); await hands.tap(page.locator('#exit')); const inner = `${MINE} / da nominare`, n = (await hands.state()).items.find((i) => i.in === MINE && i.type === 'note')
  await hands.hold(n); await hands.tap(hands.button('Scegli altre')); await hands.tap(await hands.space(inner)); expect((await hands.state()).picked.length).toBe(2); hands.count = 0
  const k = await hands.space(inner)
  await hands.drag((await hands.state()).items.find((i) => i.id === n.id), [{ x: 80, y: 38, wait: 1500 }, async () => edge(await hands.space(OTHER), 'left')]); hands.within(1); expect(k).toBeDefined()
  await expect.poll(async () => top(await hands.state()).map((k) => k.name)).toContain('da nominare'); expect((await hands.state()).items.find((i) => i.text === n.text).in).toBe('')
})

test('tiles: the rest waits for the end of the drag', { tag: '@layout' }, async ({ hands, page }) => {
  await wear(hands, 'Mattonelle'); const was = await map(hands), others = (m) => Object.entries(m).filter(([n]) => n !== MINE); let during
  await hands.drag(await hands.space(MINE), [async () => ({ ...edge(await hands.space(OTHER), wide(page) ? 'right' : 'under'), wait: 300 }), async () => { during = await map(hands); return edge(await hands.space(OTHER), wide(page) ? 'right' : 'under') }])
  expect(others(during)).toEqual(others(was)); expect(await map(hands)).not.toEqual(was)
})

test('tiles: resting on the edge of the screen still goes up', { tag: '@layout' }, async ({ hands, page }) => {
  await wear(hands, 'Mattonelle'); await hands.enter('Vacanza'); const { width, height } = page.viewportSize()
  await hands.drag(await hands.thing('la spiaggia giusta'), [{ x: width - 5, y: height * 0.5, wait: 1300 }, () => hands.space(MINE)]); hands.within(1)
  expect((await hands.thing('la spiaggia giusta')).in).toBe(MINE)
})

test('tiles: a full map can still be added to', { tag: '@layout' }, async ({ hands, page }) => {
  await wear(hands, 'Mattonelle'); const before = await names(hands)
  await plus(hands, 'Nuovo spazio'); hands.within(2); expect((await hands.state()).here).toBe('da nominare'); const s = await hands.space('da nominare'), { width, height } = page.viewportSize(); expect(s.x).toBeCloseTo(width / 2, 0); expect(Math.min(s.w / width, s.h / height)).toBeCloseTo(1, 1)
  await hands.tap(page.locator('#exit')); expect((await names(hands)).sort()).toEqual([...before, 'da nominare'].sort()); fits(top(await hands.state()), width, height)
  await hands.hold(await hands.space(MINE)); await hands.tap(hands.button('Scegli altre')); expect((await hands.state()).picked.length).toBe(1)
})

test('tiles: the gap counts as empty', { tag: '@layout' }, async ({ hands, page }) => {
  await wear(hands, 'Quaderno'); const a = await hands.space(MINE), g = gapOn(page.viewportSize()), gap = { x: a.x + a.w / 2 + g / 2 > page.viewportSize().width - 20 ? a.x - a.w / 2 - g / 2 : a.x + a.w / 2 + g / 2, y: a.y }, before = (await names(hands)).length
  await hands.tap(gap); expect((await hands.state()).here).toBe(''); await hands.page.waitForTimeout(400); await hands.tap(gap); await hands.tap(gap); await expect(page.locator('#menu > *').first()).toBeVisible(); await page.keyboard.press('Escape')
  await hands.hold(gap); expect((await hands.state()).here).toBe('da nominare'); await hands.tap(page.locator('#exit')); expect((await names(hands)).length).toBe(before + 1)
})

test('tiles: a shared one does not go in', { tag: '@layout' }, async ({ hands, page }) => {
  await wear(hands, 'Mattonelle'); const was = await map(hands); let said = false
  await hands.drag(await hands.space('Vacanza'), [async () => ({ ...(await hands.space(MINE)), wait: 900 }), async () => { said = await page.locator('#toast.no').isVisible(); return hands.space(MINE) }])
  expect(said, 'before letting go').toBe(true); await expect(page.locator('#toast')).toContainText('condiviso'); expect(await hands.space(`${MINE} / Vacanza`)).toBeUndefined(); expect(await map(hands)).toEqual(was)
})

test('tiles: what is around stays closed', { tag: '@layout' }, async ({ fresh, page }) => {
  for (const n of ['Uno', 'Due', 'Tre', 'Quattro']) { await plus(fresh, 'Nuovo spazio'); await fresh.tap(page.getByLabel('Nome dello spazio')); await page.keyboard.type(n); await page.keyboard.press('Enter'); await plus(fresh, 'Scrivi'); await page.keyboard.type(`dentro ${n}`); await page.keyboard.press('Escape'); await fresh.tap(page.locator('#exit')) }
  await wear(fresh, 'Mattonelle')
  // opened again, nothing is read until one goes there: and then only that one
  await page.evaluate(() => window.spaces.flush()); await page.reload(); await fresh.settle(); expect((await fresh.state()).items).toEqual([])
  await fresh.tap(await fresh.space('Due')); await expect.poll(async () => (await fresh.state()).items.map((i) => i.text)).toEqual(['dentro Due']); await fresh.settle(); await page.waitForTimeout(400)
  const s = await fresh.state(); expect(s.items.map((i) => i.text)).toEqual(['dentro Due']); for (const k of top(s)) expect(k.open > 0, k.name).toBe(k.name === 'Due')
})

test('tiles: out by the title, not into what is under it', { tag: '@layout' }, async ({ hands, page }) => {
  await wear(hands, 'Mattonelle'); await hands.enter(MINE); await plus(hands, 'Nuovo spazio'); await hands.tap(page.locator('#exit')); expect((await hands.state()).here).toBe(MINE)
  const t = await page.locator('#name').boundingBox(), title = { x: t.x + t.width / 2, y: t.y + t.height / 2 }, note = (await hands.state()).items.find((i) => i.in === MINE), inner = `${MINE} / da nominare`
  // it stays there for a long time: over what has appeared under the finger too
  const out = async (what) => { hands.count = 0; await hands.drag(what, [{ ...title, wait: 2600 }, { x: title.x + 3, y: title.y + 3 }]); hands.within(1); expect((await hands.state()).here).toBe('') }
  await out((await hands.state()).items.find((i) => i.id === note.id)); expect((await hands.state()).items.find((i) => i.text === note.text && i.type === note.type).in, 'a thing').toBe('')
  await hands.tap(high(await hands.space(MINE))); await hands.settle(); await out(await hands.space(inner)); await expect.poll(async () => top(await hands.state()).map((k) => k.name), 'a space').toContain('da nominare')
  expect((await hands.state()).spaces.filter((k) => k.name === 'da nominare').length, 'and only there').toBe(1)
})

test('tiles: what is added moves nothing else', { tag: '@layout' }, async ({ hands, page }) => {
  await wear(hands, 'Mattonelle'); await hands.enter('Vacanza'); const mine = (l) => l.filter((i) => i.in === 'Vacanza'), at = async (of) => { const l = mine((await hands.state()).items); return of.map((o) => { const k = l.find((i) => i.id === o.id); return [k.x, k.y].map(Math.round) }) }
  // the middle of the screen is on the border between two tiles: it goes where there is room, and its picture, which comes later, is a taller card
  const before = mine((await hands.state()).items), was = await at(before); await add(hands, page, 'mare.svg', SVG); await covered(hands, 'mare.svg'); await page.waitForTimeout(500); expect(await at(before)).toEqual(was)
  const f = await hands.thing('mare.svg'), b = { x: f.x - f.w / 2, y: f.y - f.h / 2 }; for (const o of before) { const k = await hands.thing(o.text ?? o.id) ?? o; expect(b.x + f.w < k.x - k.w / 2 + 3 || k.x + k.w / 2 < b.x + 3 || b.y + f.h < k.y - k.h / 2 + 3 || k.y + k.h / 2 < b.y + 3, `not over ${o.text ?? o.type}`).toBe(true) }
  // let go near the edge of their tile, it alone moves: whole inside
  const all = mine((await hands.state()).items), others = all.filter((i) => i.id !== f.id), then = await at(others), table = within(await hands.state(), 'Vacanza').map(rect), low = wide(page) ? { x: Math.max(...table.map((k) => k.x + k.w)) + 12, y: f.y } : { x: f.x, y: Math.max(...table.map((k) => k.y + k.h)) + 12 }
  await hands.drag(f, [low]); await page.waitForTimeout(500); expect(await at(others)).toEqual(then); const n = await hands.thing('mare.svg'); expect(wide(page) ? n.x - n.w / 2 : n.y - n.h / 2).toBeGreaterThan(wide(page) ? low.x - 13 : low.y - 13)
  await twice(hands, n); await shown(page)
})
