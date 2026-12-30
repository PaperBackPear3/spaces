// Staying signed in, through our server. That it cannot be fooled is proved in server/tests: here is what a person sees.
import { connect, expect, hourLater, openSettings, sync, test } from './served.mjs'

const cloud = (hands) => hands.page.locator('#cloud'), line = (hands) => hands.page.locator('#sync')

test('server: connected once, it is connected the next day without a tap', async ({ person, google }) => {
  const anna = await person('anna'); await connect(anna)
  expect(anna.who.windows).toEqual(['code'])
  await anna.hold(await anna.emptySpot()); await sync(anna)

  await hourLater(anna); await anna.page.reload(); await anna.settle(); anna.count = 0
  await expect(cloud(anna)).toBeHidden()
  await openSettings(anna); await expect(line(anna)).toHaveText('Tutto sincronizzato, ora')
  expect(anna.who.windows, 'no window opened by itself').toEqual(['code']); expect(google.live('anna')).toBe(1)
  // nothing of the long permission is anywhere the page can read
  const seen = await anna.page.evaluate(async () => {
    const all = [JSON.stringify(localStorage), JSON.stringify(sessionStorage), document.cookie]
    for (const { name } of await indexedDB.databases()) {
      const db = await new Promise((ok, no) => { const r = indexedDB.open(name); r.onsuccess = () => ok(r.result); r.onerror = no })
      for (const s of db.objectStoreNames) all.push(JSON.stringify(await new Promise((ok) => { const r = db.transaction(s).objectStore(s).getAll(); r.onsuccess = () => ok(r.result) })))
      db.close()
    }
    return all.join('\n')
  })
  expect(seen).toMatch(/"box":"A\./); expect(seen).not.toMatch(/1\/\/|long-anna|fake-client-secret/)
})

test('server: the permission is renewed by itself while the app is open', async ({ person, google, drive }) => {
  google.token = (u) => ({ ...drive.token(u), seconds: 66 }) // the app stops using it a minute before the end
  const anna = await person('anna'); await connect(anna)
  const renewals = () => google.log.filter((l) => l.body.grant_type === 'refresh_token').length
  await expect.poll(renewals, { timeout: 8000 }).toBeGreaterThan(1)
  await expect(cloud(anna)).toBeHidden(); expect(anna.who.windows).toEqual(['code'])
})

test('server: when the storage ends it, it says why and one tap is enough', async ({ person, google }) => {
  const anna = await person('anna'); await connect(anna)
  google.finish('anna'); await hourLater(anna); await anna.page.reload(); await anna.settle(); anna.count = 0
  await expect(anna.page.getByText('Google ha chiuso il collegamento a Drive')).toBeVisible()
  await expect(cloud(anna)).toBeVisible(); await anna.tap(cloud(anna)); anna.within(1)
  await expect(anna.page.getByText('Collegato', { exact: true })).toBeVisible(); await expect(cloud(anna)).toBeHidden()
  expect(google.live('anna')).toBe(1)
})

test('server: disconnecting takes it away here and there, and another account can come in', async ({ person, google }) => {
  const anna = await person('anna'); await connect(anna)
  await anna.hold(await anna.emptySpot()); await sync(anna); const mine = (await anna.state()).spaces.length
  await openSettings(anna); anna.count = 0
  await anna.tap(anna.button('Scollega Google Drive')); anna.within(1)
  await expect(anna.page.getByText('Google Drive scollegato, da tutti i tuoi dispositivi')).toBeVisible(); expect(google.live('anna')).toBe(0)
  await expect(line(anna)).toBeHidden(); await expect(anna.button('Scollega Google Drive')).toHaveCount(0)
  await anna.page.reload(); await anna.settle()
  await expect(cloud(anna)).toBeHidden(); expect((await anna.state()).spaces.length, 'what is here stays here').toBe(mine)
  anna.who.user = 'bea'; await connect(anna)
  await openSettings(anna); await expect(anna.page.locator('#account')).toContainText('bea@example.com')
})

test('server: without one, nothing of it is there', async ({ person, server, google, baseURL }) => {
  const anna = await person('anna', '', { baseURL }); await connect(anna); expect(anna.who.windows).toEqual(['token'])
  await openSettings(anna); await expect(anna.button('Scollega Google Drive')).toHaveCount(0)
  await hourLater(anna); await anna.page.reload(); await anna.settle(); await expect(cloud(anna)).toBeVisible()
  expect([google.log, server.asked]).toEqual([[], []])
})

test('server: switched off or out of reach, one still connects as before', async ({ person, server, google }) => {
  await server.change({ SIGN_IN: 'off' })
  const anna = await person('anna'); await connect(anna); expect(anna.who.windows).toEqual(['token'])
  await hourLater(anna); await anna.page.reload(); await anna.settle()
  await expect(cloud(anna)).toBeVisible(); await anna.tap(cloud(anna)); await expect(cloud(anna)).toBeHidden()
  await server.stop()
  const bea = await person('bea'); await connect(bea); expect(bea.who.windows).toEqual(['token'])
  expect(google.log).toEqual([])
})
