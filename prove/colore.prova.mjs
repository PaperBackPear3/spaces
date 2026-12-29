import { test, expect } from './mani.mjs'

const apri = (page) => page.getByRole('button', { name: 'Colore', exact: true })
const pastello = (page, n) => page.getByRole('button', { name: `Colore ${n}`, exact: true })

test('colore: per tutti in due tocchi', async ({ mani, page }) => {
  await mani.entra('Vacanza'); const prima = await mani.spazio('Vacanza')
  await mani.tocca(apri(page)); await mani.tocca(pastello(page, 4)); mani.entro(2)
  const s = await mani.spazio('Vacanza')
  expect(s.colAll).not.toBe(prima.colAll); expect(s.colMine).toBeNull(); expect(s.seen).toBe(s.colAll)
})

test('colore: solo per me non cambia quello degli altri', async ({ mani, page }) => {
  await mani.entra('Vacanza'); const prima = await mani.spazio('Vacanza')
  await mani.tocca(apri(page)); await mani.tocca(page.getByRole('button', { name: 'Solo per me' })); await mani.tocca(pastello(page, 4)); mani.entro(3)
  const s = await mani.spazio('Vacanza')
  expect(s.colAll).toBe(prima.colAll); expect(s.colMine).not.toBeNull(); expect(s.seen).toBe(s.colMine)
})

test('colore: tornando a per tutti si rivede quello condiviso', async ({ mani, page }) => {
  await mani.entra('Vacanza'); const prima = await mani.spazio('Vacanza')
  await mani.tocca(apri(page)); await mani.tocca(page.getByRole('button', { name: 'Solo per me' })); await mani.tocca(pastello(page, 4))
  await mani.tocca(page.getByRole('button', { name: 'Per tutti' }))
  const s = await mani.spazio('Vacanza'); expect(s.colMine).toBeNull(); expect(s.seen).toBe(prima.colAll)
})

test('colore: in uno spazio solo mio non chiede per chi', async ({ mani, page }) => {
  await mani.tieni(await mani.vuoto()); await mani.tocca(apri(page))
  await expect(pastello(page, 1)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Solo per me' })).toHaveCount(0)
})

test('colore: si personalizza solo il colore', async ({ mani, page }) => {
  await mani.entra('Vacanza'); await mani.tocca(apri(page))
  const nomi = await page.locator('#look button').evaluateAll((b) => b.map((k) => k.getAttribute('aria-label') ?? k.textContent))
  expect(nomi.filter((n) => !/^Colore \d+$/.test(n))).toEqual(['Per tutti', 'Solo per me', 'Elimina spazio'])
})
