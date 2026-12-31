// How long a frame takes while pinching, with a slowed-down processor. node scripts/measure.mjs [slowdown]
// `script` is our code; `whole` is all the page has to do for that frame, which includes making the letters: the browser does it after our code, so our code cannot see it.
// The numbers compare two versions on the same computer: a real phone is the only judge of how it feels.
import { spawn } from 'node:child_process'
import { readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from '@playwright/test'

const slow = Number(process.argv[2] ?? 4), port = 4192
const server = spawn('node', ['scripts/serve.mjs'], { env: { ...process.env, PORT: String(port) }, stdio: ['ignore', 'pipe', 'inherit'] })
await new Promise((ok) => server.stdout.once('data', ok))
// with the real graphics card: without it the browser paints with the processor, which no phone does
const browser = await chromium.launch({ channel: 'chromium', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'].slice(process.platform === 'darwin' ? 0 : 1) })
const info = await (await browser.newPage()).evaluate(() => { const g = document.createElement('canvas').getContext('webgl'), e = g?.getExtension('WEBGL_debug_renderer_info'); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'no graphics card' })
console.log(info)

/** A map with `spaces` spaces of `things` things each, as a backup file. */
function big(spaces, things) {
  const s = '000000001-0000-measure', o = (v) => Object.fromEntries(Object.entries(v).map(([k, x]) => [k, [x, s]]))
  const map = { format: 1, id: 'map', objects: {} }, docs = [map], side = Math.ceil(Math.sqrt(spaces))
  for (let i = 0; i < spaces; i++) {
    const id = `s${i}`, objects = { [id]: o({ type: 'space', name: `Spazio ${i}`, color: ['#ffb9b0', '#b3def5', '#ffe59a', '#d3e8ae'][i % 4] }) }
    map.objects[id] = o({ type: 'place', x: (i % side) * 260, y: Math.floor(i / side) * 260, r: 120 })
    for (let j = 0; j < things; j++) objects[`t${i}_${j}`] = o({ parent: id, x: Math.cos(j) * 0.75 * Math.sqrt(j / things), y: Math.sin(j) * 0.75 * Math.sqrt(j / things), w: 0.14, ...(j % 7 ? { type: 'note', text: `una nota numero ${j} con qualche parola`, bg: j % 4 } : { type: 'game', game: 'tictactoe' }) })
    docs.push({ format: 1, id, objects })
  }
  return JSON.stringify({ app: 'spaces', format: 1, docs, files: [] })
}

/** From a trace: how long the main thread of the page was busy with each frame, in order of length. */
function wholes(path) {
  const { traceEvents } = JSON.parse(readFileSync(path, 'utf8')), page = new Set(traceEvents.filter((e) => e.name === 'thread_name' && e.args.name === 'CrRendererMain').map((e) => `${e.pid}/${e.tid}`))
  const all = traceEvents.filter((e) => e.ph === 'X' && page.has(`${e.pid}/${e.tid}`)), ours = all.filter((e) => e.name === 'FireAnimationFrame')
  // only the frames our code was called for: the browser has others of its own, nearly empty
  return all.filter((e) => e.name === 'ProxyMain::BeginMainFrame' && ours.some((o) => o.pid === e.pid && o.ts >= e.ts && o.ts < e.ts + e.dur)).map((e) => e.dur / 1000).sort((a, b) => a - b)
}

const trace = join(tmpdir(), `measure-${process.pid}.json`)
try {
  console.log(`processor slowed down ${slow} times\nmap                      screen     script p50  p95    whole p50  p95  over 8.3    frame p50  p95   (ms)`)
  for (const [label, spaces, things] of [['6 spaces x 5 things', 6, 5], ['40 spaces x 60 things', 40, 60]]) for (const [screen, width, height] of [['phone', 390, 844], ['fold', 780, 860]]) {
    const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2, hasTouch: true, locale: 'it-IT' }), page = await context.newPage()
    await page.addInitScript(() => { const raf = requestAnimationFrame.bind(window); window.__f = []; let last = 0; window.requestAnimationFrame = (f) => raf((t) => { const a = performance.now(); f(t); window.__f.push([performance.now() - a, t - last]); last = t }) })
    await page.goto(`http://127.0.0.1:${port}/`); await page.waitForFunction(() => window.spaces); await page.click('#me')
    const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: 'Carica una copia', exact: true }).click()])
    await chooser.setFiles({ name: 'big.json', mimeType: 'application/json', buffer: Buffer.from(big(spaces, things)) }); await page.waitForTimeout(1500)
    const cdp = await context.newCDPSession(page); await cdp.send('Emulation.setCPUThrottlingRate', { rate: slow }); await page.evaluate(() => { window.__f = [] })
    await browser.startTracing(page, { path: trace, categories: ['cc', 'toplevel', 'devtools.timeline'] })
    const x = width / 2, y = height / 2, touch = (type, d) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: d === null ? [] : [{ x: x - d, y, id: 1 }, { x: x + d, y, id: 2 }] })
    for (const [a, b] of [[25, 170], [25, 170], [170, 25]]) { await touch('touchStart', a); for (let i = 1; i <= 40; i++) await touch('touchMove', a + ((b - a) * i) / 40); await touch('touchEnd', null) }
    await browser.stopTracing()
    const w = wholes(trace), of = (p) => (w[Math.floor(w.length * p)] ?? 0).toFixed(1).padStart(5), late = `${Math.round((100 * w.filter((v) => v > 8.3).length) / w.length)}%`.padStart(8)
    const f = await page.evaluate(() => window.__f), at = (k, p) => { const v = f.map((r) => r[k]).filter((v) => v < 500).sort((a, b) => a - b); return v[Math.floor(v.length * p)].toFixed(1).padStart(5) }
    console.log(`${label.padEnd(24)} ${screen.padEnd(10)} ${at(0, 0.5)}  ${at(0, 0.95)}      ${of(0.5)}  ${of(0.95)}  ${late}        ${at(1, 0.5)}  ${at(1, 0.95)}   ${f.length} frames`)
    await context.close()
  }
} finally { await browser.close(); server.kill(); rmSync(trace, { force: true }) }
