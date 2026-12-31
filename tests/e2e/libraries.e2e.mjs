import { test, expect } from './hands.mjs'
import { HEIC, docx, heicSaying, lying, ods, pdf, picture, table, words, xlsx, zip } from './documents.mjs'
import { listener } from './listener.mjs'
import { SVG } from './samples.mjs'
import { add, close, colorAt, covered, near, put, room, shown, twice, viewer } from './viewing.mjs'

test.use({ serviceWorkers: 'block' })

const sorry = (page) => viewer(page).locator('.sorry')
const open = async (hands, page, name) => { await twice(hands, await hands.thing(name)); await shown(page) }
/** Away with it: the next one arrives in the same place. */
const remove = async (hands, page, name) => { if (await viewer(page).count()) await hands.tap(close(page)); await hands.tap(await hands.thing(name)); await hands.tap(hands.button('Elimina')) }
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAABCAIAAAB7QOjdAAAADklEQVR4nGP438DwvwEACQIC/fUyGJEAAAAASUVORK5CYII=', 'base64')

test('files: a pdf opens, page by page', { tag: '@layout' }, async ({ hands, page }) => {
  await hands.enter('Vacanza'); await add(hands, page, 'libro.pdf', pdf(5)); await covered(hands, 'libro.pdf')
  const card = await hands.thing('libro.pdf'); await expect.poll(async () => near(await colorAt(page, card.x + card.w * 0.3, card.y - card.h * 0.2), [255, 128, 0])).toBe(true)
  hands.count = 0; await open(hands, page, 'libro.pdf'); hands.within(2)
  const count = room(page).locator('output'), sheet = (n) => room(page).locator('section').nth(n - 1), size = page.viewportSize()
  await expect(count).toHaveText('1 / 5'); await expect(sheet(1).locator('canvas')).toBeVisible()
  const color = (n) => sheet(n).locator('canvas').evaluate((c) => [...c.getContext('2d').getImageData(c.width - 9, 9, 1, 1).data].slice(0, 3))
  expect(near(await color(1), [255, 128, 0])).toBe(true)
  const box = await sheet(1).boundingBox(); expect(box.x).toBeGreaterThanOrEqual(0); expect(box.x + box.width).toBeLessThanOrEqual(size.width); expect(box.width).toBeGreaterThan(Math.min(size.width, 900) * 0.85)
  await page.mouse.move(size.width / 2, size.height / 2); 
  // a busy computer answers late to the wheel: gone past it, one comes back
  await expect.poll(async () => { const now = await count.textContent(); if (now !== '3 / 5') await page.mouse.wheel(0, parseInt(now) < 3 ? 300 : -200); await page.waitForTimeout(100); return count.textContent() }, { intervals: [60], timeout: 8000 }).toBe('3 / 5')
  await expect.poll(async () => near(await color(3), [51, 179, 77])).toBe(true)
  // bigger: with more detail, not only bigger
  const wide = () => sheet(3).locator('canvas').evaluate((c) => c.width), was = await wide(); await page.waitForTimeout(300)
  await hands.pinch({ x: size.width / 2, y: size.height / 2 }, 2)
  if (hands.touch) await expect.poll(wide).toBeCloseTo(was * 2, -1)
  hands.count = 0; await hands.tap(close(page)); hands.within(1); await expect(viewer(page)).toHaveCount(0)
})

