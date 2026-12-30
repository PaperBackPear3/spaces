// Invited, with no link at hand: the way in from the app itself. The window of the storage is pretend, and lists what others have shared.
import { expect, connect, named, ownSpace, test } from './people.mjs'

const FIND = 'Entra in uno spazio condiviso'
/** Anna has a space and has invited Bea by email. Bea has seen only the notice of the storage. */
async function invited(person, drive) {
  const anna = await ownSpace(person); await anna.tap(anna.button('Condividi')); await anna.page.keyboard.type('bea@example.com'); await anna.page.keyboard.press('Enter')
  await expect(anna.page.locator('#toast')).toContainText('Invito mandato'); expect(drive.mails.length).toBe(1); return anna
}
const inSettings = async (who) => { await who.tap(who.button('Profilo e impostazioni')); const b = who.page.locator('#settings').getByRole('button', { name: FIND }); await b.evaluate((el) => el.scrollIntoView({ block: 'center' })); await who.settle(); return b }
const windows = (who) => who.page.evaluate(() => window.__windows ?? [])
const onMap = (who) => who.page.locator('#findShared')
const arrived = async (who) => { await expect.poll(async () => (await who.state()).here).toBe('Orto'); expect((await who.state()).spaces.map((k) => k.path)).toEqual(['Orto']) }
const connected = async (who) => { await connect(who); await who.tap(who.button('Chiudi le impostazioni')) }

test('invite: found from the empty map, with no link', async ({ person, drive }) => {
  await invited(person, drive); const bea = await person('bea'); await expect(onMap(bea), 'nothing before connecting').toBeHidden()
  await connected(bea); await expect(onMap(bea)).toHaveText(FIND); bea.count = 0
  await bea.tap(onMap(bea)); await arrived(bea); bea.within(1); expect(await windows(bea)).toEqual([['Orto.json', 'Orto – immagini.pack'].sort()].map((l) => expect.arrayContaining(l)))
  await expect(onMap(bea), 'no longer empty').toBeHidden(); await bea.keyboardClosed()
})

test('invite: found from the settings, also before connecting', async ({ person, drive }) => {
  await invited(person, drive); const bea = await person('bea'); await named(bea, 'Casa')
  await bea.tap(await inSettings(bea))
  await expect.poll(async () => (await bea.state()).here).toBe('Orto'); await expect(bea.page.locator('#settings')).toBeHidden(); expect((await bea.state()).spaces.map((k) => k.path).sort()).toEqual(['Casa', 'Orto'])
})

test('invite: one file is enough to go on', async ({ person, drive }) => {
  await invited(person, drive); const bea = await person('bea'); await connected(bea)
  await bea.page.evaluate(() => { window.__tick = /\.pack$/; const real = window.__grant; window.__grant = async (ids) => { await real(ids); window.__tick = /./ } })
  await bea.tap(onMap(bea)); await arrived(bea); expect((await windows(bea)).at(-1), 'the second window has only the other').toEqual(['Orto.json'])
})

test('invite: stopped halfway, one goes on from there', async ({ person, drive }) => {
  await invited(person, drive); const bea = await person('bea'); await connected(bea)
  await bea.page.evaluate(() => { window.__tick = /\.json$/ }); await bea.tap(onMap(bea)) // the second window has nothing that is ticked: it is closed
  await expect(bea.page.locator('#toast')).toContainText('scegli tutti e due i file'); expect((await bea.state()).spaces).toEqual([])
  await bea.page.evaluate(() => { window.__tick = /./; window.__windows = [] }); await expect(bea.button('Entra')).toBeVisible({ timeout: 6000 })
  await bea.tap(bea.button('Entra')); await arrived(bea); expect(await windows(bea)).toEqual([['Orto – immagini.pack']])
})

test('invite: closing the window changes nothing', async ({ person, drive }) => {
  await invited(person, drive); const bea = await person('bea'); await connected(bea); await expect(bea.page.locator('#toast')).toBeHidden({ timeout: 9000 })
  await bea.page.evaluate(() => { window.__empty = true }); await bea.tap(onMap(bea)); await expect.poll(async () => (await windows(bea)).length).toBe(1)
  await bea.page.waitForTimeout(300); await expect(bea.page.locator('#toast')).toBeHidden(); await expect(onMap(bea)).toBeVisible(); expect((await bea.state()).spaces).toEqual([])
})

