import { test, expect } from './mani.mjs'

const nato = async (mani, page, dove) => {
  const s = await mani.stato()
  expect(s.here).toBe(dove ? `${dove} / da nominare` : 'da nominare')
  await expect(page.getByLabel('Nome dello spazio')).toHaveAttribute('placeholder', 'da nominare')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await mani.tastieraMaiAperta()
}

test('nuovo spazio: tenendo premuto, un gesto', async ({ mani, page }) => {
  await mani.tieni(await mani.vuoto()); await nato(mani, page, ''); mani.entro(1)
})

test('nuovo spazio: dal + scivolando, un gesto', async ({ mani, page }) => {
  await mani.entra('Vacanza')
  await mani.trascina(page.getByRole('button', { name: 'Aggiungi' }), [page.getByRole('button', { name: 'Nuovo spazio' })], { presa: 80 })
  await nato(mani, page, 'Vacanza'); mani.entro(1)
})

test('nuovo spazio: si annulla con un tocco', async ({ mani, page }) => {
  const prima = (await mani.stato()).spaces.length
  await mani.tieni(await mani.vuoto()); await mani.tocca(page.getByRole('button', { name: 'Annulla' }))
  const s = await mani.stato(); expect(s.spaces.length).toBe(prima); expect(s.here).toBe('')
})

test('nuovo spazio: non copre quello che c\'è', async ({ mani, page }) => {
  await mani.entra('Vacanza')
  await mani.tocca(page.getByRole('button', { name: 'Aggiungi' })); await mani.tocca(page.getByRole('button', { name: 'Nuovo spazio' })); mani.entro(2)
  const s = await mani.stato(), k = s.spaces.find((x) => x.path === 'Vacanza / da nominare')
  for (const o of s.spaces.filter((x) => /^Vacanza \/ [^/]+$/.test(x.path) && x !== k)) expect(Math.hypot(o.x - k.x, o.y - k.y)).toBeGreaterThan(o.r + k.r)
  for (const i of s.items.filter((x) => x.in === 'Vacanza')) expect(Math.hypot(i.x - k.x, i.y - k.y), i.text).toBeGreaterThan(k.r)
})

test('nome: un tocco sul titolo e si scrive', async ({ mani, page }) => {
  await mani.tieni(await mani.vuoto()); mani.gesti = 0
  await mani.tocca(page.getByLabel('Nome dello spazio')); await page.keyboard.type('Orto'); await page.keyboard.press('Enter')
  mani.entro(1); expect((await mani.stato()).here).toBe('Orto'); await mani.tastieraChiusa()
})

test('scrivere: sul posto, senza finestre', async ({ mani, page }) => {
  await mani.entra('Vacanza')
  await mani.tocca(page.getByRole('button', { name: 'Aggiungi' })); await mani.tocca(page.getByRole('button', { name: 'Scrivi' })); mani.entro(2)
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByLabel('Testo della nota')).toBeFocused()
  await page.keyboard.type('portare il cappello'); await page.getByLabel('Testo della nota').blur()
  expect((await mani.cosa('portare il cappello')).in).toBe('Vacanza')
})

test('incolla: un tocco, senza tastiera', async ({ mani, page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.evaluate(() => navigator.clipboard.writeText('testo copiato altrove'))
  await mani.entra('Vacanza'); await mani.tocca(page.getByRole('button', { name: 'Incolla' })); mani.entro(1)
  await expect.poll(async () => (await mani.cosa('testo copiato altrove'))?.in).toBe('Vacanza'); await mani.tastieraMaiAperta()
})

test('dump: un tocco per aprirlo, sempre su una pagina vuota', async ({ mani, page }) => {
  const apri = page.getByRole('button', { name: 'Apri il dump' }), foglio = page.getByLabel('Scrivi nel dump')
  await mani.tocca(apri); mani.entro(1); await mani.tastieraMaiAperta(); await expect(foglio).toHaveValue('')
  const prima = (await mani.stato()).dump
  await mani.tocca(foglio); mani.entro(2); await page.keyboard.type('pensiero al volo')
  await mani.tocca(page.getByRole('button', { name: 'Chiudi il dump' }))
  expect((await mani.stato()).dump).toBe(prima + 1)
  await mani.tocca(apri); await expect(foglio).toHaveValue(''); await expect(page.locator('#grid button')).toHaveCount(0)
})
