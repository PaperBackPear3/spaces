import { test, expect } from './mani.mjs'

test('spostare: in un sottospazio, un gesto', async ({ mani }) => {
  await mani.entra('Vacanza')
  await mani.trascina(await mani.cosa('la spiaggia giusta'), [async () => ({ ...(await mani.spazio('Vacanza / Dove dormire')), sosta: 1700 })])
  const s = await mani.stato()
  expect(s.here).toBe('Vacanza / Dove dormire'); expect(s.held).toBeNull()
  expect((await mani.cosa('la spiaggia giusta')).in).toBe('Vacanza / Dove dormire'); mani.entro(1)
})

test('spostare: fuori, fermandosi sul titolo, un gesto', async ({ mani, page }) => {
  await mani.entra('Vacanza')
  await mani.trascina(await mani.cosa('la spiaggia giusta'), [{ x: 80, y: 38, sosta: 1700 }, async () => mani.spazio('Idee di Natale')])
  expect((await mani.cosa('la spiaggia giusta')).in).toBe('Idee di Natale'); mani.entro(1)
})

test('eliminare: niente conferme, si può annullare', async ({ mani, page }) => {
  await mani.entra('Vacanza')
  await mani.tocca(await mani.cosa('la spiaggia giusta')); await mani.tocca(page.getByRole('button', { name: 'Elimina' })); mani.entro(2)
  expect(await mani.cosa('la spiaggia giusta')).toBeUndefined()
  await mani.tocca(page.getByRole('button', { name: 'Annulla' }))
  expect((await mani.cosa('la spiaggia giusta')).in).toBe('Vacanza')
})