test('invite: a file that is not of a space is refused', async ({ person, drive }) => {
  await invited(person, drive); const f = [...drive.files.values()].find((x) => x.name === 'Orto.json')
  drive.files.set('recipe-0000001', { ...f, id: 'recipe-0000001', name: 'ricetta.json', owner: 'carla', parents: ['root-carla'], appProperties: {}, content: new TextEncoder().encode('{"torta":1}'), shared: new Map([['bea', 'reader']]), granted: new Set(['carla']) })
  const bea = await person('bea'); await connected(bea); await bea.page.evaluate(() => { window.__tick = /ricetta/ })
  await bea.tap(onMap(bea)); await expect(bea.page.locator('#toast')).toContainText('Questo file non è di uno spazio'); expect((await bea.state()).spaces).toEqual([]); await expect(onMap(bea)).toBeVisible()
})

test('invite: no button where it cannot be done', async ({ page }) => {
  await page.goto('/?demo'); await page.waitForFunction(() => window.spaces); await expect(page.locator('#findShared')).toBeHidden()
  await page.getByRole('button', { name: 'Profilo e impostazioni' }).click(); await expect(page.locator('#settings')).toBeVisible(); await expect(page.getByRole('button', { name: FIND })).toHaveCount(0)
})

test('invite: on an iPhone, through the page of the storage', async ({ person, drive }) => {
  await invited(person, drive); const bea = await person('bea', '', { apple: true }); await connected(bea)
  // Google's page: the person chooses there, and comes back with what was chosen
  await bea.page.context().route('https://accounts.google.com/o/oauth2/v2/auth?**', (r) => {
    const q = new URL(r.request().url()).searchParams, l = drive.shown({ types: q.get('mimetypes').split(',') }, 'bea').map((p) => p.id), t = drive.token('bea'); for (const id of l) drive.grant(id, 'bea')
    return r.fulfill({ status: 302, headers: { location: `${q.get('redirect_uri')}#${new URLSearchParams({ access_token: t.value, expires_in: String(t.seconds), scope: q.get('scope'), state: q.get('state'), picked_file_ids: l.join(',') })}` } })
  })
  await bea.tap(onMap(bea)); await bea.page.waitForFunction(() => window.spaces); await arrived(bea); expect(new URL(bea.page.url()).hash).toBe('')
})

test('invite: the folder says how to open the space', async ({ person, drive }) => {
  await invited(person, drive); const folder = [...drive.files.values()].find((f) => f.mimeType.includes('folder'))
  expect(folder.description).toContain('Per aprire lo spazio "Orto": http'); const bea = await person('bea', new URL(/https?:\S+/.exec(folder.description)[0]).hash)
  await bea.tap(bea.button('Entra')); await arrived(bea)
})

test('invite: the button to come in is in sight', { tag: '@layout' }, async ({ person }) => {
  const bea = await person('bea'); await connected(bea); await expect(bea.page.locator('#toast')).toBeHidden({ timeout: 9000 })
  const free = async (button) => {
    const b = await button.boundingBox(), v = bea.page.viewportSize(); expect(b.height).toBeGreaterThanOrEqual(44); expect(b.x).toBeGreaterThanOrEqual(0); expect(b.y).toBeGreaterThanOrEqual(0); expect(b.x + b.width).toBeLessThanOrEqual(v.width); expect(b.y + b.height).toBeLessThanOrEqual(v.height)
    expect(await button.evaluate((el) => { const r = el.getBoundingClientRect(); return [[.05, .5], [.5, .5], [.95, .5]].every(([x, y]) => el.contains(document.elementFromPoint(r.x + r.width * x, r.y + r.height * y))) }), 'nothing over it').toBe(true)
    expect(await button.evaluate((el) => el.scrollWidth <= el.clientWidth), 'not cut').toBe(true)
  }
  await free(onMap(bea)); await bea.page.screenshot({ path: test.info().outputPath('map.png') })
  await free(await inSettings(bea)); await bea.page.screenshot({ path: test.info().outputPath('settings.png') })
})
