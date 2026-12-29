// Le mani di chi prova: fanno gesti veri (tocco o mouse) e contano quanti ne servono.
import { test as base, expect } from '@playwright/test'

const FUORI_OK = /^https:\/\/fonts\.(googleapis|gstatic)\.com\//

export class Mani {
  gesti = 0
  constructor(page, cdp, tocco) { Object.assign(this, { page, cdp, tocco }) }

  stato() { return this.page.evaluate(() => window.spaces.state()) }
  async fermo() { await this.page.waitForFunction(() => window.spaces && !window.spaces.state().moving) }
  async spazio(path) { return (await this.stato()).spaces.find((s) => s.path === path) }
  async cosa(text) { return (await this.stato()).items.find((i) => i.text === text) }

  async #giu(x, y) {
    if (this.tocco) return this.cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
    await this.page.mouse.move(x, y); await this.page.mouse.down()
  }
  async #vai(x, y) {
    if (this.tocco) return this.cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y }] })
    await this.page.mouse.move(x, y)
  }
  async #su() {
    if (this.tocco) return this.cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await this.page.mouse.up()
  }
  async #centro(dove) {
    if (!dove.boundingBox) return dove
    await expect(dove).toBeVisible()
    const b = await dove.boundingBox()
    return { x: b.x + b.width / 2, y: b.y + b.height / 2 }
  }

  async tocca(dove) { const p = await this.#centro(dove); this.gesti++; await this.#giu(p.x, p.y); await this.#su(); await this.fermo() }
  async tieni(dove, ms = 550) { const p = await this.#centro(dove); this.gesti++; await this.#giu(p.x, p.y); await this.page.waitForTimeout(ms); await this.#su(); await this.fermo() }

  /** Un gesto solo: giù su `da`, poi ogni tappa ({x, y, sosta} o funzione che la calcola sul momento), poi su. */
  async trascina(da, tappe, { presa = 550 } = {}) {
    let p = await this.#centro(da); this.gesti++
    await this.#giu(p.x, p.y); await this.page.waitForTimeout(presa)
    for (const t of tappe) {
      const q = await this.#centro(typeof t === 'function' ? await t() : t)
      for (let i = 1; i <= 8; i++) await this.#vai(p.x + ((q.x - p.x) * i) / 8, p.y + ((q.y - p.y) * i) / 8)
      p = q
      if (t.sosta ?? q.sosta) await this.page.waitForTimeout(t.sosta ?? q.sosta)
    }
    await this.#su(); await this.fermo()
  }

  /** Pizzico con due dita; al computer è la rotella. */
  async pizzica({ x, y }, scala) {
    this.gesti++
    if (!this.tocco) {
      await this.page.mouse.move(x, y)
      for (let i = 0; i < 10; i++) await this.page.mouse.wheel(0, -Math.log(scala) / 0.0026 / 10)
      return this.fermo()
    }
    const punti = (d) => [{ x: x - d, y, id: 1 }, { x: x + d, y, id: 2 }]
    const a = scala > 1 ? 30 : 30 / scala
    await this.cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: punti(a) })
    for (let i = 1; i <= 12; i++) await this.cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: punti(a * scala ** (i / 12)) })
    await this.#su(); await this.fermo()
  }

  /** Un punto della mappa dove non c'è niente: né spazi, né contenuti, né tasti. */
  async vuoto() {
    return this.page.evaluate(() => {
      const s = window.spaces.state(), tela = document.getElementById('map')
      const dentro = s.here ? s.spaces.filter((k) => k.path.startsWith(s.here + ' / ')) : s.spaces
      for (let y = 90; y < innerHeight - 100; y += 12) for (let x = 24; x < innerWidth - 24; x += 12) {
        if (dentro.some((k) => Math.hypot(k.x - x, k.y - y) < k.r * 1.2)) continue
        if (s.items.some((i) => Math.abs(i.x - x) < i.w / 2 + 8 && Math.abs(i.y - y) < i.h / 2 + 8)) continue
        if (document.elementFromPoint(x, y) === tela) return { x, y }
      }
      return null
    })
  }

  async entra(path) { let giu = []; for (const n of path.split(' / ')) { giu.push(n); await this.tocca(await this.spazio(giu.join(' / '))) } this.gesti = 0 }
  async tastieraChiusa() { expect(await this.page.evaluate(() => /^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName)), 'la tastiera deve essere chiusa').toBe(false) }
  /** Nemmeno per un attimo: un campo che prende e perde il focus fa comunque lampeggiare la tastiera. */
  async tastieraMaiAperta() { expect(await this.page.evaluate(() => window.__tastiera), 'la tastiera si è aperta senza che servisse scrivere').toBe(0) }
  /** Al massimo `n` gesti da quando si è entrati nella situazione di partenza. */
  entro(n) { expect(this.gesti, 'gesti usati').toBeLessThanOrEqual(n) }
}

export const test = base.extend({
  mani: async ({ page, hasTouch }, use) => {
    const guai = []
    page.on('pageerror', (e) => guai.push(`errore: ${e.message}`))
    page.on('console', (m) => m.type() === 'error' && !/favicon/.test(m.location().url) && guai.push(`console: ${m.text()}`))
    page.on('dialog', (d) => { guai.push(`popup del browser: ${d.message()}`); d.dismiss() })
    await page.route((u) => u.hostname !== '127.0.0.1' && u.protocol.startsWith('http'), (r) => {
      if (FUORI_OK.test(r.request().url())) return r.continue()
      guai.push(`richiesta verso l'esterno: ${new URL(r.request().url()).origin}`); return r.abort()
    })
    await page.addInitScript(() => { window.__tastiera = 0; addEventListener('focusin', (e) => { if (/^(INPUT|TEXTAREA)$/.test(e.target.tagName)) window.__tastiera++ }, true) })
    await page.goto('/mappa.html#zitto')
    const mani = new Mani(page, await page.context().newCDPSession(page), !!hasTouch)
    await mani.fermo()
    await use(mani)
    expect(guai, 'nessun errore, popup o richiesta esterna').toEqual([])
  },
})
export { expect }
