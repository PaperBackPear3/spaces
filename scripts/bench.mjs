// node scripts/bench.mjs [--spaces 40] [--slow 4] [--chrome]   (--chrome: the installed Chrome, which draws with the graphics card)
// How long a full map takes to open, to move in and to change, on a slowed down processor. It gives numbers, not a verdict: they depend on the machine.
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { chromium } from '@playwright/test'

const option = (name, d) => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? d : Number(process.argv[i + 1]) }
const SPACES = option('spaces', 40), SLOW = option('slow', 4), port = option('port', 4390), url = `http://127.0.0.1:${port}/`

const server = spawn('node', ['scripts/serve.mjs'], { env: { ...process.env, PORT: String(port) }, stdio: ['ignore', 'pipe', 'inherit'] })
await Promise.race([once(server.stdout, 'data'), once(server, 'exit').then(() => { throw new Error('the server did not start') })])
const browser = await chromium.launch(process.argv.includes('--chrome') ? { channel: 'chrome' } : {})
try {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, serviceWorkers: 'block' })
  await context.addInitScript(() => {
    const frames = (window.__frames = []), raf = window.requestAnimationFrame.bind(window), decoded = (window.__decoded = { count: 0, mb: 0 }), make = window.createImageBitmap.bind(window)
    window.requestAnimationFrame = (f) => raf((t) => { const a = performance.now(); f(t); frames.push({ t, ms: performance.now() - a }) })
    window.createImageBitmap = async (...a) => { const b = await make(...a); decoded.count++; decoded.mb += (b.width * b.height * 4) / 1e6; return b }
    let spaces
    Object.defineProperty(window, 'spaces', { get: () => spaces, set: (v) => { spaces = v; window.__ready ??= performance.now() } })
  })
  const page = await context.newPage()
  await page.goto(url); await page.waitForFunction(() => window.spaces)

  await page.evaluate(async (SPACES) => {
    let seed = 1
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, docs = [], files = [], s = '000000001-0000-bench'
    const write = (d, id, v) => { d.objects[id] = Object.fromEntries(Object.entries(v).map(([k, x]) => [k, [x, s]])) }
    const colors = ['#ffb9b0', '#ffe59a', '#b4e6d0', '#bccbf7', '#fbc2dc'], map = { format: 1, id: 'map', objects: {} }
    write(map, 'me', { type: 'me', who: 'bench' })
    // like a hand: a line that wanders, not a scribble
    const stroke = () => { const l = ['#b3def5']; let x = rnd(), y = rnd(), a = rnd() * 6; for (let i = 0; i < 300; i++) { a += (rnd() - 0.5) * 0.5; x = Math.min(1, Math.max(0, x + Math.cos(a) * 0.006)); y = Math.min(1, Math.max(0, y + Math.sin(a) * 0.006)); l.push(Math.round(x * 1000) / 1000, Math.round(y * 1000) / 1000) } return l }
    const photo = async (i) => {
      const c = new OffscreenCanvas(1600, 1200), g = c.getContext('2d')
      for (let k = 0; k < 60; k++) { g.fillStyle = `hsl(${(i * 40 + k * 7) % 360} 60% 70%)`; g.fillRect(rnd() * 1600, rnd() * 1200, 300, 300) }
      return c.convertToBlob({ type: 'image/webp', quality: 0.8 })
    }
    const photos = await Promise.all(Array.from({ length: 8 }, (_, i) => photo(i)))
    const side = Math.ceil(Math.sqrt(SPACES))
    for (let i = 0; i < SPACES; i++) {
      const id = `bench${i}`, d = { format: 1, id, objects: {} }
      write(map, id, { type: 'place', x: (i % side) * 340, y: Math.floor(i / side) * 340, r: 150 })
      write(d, id, { type: 'space', name: `Spazio ${i}`, color: colors[i % 5] })
      // nothing on top of the inner space that gets tapped
      const at = () => { for (;;) { const x = rnd() * 1.4 - 0.7, y = rnd() * 1.4 - 0.7; if (Math.hypot(x + 0.4, y - 0.4) > 0.4) return { x, y, z: 1 } } }
      for (let k = 0; k < 30; k++) write(d, `${id}n${k}`, { type: 'note', parent: id, ...at(), w: 0.2, text: `Una nota numero ${k} dello spazio ${i}, con abbastanza parole per andare a capo`, bg: k % 4 })
      for (let k = 0; k < 6; k++) write(d, `${id}d${k}`, { type: 'drawing', parent: id, ...at(), w: 0.3, aspect: 1, thick: 0.03, strokes: Array.from({ length: 5 }, () => stroke()) })
      for (let k = 0; k < 8; k++) { write(d, `${id}p${k}`, { type: 'photo', parent: id, ...at(), w: 0.25, aspect: 0.75, name: 'foto', ref: `${id}r${k}` }); files.push([`${id}/${id}r${k}`, photos[k]]) }
      for (let k = 0; k < 3; k++) write(d, `${id}g${k}`, { type: 'game', game: ['tictactoe', 'connect4', 'dots'][k], parent: id, ...at(), w: 0.25, m0_0: 1, m0_1: 2, m0_2: 4 })
      for (let k = 0; k < 4; k++) {
        write(d, `${id}s${k}`, { type: 'space', name: `Dentro ${k}`, color: colors[k], parent: id, x: k < 2 ? -0.4 : 0.4, y: k % 2 ? -0.4 : 0.4, r: 0.22 })
        for (let n = 0; n < 10; n++) write(d, `${id}s${k}n${n}`, { type: 'note', parent: `${id}s${k}`, ...at(), w: 0.2, text: `Più a fondo, nota ${n}` })
      }
      docs.push(d)
    }
    const db = await new Promise((ok, no) => { const r = indexedDB.open('spaces'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error) })
    const t = db.transaction(['docs', 'files'], 'readwrite')
    for (const d of [map, ...docs]) t.objectStore('docs').put({ doc: d, v: 1 }, d.id)
    for (const [k, b] of files) t.objectStore('files').put(b, k)
    await new Promise((ok) => { t.oncomplete = ok })
    db.close()
  }, SPACES)

  const cdp = await context.newCDPSession(page)
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: SLOW })
  const settle = async (ms = 600) => { await page.waitForFunction(() => !window.spaces.state().moving, undefined, { polling: 50 }); await page.waitForTimeout(ms) }
  const watch = async (label, act) => {
    await page.evaluate(() => { window.__frames.length = 0; Object.assign(window.__decoded, { count: 0, mb: 0 }) })
    await act(); await page.waitForTimeout(900)
    const { frames, decoded } = await page.evaluate(() => ({ frames: window.__frames, decoded: window.__decoded }))
    const ms = frames.map((f) => f.ms).sort((a, b) => a - b), gaps = frames.slice(1).map((f, i) => f.t - frames[i].t).filter((g) => g < 500).sort((a, b) => a - b), at = (l, q) => (l[Math.min(l.length - 1, Math.floor(l.length * q))] ?? 0).toFixed(1)
    rows.push({ step: label, frames: ms.length, 'code p50': at(ms, 0.5), 'code p95': at(ms, 0.95), 'code max': at(ms, 1), 'gap p95': at(gaps, 0.95), images: decoded.count, 'images MB': Math.round(decoded.mb) })
  }
  const tap = (p) => page.touchscreen.tap(p.x, p.y)
  const find = (path) => page.evaluate((path) => window.spaces.state().spaces.find((s) => s.path === path), path)
  const rows = []

  const opened = []
  for (let i = 0; i < 5; i++) { await page.reload(); await page.waitForFunction(() => window.__ready); opened.push(await page.evaluate(() => window.__ready)) }
  await settle()
  console.log(`${SPACES} spaces, processor ${SLOW} times slower. The map shows after ${opened.sort((a, b) => a - b)[2].toFixed(0)} ms (middle of 5).`)

  const middle = Math.floor(SPACES / 2), name = `Spazio ${middle}`
  await watch('drag the map', async () => { for (let k = 0; k < 2; k++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 200, y: 500 }] }); for (let i = 0; i < 30; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 200 + (k ? i : -i) * 3, y: 500 }] }) } await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }) } })
  await settle()
  const go = (path) => page.evaluate((n) => [...document.querySelectorAll('#nav button')].find((b) => b.textContent === n).click(), path)
  await watch('enter a space, first time', () => go(name)); await settle()
  const inner = await find(`${name} / Dentro 0`)
  await watch('enter a space inside it', () => tap(inner)); await settle()
  await watch('go out twice', async () => { for (let i = 0; i < 2; i++) { await page.evaluate(() => document.getElementById('exit').click()); await settle(0) } }); await settle()
  await watch('enter it again', () => go(name)); await settle()
  await watch('visit five others', async () => { for (let i = 0; i < 5; i++) { await go(`Spazio ${i}`); await settle(0) } }); await settle()
  await watch('write its name', async () => { await page.evaluate(async () => { const n = document.getElementById('name'); for (let i = 0; i < 20; i++) { n.value = `nome ${i}`; n.dispatchEvent(new Event('input')); await new Promise((r) => requestAnimationFrame(r)) } }) })
  console.table(rows)
} finally { await browser.close(); server.kill() }