test('files: an iphone photo becomes a photo', async ({ hands, page }) => {
  await hands.enter('Vacanza')
  // some systems do not say what kind of file it is
  for (const [name, mimeType] of [['mare.heic', ''], ['MARE 2.HEIC', 'image/heic']]) {
    await page.locator('#file').setInputFiles({ name, mimeType, buffer: HEIC }); await expect.poll(async () => (await hands.thing(name))?.type, { timeout: 15_000 }).toBe('photo')
    const t = await hands.thing(name); expect(t.o.aspect).toBeCloseTo(64 / 96, 2); expect(t.o.cover).toBeUndefined()
    await expect.poll(async () => near(await colorAt(page, t.x, t.y), [0, 128, 255])).toBe(true); expect(near(await colorAt(page, t.x - t.w * 0.38, t.y), [255, 128, 0])).toBe(true)
    await expect(page.locator('#toast')).not.toHaveClass(/on/)
    await hands.tap(t); await expect(page.locator('#around button').first()).toHaveText('Zoom'); await hands.tap(hands.button('Elimina'))
  }
  await put(page, 'finta.heic', 'not a photo'); await expect(page.locator('#toast')).toContainText('Non riesco ad aprire questo file'); expect(await hands.thing('finta.heic')).toBeUndefined()
})

test('files: documents and sheets open', { tag: '@layout' }, async ({ hands, page }) => {
  await hands.enter('Vacanza'); const inside = room(page), width = page.viewportSize().width
  const word = docx(words('Il giardino di città') + table(['Mese', 'Semina'], ['Marzo', 'Pomodori']) + picture('r:embed="rId5"'), { rels: docx.link('rId5', 'image', 'media/i.png'), files: { 'word/media/i.png': PNG } })
  const sheet = xlsx({ Spese: [['Voce', 'Euro', 'Quota', 'Giorno'], ['Pane', { t: 'n', v: 1234.5, z: '#,##0.00' }, { t: 'n', v: 0.25, z: '0.0%' }, { t: 'n', v: 46112, z: 'dd/mm/yyyy' }]], 'Altro foglio': [['<b>x</b>']] })
  const look = {
    'orto.docx': [word, async () => {
      await expect(inside.locator('section.docx')).toContainText('Il giardino di città'); await expect(inside.locator('td')).toHaveText(['Mese', 'Semina', 'Marzo', 'Pomodori'])
      expect(await inside.locator('img').evaluate((i) => i.naturalWidth)).toBe(2); const b = await inside.locator('section.docx').boundingBox(); expect(b.x).toBeGreaterThanOrEqual(0); expect(b.x + b.width).toBeLessThanOrEqual(width + 1)
    }],
    'spese.xlsx': [sheet, async () => {
      await expect(inside.locator('tbody td')).toHaveText(['Voce', 'Euro', 'Quota', 'Giorno', 'Pane', '1.234,50', '25,0%', '31/03/2026'])
      const tab = inside.getByRole('button', { name: 'Altro foglio' }), b = await tab.boundingBox(); expect(Math.min(b.width, b.height)).toBeGreaterThanOrEqual(44); await hands.tap({ x: b.x + b.width / 2, y: b.y + b.height / 2 }); await expect(inside.locator('tbody td')).toHaveText(['<b>x</b>'])
    }],
    'vecchio.xls': [xlsx({ Uno: [['Perché', 2.5]] }, 'biff8'), () => expect(inside.locator('tbody td')).toHaveText(['Perché', '2,5'])],
    'vero.ods': [ods(), () => expect(inside.locator('tbody td')).toHaveText(['2.345,50', '25,0%', '06/05/2026', '06/05/2026 18:30'])], // the sixth of May
    'libero.ods': [xlsx({ Uno: [['Perché', 2.5]] }, 'ods'), () => expect(inside.locator('tbody td')).toHaveText(['Perché', '2,5'])],
    // what looks like a number or a day is not always one
    'lista.csv': ['codice;nome\n007;"due; insieme"\n1/2;Perché', () => expect(inside.locator('tbody td')).toHaveText(['codice', 'nome', '007', 'due; insieme', '1/2', 'Perché'])],
    'leggimi.md': ['# Orto\n\nUna **lista**\n\n- terra\n- vasi\n\n|a|b|\n|-|-|\n|1|2|', async () => { await expect(inside.getByRole('heading', { name: 'Orto' })).toBeVisible(); await expect(inside.locator('strong')).toHaveText('lista'); await expect(inside.locator('li')).toHaveText(['terra', 'vasi']); await expect(inside.locator('td')).toHaveText(['1', '2']) }],
  }
  for (const [name, [body, check]] of Object.entries(look)) await test.step(name, async () => { await add(hands, page, name, body); await covered(hands, name); await open(hands, page, name); await expect(sorry(page)).toHaveCount(0); await check(); await remove(hands, page, name) })
  await hands.keyboardNeverOpened()
})

