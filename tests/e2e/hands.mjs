// The hands of whoever tests: they make real gestures (touch or mouse) and count how many are needed.
import { test as base, expect } from '@playwright/test'

export class Hands {
  count = 0
  constructor(page, cdp, touch) { Object.assign(this, { page, cdp, touch }) }

  state() { return this.page.evaluate(() => window.spaces.state()) }
  async settle() { await this.page.waitForFunction(() => window.spaces && !window.spaces.state().moving) }
  async space(path) { return (await this.state()).spaces.find((s) => s.path === path) }
  async thing(text) { return (await this.state()).items.find((i) => i.text === text) }

  async #down(x, y) {
    if (this.touch) return this.cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
    await this.page.mouse.move(x, y); await this.page.mouse.down()
  }
  async #move(x, y) {
    if (this.touch) return this.cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y }] })
    await this.page.mouse.move(x, y)
  }
  async #up() {
    if (this.touch) return this.cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await this.page.mouse.up()
  }
  async #point(where) {
    if (!where.boundingBox) return where
    await expect(where).toBeVisible()
    await where.evaluate((e) => Promise.all(e.getAnimations().map((a) => a.finished.catch(() => {})))) // one aims at a button when it has stopped
    const b = await where.boundingBox()
    return { x: b.x + b.width / 2, y: b.y + b.height / 2 }
  }

  async tap(where) { const p = await this.#point(where); this.count++; await this.#down(p.x, p.y); await this.#up(); await this.settle() }
  /** Two taps one right after the other, as a finger does. Waiting in between for the first to finish, on a busy computer they would become two separate ones. */
  async twice(where) {
    const p = await this.#point(where), quick = []; this.count += 2
    // all sent together, in this order: a finger does not wait for the page
    if (!this.touch) await this.page.mouse.move(p.x, p.y)
    for (let i = 0; i < 2; i++) quick.push(...(this.touch ? [this.#down(p.x, p.y), this.#up()] : [this.page.mouse.down(), this.page.mouse.up()]))
    await Promise.all(quick); await this.settle()
  }
  async hold(where, ms = 550) { const p = await this.#point(where); this.count++; await this.#down(p.x, p.y); await this.page.waitForTimeout(ms); await this.#up(); await this.settle() }

  /** One gesture: down on `from`, then every stop ({x, y, wait} or a function that works it out on the spot), then up. */
  async drag(from, stops, { grab = 550 } = {}) {
    let p = await this.#point(from); this.count++
    await this.#down(p.x, p.y); await this.page.waitForTimeout(grab)
    for (const s of stops) {
      const q = await this.#point(typeof s === 'function' ? await s() : s)
      for (let i = 1; i <= 8; i++) await this.#move(p.x + ((q.x - p.x) * i) / 8, p.y + ((q.y - p.y) * i) / 8)
      p = q
      if (q.wait) await this.page.waitForTimeout(q.wait)
    }
    await this.page.waitForTimeout(120) // who puts something down slows down first; who throws it does not, see `fling`
    await this.#up(); await this.settle()
  }

  /** The map follows the finger, which stops before letting go. */
  async pan(a, b) { this.count++; await this.#down(a.x, a.y); for (let i = 1; i <= 8; i++) await this.#move(a.x + ((b.x - a.x) * i) / 8, a.y + ((b.y - a.y) * i) / 8); await this.page.waitForTimeout(100); await this.#up(); await this.settle() }

  /** Picks it up and lets go while still moving fast in that direction. */
  async fling(from, { x: dx, y: dy }) {
    this.count++
    await this.#down(from.x, from.y); await this.page.waitForTimeout(550)
    const { width, height } = this.page.viewportSize(), reach = (p, d, size) => (d > 0 ? size - 12 - p : d < 0 ? p - 12 : 0)
    const far = Math.max(reach(from.x, dx, width), reach(from.y, dy, height))
    // a hand has its own pace, whatever the computer is busy with: 16 ms between one point and the next
    const start = Date.now() / 1000, at = (i) => ({ x: from.x + (dx * far * i) / 5, y: from.y + (dy * far * i) / 5 }), timestamp = (i) => start + i * 0.016
    for (let i = 1; i <= 5; i++) {
      if (this.touch) await this.cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [at(i)], timestamp: timestamp(i) })
      else await this.cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', ...at(i), button: 'left', buttons: 1, timestamp: timestamp(i) })
    }
    if (this.touch) await this.cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [], timestamp: timestamp(6) })
    else { await this.cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...at(5), button: 'left', buttons: 0, clickCount: 1, timestamp: timestamp(6) }); await this.page.mouse.move(at(5).x, at(5).y); await this.page.mouse.up() }
    await this.settle()
  }

  /** Two fingers; on a computer it is the wheel. */
  async pinch({ x, y }, scale) {
    this.count++
    if (!this.touch) {
      await this.page.mouse.move(x, y)
      for (let i = 0; i < 10; i++) await this.page.mouse.wheel(0, -Math.log(scale) / 0.0026 / 10)
      await this.page.waitForTimeout(80)
      return this.settle()
    }
    const points = (d) => [{ x: x - d, y, id: 1 }, { x: x + d, y, id: 2 }], a = scale > 1 ? 30 : 30 / scale
    await this.cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: points(a) })
    for (let i = 1; i <= 12; i++) await this.cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: points(a * scale ** (i / 12)) })
    await this.#up(); await this.settle()
  }

  /** A point of the map with nothing on it: no spaces, no things, no buttons. With `inside`, well within the space one is in. */
  async emptySpot({ inside = false } = {}) {
    return this.page.evaluate((inside) => {
      const s = window.spaces.state(), map = document.getElementById('map')
      const me = inside && s.spaces.find((k) => k.path === s.here)
      const near = s.here ? s.spaces.filter((k) => k.path.startsWith(s.here + ' / ')) : s.spaces
      for (let y = 90; y < innerHeight - 100; y += 12) for (let x = 24; x < innerWidth - 24; x += 12) {
        if (me && Math.hypot(me.x - x, me.y - y) > me.r * 0.75) continue
        if (near.some((k) => Math.hypot(k.x - x, k.y - y) < k.r * 1.2)) continue
        if (s.items.some((i) => Math.abs(i.x - x) < i.w / 2 + 8 && Math.abs(i.y - y) < i.h / 2 + 8)) continue
        if (document.elementFromPoint(x, y) === map) return { x, y }
      }
      return null
    }, inside)
  }

  button(name) { return this.page.getByRole('button', { name, exact: true }) }
  async enter(path) { const down = []; for (const n of path.split(' / ')) { down.push(n); await this.tap(await this.space(down.join(' / '))) } this.count = 0 }
  async keyboardClosed() { expect(await this.page.evaluate(() => /^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName)), 'the keyboard must be closed').toBe(false) }
  /** Not even for an instant: a field that takes and loses the focus still makes the keyboard flash. */
  async keyboardNeverOpened() { expect(await this.page.evaluate(() => window.__keyboard), 'the keyboard opened with nothing to write').toBe(0) }
  /** At most `n` gestures since the starting situation was reached. */
  within(n) { expect(this.count, 'gestures used').toBeLessThanOrEqual(n) }
}

