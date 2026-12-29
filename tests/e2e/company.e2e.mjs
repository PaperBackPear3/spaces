// Who else is here, in the example map. Two real people are in shared.e2e.mjs.
import { test, expect } from './hands.mjs'

test('here: in a shared space it says who else is there, elsewhere nobody', async ({ hands, page }) => {
  const here = page.locator('#here')
  await expect(here).toBeHidden()
  await hands.enter('Spazio con Marco'); await expect(here).toHaveText('Marco è qui')
  await hands.tap(page.getByRole('button', { name: /^Esci da/ })); await expect(here).toBeHidden()
  await hands.enter('Idee di Natale'); await page.waitForTimeout(1600); await expect(here).toBeHidden()
})