test('files: a zip lists what is inside', async ({ hands, page }) => {
  await hands.enter('Vacanza'); await add(hands, page, 'cose.zip', zip({ 'foto/mare 10.txt': 'x'.repeat(2500), 'foto/mare 2.txt': 'xx', '__MACOSX/._x': 'x', '<img src=x>.txt': '' })); await covered(hands, 'cose.zip'); await open(hands, page, 'cose.zip')
  await expect(room(page).locator('li')).toHaveText(['<img src=x>.txt0 byte', 'foto/mare 2.txt2 byte', 'foto/mare 10.txt2,5 kB'])
})

test('files: a library that cannot arrive says so', async ({ hands, page }) => {
  // as when there is no network, but without the browser complaining about it
  await page.evaluate(() => { const real = window.fetch; window.online = false; window.fetch = (u, o) => (!window.online && String(u).includes('/libraries/') ? Promise.reject(new TypeError('offline')) : real(u, o)) })
  await hands.enter('Vacanza'); await add(hands, page, 'libro.pdf', pdf(1)); await open(hands, page, 'libro.pdf')
  await expect(sorry(page)).toContainText('Per aprirlo la prima volta serve internet'); await expect(sorry(page).getByRole('button', { name: 'Scarica' })).toBeVisible(); await hands.tap(close(page))
  await put(page, 'mare.heic', HEIC); await expect(page.locator('#toast')).toContainText('la prima volta serve internet')
  // the network is back: nothing has to be reloaded, and the cover comes too
  await page.evaluate(() => { window.online = true }); await open(hands, page, 'libro.pdf'); await expect(room(page).locator('canvas')).toBeVisible(); await covered(hands, 'libro.pdf')
})

