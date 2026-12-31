// Two accounts that 0.7.0 has mixed: Bea connected once in Anna's browser, and all that was Anna's is on Bea's Drive too, with the map that says whose the files are.
import { ORTO, docs, lived, names, put, toast, words, writes } from './device.mjs'
import { connect, expect, handsOn, sync, test } from './served.mjs'

const at = (ms, n, by) => `${Math.floor(ms).toString(36).padStart(9, '0')}-${n.toString(36).padStart(4, '0')}-${by}`
const text = (f) => new TextDecoder().decode(f.content), json = (f) => JSON.parse(text(f)), mapOf = (drive, user) => [...drive.files.values()].find((f) => f.owner === user && f.appProperties.doc === 'map' && f.appProperties.kind === 'doc')
const rounds = async (who, n = 3) => { for (let i = 0; i < n; i++) await sync(who) }
/** Anna in her browser, with everything on her Drive, and Bea's Drive as that version left it. Both maps name both. */
async function mixed(person, drive) {
  const anna = await person('anna'), device = await anna.page.evaluate(() => localStorage.getItem('spaces.device')), l = lived(), before = Date.now() - 3_600_000
  Object.assign(l[0].objects.me, { who: [device, at(before, 0, device)], name: ['Anna', at(before, 1, device)], color: ['#b3def5', at(before, 2, device)] })
  await put(anna, l); await connect(anna); await rounds(anna)
  const hers = [...drive.files.values()].filter((f) => f.owner === 'anna'), ties = {}; let n = 0
  for (const f of hers) {
    const id = `copy-of-${f.id}`; drive.files.set(id, { ...f, id, owner: 'bea', parents: ['root-bea'], shared: new Map(), granted: new Set(['bea']), appProperties: { ...f.appProperties } })
    ties[`at_${id}`] = Object.fromEntries(Object.entries({ type: 'at', doc: f.appProperties.doc, kind: f.appProperties.kind, by: 'p-bea' }).map(([k, v]) => [k, [v, at(Date.now(), n++, device)]]))
  }
  for (const user of ['anna', 'bea']) { const f = mapOf(drive, user), d = json(f); f.content = new TextEncoder().encode(JSON.stringify({ ...d, objects: { ...d.objects, ...ties } })); f.rev++ }
  await rounds(anna); return { anna, device }
}
/** Anna lets Bea in by email. What comes back is the link. */
async function invites(anna, drive) {
  await anna.tap(await anna.space('Orto')); await anna.tap(anna.button('Condividi')); await anna.page.locator('#inviteEmail').fill('bea@example.com'); await anna.tap(anna.button('Invita')); await expect(toast(anna)).toContainText('Invito mandato')
  const id = (kind) => [...drive.files.values()].find((f) => f.owner === 'anna' && f.appProperties.doc === ORTO && f.appProperties.kind === kind).id; return `#invite=drive.${id('doc')}.${id('pack')}`
}
async function enters(bea, link) { await bea.page.goto('about:blank'); await bea.page.goto(new URL('/' + link, bea.site ?? '').href); await bea.settle(); await bea.tap(bea.button('Entra')); await expect.poll(async () => (await bea.state()).here, { timeout: 8000 }).toBe('Orto'); await rounds(bea) }
const beaComes = async (person, site) => { const bea = Object.assign(await person('bea'), { site }); await connect(bea); await rounds(bea); return bea }
const out = (who) => who.tap(who.page.getByRole('button', { name: /^Esci da Orto/ }))
const COPY = 'Orto (la mia copia)'

test('mixed: the real invite works, and only what is written from then on reaches the other', async ({ person, drive, site }) => {
  test.setTimeout(60_000); const { anna, device } = await mixed(person, drive), bea = await beaComes(person, site); expect(await names(bea.page)).toEqual(['Orto', 'Viaggi'])
  // written when it was only hers
  await bea.tap(await bea.space('Orto')); await writes(bea, 'segreto'); await rounds(bea); await out(bea); expect(words(drive, 'bea')).toContain('segreto')
  await enters(bea, await invites(anna, drive)); await expect(toast(bea)).toContainText('in una copia che vedi solo tu')
  await writes(bea, 'insalata'); await rounds(bea); await rounds(anna); expect(words(drive, 'anna')).toContain('insalata'); expect(words(drive, 'anna')).not.toContain('segreto'); expect(JSON.stringify((await docs(anna.page))[ORTO])).toContain('insalata')
  // nothing is lost: it is in a space only hers, whole
  expect(JSON.stringify((await docs(bea.page))[ORTO])).not.toContain('segreto'); expect(await names(bea.page)).toEqual(['Orto', COPY, 'Viaggi']); const copy = Object.entries(await docs(bea.page)).find(([, d]) => JSON.stringify(d).includes('segreto')); expect(JSON.stringify(copy[1])).toContain('pomodori')
  expect((await bea.state()).spaces.find((s) => s.path === COPY).shared).toBe(false); expect(words(drive, 'bea')).toContain(copy[0])
  // each is who they are again, also for the marks and the games
  const me = (user) => json(mapOf(drive, user)).objects.me; expect(me('anna').who[0]).toBe(device); expect(me('bea').who[0]).toMatch(/^[0-9a-f]{8}$/); expect(me('bea').who[0]).not.toBe(device); expect(me('anna').name[0]).toBe('Anna'); expect(me('bea').name[0]).toBe('BEA')
})

