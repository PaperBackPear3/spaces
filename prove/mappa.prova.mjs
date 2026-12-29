import { test, expect } from './mani.mjs'

// #nav sono i collegamenti per chi usa la tastiera: compaiono solo quando ricevono il focus
const TASTI = 'button:visible:not(#nav button)'

test('mappa: all\'apertura si vedono solo gli spazi', async ({ mani, page }) => {
  const s = await mani.stato()
  expect(s.here).toBe('')
  expect(s.spaces.filter((k) => !k.path.includes(' / ')).every((k) => k.open < 0.5), 'nessuno spazio già aperto').toBe(true)
  await mani.tastieraMaiAperta()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  expect(await page.locator(TASTI).count(), 'tasti in vista').toBeLessThanOrEqual(4)
})

test('mappa: si entra e si esce con un tocco', async ({ mani, page }) => {
  await mani.tocca(await mani.spazio('Vacanza'))
  expect((await mani.stato()).here).toBe('Vacanza'); mani.entro(1)
  await mani.tocca(await mani.spazio('Vacanza / Itinerario'))
  expect((await mani.stato()).here).toBe('Vacanza / Itinerario'); mani.entro(2)
  await mani.tocca(page.getByRole('button', { name: /^Esci da/ })); expect((await mani.stato()).here).toBe('Vacanza')
  await mani.tocca(page.getByRole('button', { name: /^Esci da/ })); expect((await mani.stato()).here).toBe('')
})

test('mappa: si entra e si esce con il pizzico', async ({ mani, page }) => {
  const v = await mani.spazio('Vacanza')
  await mani.pizzica(v, 5); expect((await mani.stato()).here).toBe('Vacanza'); mani.entro(1)
  await mani.pizzica(v, 1 / 5); expect((await mani.stato()).here).toBe('')
})

test('mappa: aprire o chiudere un foldable non fa perdere il posto', async ({ mani, page }) => {
  await mani.entra('Vacanza')
  for (const [width, height] of [[400, 900], [780, 860], [860, 780], [400, 900]]) {
    await page.setViewportSize({ width, height }); await mani.fermo()
    expect((await mani.stato()).here).toBe('Vacanza')
  }
})

test('mappa: i tasti sono grandi, dentro lo schermo e non si coprono', async ({ mani, page }) => {
  for (const dove of ['', 'Vacanza']) {
    if (dove) await mani.entra(dove)
    const { width, height } = page.viewportSize(), b = []
    for (const k of await page.locator(TASTI).all()) b.push(await k.boundingBox())
    for (const k of b) {
      expect(Math.min(k.width, k.height)).toBeGreaterThanOrEqual(44)
      expect(k.x >= 0 && k.y >= 0 && k.x + k.width <= width && k.y + k.height <= height).toBe(true)
    }
    b.forEach((p, i) => b.slice(i + 1).forEach((q) => expect(p.x < q.x + q.width && q.x < p.x + p.width && p.y < q.y + q.height && q.y < p.y + p.height, 'tasti sovrapposti').toBe(false)))
  }
})