test('files: what is written in a document neither runs nor calls', async ({ hands, page, baseURL }) => {
  test.setTimeout(60_000)
  const evil = await listener(), u = evil.url, js = `app.alert(1);fetch('${u}/js');this.submitForm('${u}/submit')`, bad = `<img src="${u}/img" onerror="top.hacked=1;fetch('${u}/onerror')"><script>top.hacked=1;fetch('${u}/script')</script><iframe src="${u}/frame"></iframe><style>@import url(${u}/css);*{background:url(${u}/bg)}</style>`
  const files = {
    // it opens with a script, the whole page is a link, one picture is on another site
    'a.pdf': pdf(1, { root: `/OpenAction<</S/JavaScript/JS(${js})>>/AA<</WC<</S/JavaScript/JS(${js})>>>>`, page: `/Annots[<</Type/Annot/Subtype/Link/Rect[0 0 300 400]/A<</S/URI/URI(${u}/uri)>>>><</Type/Annot/Subtype/Widget/FT/Btn/Rect[0 0 300 400]/A<</S/SubmitForm/F(${u}/form)>>>>]/AA<</O<</S/JavaScript/JS(${js})>>>>`, extra: [`<</Type/XObject/Subtype/Image/Width 1/Height 1/ColorSpace/DeviceGray/BitsPerComponent 8/Length 0/F<</FS/URL/F(${u}/external)>>>>stream\n\nendstream`], draw: '100 0 0 100 0 0 cm /X Do' }),
    'a.docx': docx(`${words('Testo')}<w:p><w:hyperlink r:id="rId6"><w:r><w:t>un sito</w:t></w:r></w:hyperlink></w:p>${picture(`r:link="rId7" r:embed="rId7"`)}<w:altChunk r:id="rId8"/><w:p><w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText>INCLUDEPICTURE "${u}/field"</w:instrText></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r></w:p>${words(bad.replaceAll('<', '&lt;'))}`, { rels: docx.link('rId6', 'hyperlink', `${u}/link`, ' TargetMode="External"') + docx.link('rId7', 'image', `${u}/image`, ' TargetMode="External"') + docx.link('rId8', 'aFChunk', 'x.html') + docx.link('rId9', 'attachedTemplate', `${u}/template`, ' TargetMode="External"'), files: { 'word/x.html': bad } }),
    'a.xlsx': xlsx({ [`Uno`]: [[{ t: 's', v: 'un sito', l: { Target: `${u}/cell` } }, { t: 'n', v: 1, f: `WEBSERVICE("${u}/formula")` }, bad]] }),
    'a.csv': `=HYPERLINK("${u}/csv"),"${bad.replaceAll('"', '""')}"`,
    'a.md': `[un sito](${u}/md) <a href="javascript:top.hacked=1">js</a> ![x](${u}/mdimg)\n\n${bad}\n\n<svg onload="top.hacked=1"><style>*{fill:url(${u}/fill)}</style></svg><form action="${u}/form"><input name=a autofocus><button>x</button></form><link rel=stylesheet href="${u}/l"><meta http-equiv=refresh content="0;url=${u}/refresh"><base href="${u}/">`,
  }
  await hands.enter('Vacanza')
  for (const [name, body] of Object.entries(files)) await test.step(name, async () => {
    await add(hands, page, name, body); await covered(hands, name); await open(hands, page, name); await expect(sorry(page)).toHaveCount(0)
    const inside = room(page), main = inside.locator('main'), before = await main.innerHTML()
    // everything that can be touched is touched
    for (const a of await inside.locator('a').all()) await a.click({ force: true })
    const b = await viewer(page).locator('section').boundingBox(); for (const f of [0.15, 0.4, 0.7]) await page.mouse.click(b.x + b.width / 2, b.y + b.height * f)
    await page.waitForTimeout(500); expect((await main.innerHTML()).length, 'still the same page').toBe(before.length)
    await remove(hands, page, name)
  })
  expect(await page.evaluate(() => window.hacked)).toBeUndefined(); expect(page.context().pages()).toHaveLength(1); expect(page.url()).toBe(`${baseURL}/?demo`); expect(evil.knocks).toEqual([])
  evil.close()
})