test('mixed: each sees the hand of the other with the right name', async ({ person, drive, site }) => {
  test.setTimeout(60_000); const { anna } = await mixed(person, drive), bea = await beaComes(person, site); await enters(bea, await invites(anna, drive)); await rounds(anna); await rounds(bea)
  const wave = async (who) => { const s = await who.space('Orto'); if (!who.touch) { for (let i = 0; i < 8; i++) { await who.page.mouse.move(s.x - 40 + i * 9, s.y + 60); await who.page.waitForTimeout(30) } return } const t = (type, touchPoints) => who.cdp.send('Input.dispatchTouchEvent', { type, touchPoints }); await t('touchStart', [{ x: s.x, y: s.y + 60 }]); await t('touchEnd', []) }
  await expect(async () => { await wave(bea); await expect(handsOn(anna)).toHaveText('BEA', { timeout: 800 }) }).toPass({ timeout: 15_000 }); await expect(async () => { await wave(anna); await expect(handsOn(bea)).toHaveText(/^anna$/i, { timeout: 800 }) }).toPass({ timeout: 15_000 })
  // she had nothing of her own in it: there is nothing to keep
  expect(await names(bea.page)).toEqual(['Orto', 'Viaggi'])
})

test('mixed: nor from another tab or another device, which still have the copy of before', async ({ person, drive, site }) => {
  test.setTimeout(60_000); const { anna } = await mixed(person, drive), bea = await beaComes(person, site), other = await beaComes(person, site)
  await bea.tap(await bea.space('Orto')); await writes(bea, 'segreto'); await rounds(bea); await out(bea); await rounds(other); expect(JSON.stringify(await docs(other.page))).toContain('segreto')
  const tab = await bea.page.context().newPage(); await tab.goto('/'); await tab.waitForFunction(() => window.spaces && !window.spaces.state().moving); await tab.evaluate(() => window.spaces.flush())
  await enters(bea, await invites(anna, drive)); const look = () => { expect(words(drive, 'anna')).not.toContain('segreto') }
  for (let i = 0; i < 3; i++) { await tab.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); return window.spaces.flush() }); look(); await sync(other); look(); await sync(bea); look() }
  // what they write from now on does reach her
  await other.tap(await other.space('Orto')); await writes(other, 'zucca'); await rounds(other); await rounds(bea); look(); expect(words(drive, 'anna')).toContain('zucca'); expect(await names(other.page)).toEqual(['Orto', COPY, 'Viaggi']); expect(await names(bea.page)).toEqual(['Orto', COPY, 'Viaggi'])
})

test('mixed: also on a device where there was nothing yet, and with the old files thrown away', async ({ person, drive, site }) => {
  test.setTimeout(60_000); const { anna } = await mixed(person, drive), first = await beaComes(person, site); await first.tap(await first.space('Orto')); await writes(first, 'segreto'); await rounds(first)
  // a new device, straight from the link
  const link = await invites(anna, drive), bea = Object.assign(await person('bea'), { site })
  // slowly: her map is drawn before what is in the space has come
  await bea.page.route(/\/files\/copy-of-[^?]*\?.*alt=media/, async (r) => { await new Promise((ok) => setTimeout(ok, 250)); await r.fallback() })
  await enters(bea, link); expect(await names(bea.page)).toEqual(['Orto', COPY, 'Viaggi']); expect(words(drive, 'anna')).not.toContain('segreto')
  for (const f of drive.files.values()) if (f.owner === 'bea' && f.appProperties.doc === ORTO) f.trashed = true
  await rounds(first); expect(words(drive, 'anna')).not.toContain('segreto'); expect(JSON.stringify((await docs(first.page))[ORTO])).not.toContain('segreto'); expect(await names(first.page)).toEqual(['Orto', COPY, 'Viaggi'])
})