const make = (path) => async ({ page, hasTouch }, use) => {
  const problems = []
  page.on('pageerror', (e) => problems.push(`error: ${e.message}`))
  // where a file is opened, a wall that holds says so
  page.on('console', (m) => m.type() === 'error' && !/violates the following Content Security Policy/.test(m.text()) && problems.push(`console: ${m.text()}`))
  page.on('dialog', (d) => { problems.push(`browser dialog: ${d.message()}`); d.dismiss() })
  await page.route((u) => u.hostname !== '127.0.0.1' && u.protocol.startsWith('http'), (r) => { if (r.request().url() === 'https://accounts.google.com/gsi/client') return r.fulfill({ contentType: 'text/javascript', body: '' }) // asked for only from the settings
    problems.push(`request to the outside: ${new URL(r.request().url()).origin}`); return r.abort() })
  await page.addInitScript(() => { window.__keyboard = 0; addEventListener('focusin', (e) => { if (/^(INPUT|TEXTAREA)$/.test(e.target.tagName)) window.__keyboard++ }, true) })
  await page.goto(path)
  const hands = new Hands(page, await page.context().newCDPSession(page), !!hasTouch)
  await hands.settle()
  await use(hands)
  expect(problems, 'no errors, dialogs or requests to the outside').toEqual([])
}

/** `hands` start on the demo map, `fresh` on the real app opened for the first time, `learner` on the map to practise on. */
export const test = base.extend({ hands: make('/?demo'), fresh: make('/'), learner: make('/?learn') })
export { expect }