test('files: a bomb does not go off', async ({ hands, page }) => {
  test.setTimeout(90_000)
  const zeros = new Uint8Array(400e6), big = zip({ 'word/document.xml': zeros, 'xl/workbook.xml': zeros.subarray(0, 1) }), body = words('x')
  // a good one, only with a million and a half paragraphs: nothing would refuse it but us
  const endless = docx(words('x').repeat(1.5e6))
  const laughs = `<!DOCTYPE l [<!ENTITY a "${'ha'.repeat(500)}">${'bcdefghi'.split('').map((c, i) => `<!ENTITY ${c} "${`&${'abcdefgh'[i]};`.repeat(20)}">`).join('')}]>`
  const files = {
    'infinito.docx': endless, 'gonfio.docx': big, 'gonfio.xlsx': big, 'bugiardo.docx': lying(big, 'word/document.xml', 1000), 'bugiardo.xlsx': lying(big, 'word/document.xml', 1000),
    'risate.docx': docx(body.replace('>x<', '>&i;<'), { head: laughs }),
    'pezzi.docx': docx(body, { files: Object.fromEntries(Array.from({ length: 6000 }, (_, i) => [`word/${i}.txt`, new Uint8Array(1)])) }),
  }
  await hands.enter('Vacanza')
  /** The longest time the map has been unable to answer. */
  await page.evaluate(() => { window.stuck = 0; let last = performance.now(); setInterval(() => { const t = performance.now(); window.stuck = Math.max(window.stuck, t - last); last = t }, 20) })
  for (const [name, b] of Object.entries(files)) await test.step(name, async () => {
    expect(b.length, 'small to receive').toBeLessThan(3e6); const start = Date.now()
    await add(hands, page, name, b); await twice(hands, await hands.thing(name)); await expect(sorry(page)).toContainText('Qui non riesco a mostrarlo', { timeout: 15_000 }); expect(Date.now() - start).toBeLessThan(15_000); await remove(hands, page, name)
  })
  // a photo that says it is enormous, and a picture like that in a pdf: the rest of the page is there
  await put(page, 'enorme.heic', heicSaying(60_000, 60_000)); await expect(page.locator('#toast')).toContainText('Non riesco ad aprire questo file', { timeout: 15_000 })
  await add(hands, page, 'enorme.pdf', pdf(1, { extra: ['<</Type/XObject/Subtype/Image/Width 60000/Height 60000/ColorSpace/DeviceGray/BitsPerComponent 1/Length 4>>stream\n0000\nendstream'], draw: 'q 50 0 0 50 0 0 cm /X Do Q', size: [100, 14000] })); await open(hands, page, 'enorme.pdf')
  await expect(room(page).locator('canvas')).toBeVisible(); const [w, h] = await room(page).locator('canvas').evaluate((c) => [c.width, c.height]); expect(w * h).toBeLessThanOrEqual(12e6); expect(h).toBeLessThanOrEqual(16000)
  // a zip only shows names: there is nothing to blow up
  await remove(hands, page, 'enorme.pdf'); await add(hands, page, 'gonfio.zip', big); await open(hands, page, 'gonfio.zip'); await expect(room(page).locator('li').first()).toContainText('400 MB')
  expect(await page.evaluate(() => window.stuck), 'the map never stopped').toBeLessThan(1500)
})

test('files: a very long pdf opens at once', async ({ hands, page }) => {
  await hands.enter('Vacanza'); await add(hands, page, 'elenco.pdf', pdf(5000)); const start = Date.now(); await open(hands, page, 'elenco.pdf'); expect(Date.now() - start).toBeLessThan(6000)
  const drawn = () => room(page).locator('canvas').count(); await expect(room(page).locator('output')).toHaveText('1 / 5000'); await expect.poll(drawn).toBeGreaterThan(0); expect(await drawn()).toBeLessThan(9)
  // from one end to the other in a moment, stopping in between
  for (const f of [0.3, 0.7, 1]) { await room(page).locator('main').evaluate((m, f) => m.scrollTo(0, m.scrollHeight * f), f); await page.waitForTimeout(250) }
  await expect(room(page).locator('section').last().locator('canvas')).toBeVisible(); await expect.poll(drawn).toBeLessThan(9)
})

test('files: a damaged one of any kind says so', async ({ hands, page }) => {
  test.setTimeout(60_000); await hands.enter('Vacanza')
  const noise = Buffer.from(Array.from({ length: 3000 }, (_, i) => (i * 7919 + (i >> 3) * 31) % 256)), half = (b) => b.subarray(0, b.length * 0.55)
  const files = { 'a.pdf': noise, 'b.docx': noise, 'c.xlsx': noise, 'd.zip': noise, 'e.md': noise, 'f.csv': noise, 'g.docx': half(docx(words('x'.repeat(5000)))), 'h.xlsx': half(xlsx({ a: [['x']] })), 'i.zip': half(zip({ a: 'x'.repeat(99) })), 'l.docx': zip({ a: 'not Word' }), 'm.svg': SVG.slice(0, 40), 'n.pdf': '' }
  for (const [name, b] of Object.entries(files)) await test.step(name, async () => {
    await add(hands, page, name, b); await twice(hands, await hands.thing(name)); await expect(sorry(page)).toContainText('Qui non riesco a mostrarlo', { timeout: 12_000 }); await expect(sorry(page).getByRole('button', { name: 'Scarica' })).toBeVisible()
    await hands.tap(close(page)); expect((await hands.thing(name)).o.cover).toBeUndefined(); await remove(hands, page, name)
  })
})
