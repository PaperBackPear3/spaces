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
  await expect(anna.page.getByText('Il collegamento a Google Drive è scaduto')).toBeVisible()
  await expect(cloud(anna)).toBeVisible(); await anna.tap(cloud(anna)); anna.within(1)
  await expect(anna.page.getByText('Collegato', { exact: true })).toBeVisible(); await expect(cloud(anna)).toBeHidden()
  expect(google.live('anna')).toBe(1)
})

test('server: signing out is for this device only, and another account can come in', async ({ person, google, server }) => {
  const anna = await person('anna'), phone = await person('anna'); await connect(anna); await connect(phone)
  await anna.hold(await anna.emptySpot()); await sync(anna); await sync(anna)
  await openSettings(anna); anna.count = 0; const asked = server.asked.length
  await Promise.all([anna.page.waitForEvent('load'), anna.tap(anna.button('Esci dall’account'))]); await anna.settle(); anna.within(1)
  // the key and the box are gone from here, and nobody was told to end anything
  expect(await anna.page.evaluate(() => new Promise((ok) => { const r = indexedDB.open('spaces-drive'); r.onsuccess = () => { const q = r.result.transaction('kept').objectStore('kept').count(); q.onsuccess = () => { r.result.close(); ok(q.result) } } }))).toBe(0)
  expect(server.asked.slice(asked).filter((a) => JSON.stringify(a).includes('/sign-in/'))).toEqual([]); expect(google.live('anna')).toBe(2)
  await anna.page.reload(); await anna.settle()
  await expect(cloud(anna)).toBeHidden(); expect((await anna.state()).spaces, 'nothing of hers stays here').toEqual([])
  // her phone goes on by itself
  await hourLater(phone); await phone.page.reload(); await phone.settle(); await openSettings(phone); await expect(line(phone)).toHaveText('Tutto sincronizzato, ora'); expect(phone.who.windows).toEqual(['code'])
  anna.who.user = 'bea'; await connect(anna); expect(anna.who.windows).toEqual(['code', 'code, which account'])
  await openSettings(anna); await expect(anna.page.locator('#account')).toContainText('bea@example.com')
})

test('server: without one, nothing of it is there', async ({ person, server, google, baseURL }) => {
  const anna = await person('anna', '', { baseURL }); await connect(anna); expect(anna.who.windows).toEqual(['token'])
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
