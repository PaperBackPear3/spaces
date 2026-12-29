import '@fontsource/playpen-sans/latin-600.css'
import '@fontsource/figtree/latin-400.css'
import '@fontsource/figtree/latin-600.css'
import './ui/style.css'
import { contents, games, languages, storages, themes, using } from './composition.ts'
import { NOTE, NOTE_COLORS, unknown, waiting, type Stroke } from './content/basic.ts'
import { gameCard } from './content/game-card.ts'
import { forgetWraps } from './content/paper.ts'
import { Clock, DELETED, newId, read, type Json, type Obj } from './core/document.ts'
import { clamp } from './core/math.ts'
import { Store } from './core/store.ts'
import { choose, language, speak, words } from './core/words.ts'
import { Camera } from './map/camera.ts'
import { gestures, type Grip, type Twist } from './map/gestures.ts'
import { Images, shrink } from './map/images.ts'
import { Painter, turned } from './map/painter.ts'
import { Throw, type Speed } from './map/throw.ts'
import { DUMP, MAP, all, build, colorOf, findSpace, findThing, pathOf, place, type Head, type Space, type Thing } from './map/scene.ts'
import type { Content, Env } from './ports/content.ts'
import type { Language } from './ports/language.ts'
import type { StorageProvider } from './ports/storage.ts'
import { exportAll, importAll } from './core/backup.ts'
import { hideAround, placeAround, showAround, type Action } from './ui/around.ts'
import { undoLast, undoable } from './ui/undo.ts'
import { avatar, openSettings, type SettingsHost } from './ui/settings.ts'
import { $, button, crayonButton, fillPage, hush, say, sheetButton, typing } from './ui/dom.ts'

/* ---------- what the app is made of ---------- */

const demo = new URLSearchParams(location.search).has('demo') || 'demo' in document.documentElement.dataset // the preview is a page that can only be the demo
const device = (() => { try { const k = localStorage.getItem('spaces.device') ?? newId().slice(0, 8); localStorage.setItem('spaces.device', k); return k } catch { return newId().slice(0, 8) } })()
/** The one chosen in the settings, otherwise the browser's. It comes before everything else: what follows may already have something to say. */
const LANGUAGE = 'spaces.language'
const chosen = (() => { try { return localStorage.getItem(LANGUAGE) } catch { return null } })()
speak(await languages.get(choose([...(chosen ? [chosen] : []), ...navigator.languages], languages.list().map((l) => l.id), using.language)))
fillPage()
/** Without the device storage (private windows, a full disk) the app still works, until it is closed. */
let unsaved = false
const nearest = async (): Promise<StorageProvider> => { try { const s = await storages.get(demo ? 'demo' : using.near); await s.signIn(); return s } catch (e) { console.error(e); unsaved = true; return storages.get('memory') } }
const [near, theme] = await Promise.all([nearest(), themes.get(using.theme)])
const P = theme.palette
for (const [k, v] of Object.entries(theme.css)) document.documentElement.style.setProperty(k, v)

const store = new Store(near, new Clock(device))
const canvas = $<HTMLCanvasElement>('map'), ctx = canvas.getContext('2d', { alpha: false })!
const cam = new Camera()
let root: Space, stale = true, here: Space | null = null

const images = new Images((doc, ref) => store.getFile(doc, ref), () => { redraw(); if (dumpOpen) paintDump() })
const env: Env = {
  theme,
  /** The same on all my devices once the map is shared between them. */
  get me() { return String(store.object(MAP, 'me')?.['who'] ?? device) },
  change(id, fields) { const f = findThing(root, id); if (f) store.change(f.t.doc, id, fields) },
  image(id, ref, w) {
    // what is in the hand does not grow with the map
    if (held?.o.id === id) return images.get(held.doc, ref, w * D)
    const f = findThing(root, id), stays = !f || cam.meets(f.s.X + f.t.x * f.s.R, f.s.Y + f.t.y * f.s.R, f.t.w * f.s.R)
    return images.get(f?.t.doc ?? MAP, ref, stays ? (w * D * cam.aim.k) / cam.k : 0)
  },
  notify: (text) => say(text),
}
contents.add({ id: 'game', load: async () => gameCard(games, () => redraw(), (o) => findThing(root, o.id)?.s.people ?? 1) })
const contentOf = (o: Obj): Content => {
  const c = contents.ready(o.type)
  if (c) return c
  if (!contents.has(o.type)) return unknown
  contents.get(o.type).then(() => redraw(), () => {})
  return waiting
}
await Promise.all(['note', 'link', 'photo', 'file', 'drawing', 'game'].map((t) => contents.get(t)))
const painter = new Painter(ctx, cam, env, contentOf)
let untidy = false
painter.onBroken = (o, e) => { console.error(`${o.type} ${o.id}`, e); untidy = true; redraw() }
painter.onNear = (s) => need(s.id)

/* ---------- spaces are read when one gets near them: until then, their name and colour are enough ---------- */

const HEADS = 'spaces.heads', heads = new Map<string, Head>(), unreadable = new Set<string>()
if (!demo) try { for (const [id, h] of Object.entries(JSON.parse(localStorage.getItem(HEADS) ?? '{}') as Record<string, Head>)) heads.set(id, h) } catch { /* only a shortcut: they come from the spaces */ }
function need(id: string): void {
  if (store.loaded(id) || unreadable.has(id)) return
  store.load(id).catch((e) => { if (unreadable.has(id)) return; unreadable.add(id); console.error(id, e); say(words.cannotOpen(heads.get(id)?.name ?? '')) })
}
function keepHeads(): void {
  let news = false
  for (const { id, ready, name, color } of root.spaces) {
    const h = heads.get(id)
    if (!ready) { if (!h) need(id) } else if (h?.name !== name || h.color !== color) { heads.set(id, { name, color }); news = true }
  }
  if (news && !demo) try { localStorage.setItem(HEADS, JSON.stringify(Object.fromEntries(heads))) } catch { /* they will be read from the spaces */ }
}

/* ---------- redrawing: only when something changed ---------- */

let dirty = false, scheduled = false, D = 1
function redraw(): void { dirty = true; if (!scheduled) { scheduled = true; requestAnimationFrame(frame) } }
function frame(t: number): void {
  scheduled = false
  if (cam.step(t)) dirty = true
  if (carrying) hover(t)
  if (flying.length) dirty = true
  if (dirty) { dirty = false; paint() }
  if (!cam.still || carrying || flying.length) { scheduled = true; requestAnimationFrame(frame) }
}

function refresh(): void {
  if (!stale) return
  stale = false
  root = build(store, P.crayons, heads)
  keepHeads()
  if (moving) { const s = findSpace(root, moving.id); if (s) { s.x = moving.x; s.y = moving.y; place(s) } }
  if (pressed && !findSpace(root, pressed) && !findThing(root, pressed)) press(null)
  avatar(settings)
  document.body.classList.toggle('empty', !root.spaces.length && !root.things.length)
  const names = JSON.stringify(root.spaces.map((s) => [s.id, s.name]))
  if (names === listed) return
  listed = names
  $('nav').replaceChildren(...root.spaces.map(({ id, name }) => button(name || words.unnamed, () => { const s = findSpace(root, id); if (s) enter(s); $('nav').querySelector<HTMLElement>(':focus')?.blur() })))
}
let listed = ''
store.onChange = () => { stale = true; redraw() }
const change = (doc: string, id: string, fields: Record<string, Json>): void => {
  if (!store.object(MAP, 'me')) { store.change(MAP, 'me', { type: 'me', who: device }); void navigator.storage?.persist?.() }
  store.change(doc, id, fields)
}

/** Whatever goes wrong in a frame, the next one starts from scratch. */
function paint(): void {
  if (untidy) { untidy = false; canvas.width = canvas.width }
  images.frame()
  try { compose() } catch (e) { untidy = true; console.error(e) }
}
function compose(): void {
  refresh()
  ctx.setTransform(D, 0, 0, D, 0, 0)
  ctx.globalAlpha = 1; ctx.fillStyle = sheet(); ctx.fillRect(0, 0, cam.W, cam.H)
  painter.draw(root)
  if (strokes) {
    ctx.lineWidth = PEN; ctx.lineCap = ctx.lineJoin = 'round'
    for (const s of strokes) { theme.stroke(ctx, s.color); ctx.beginPath(); s.points.forEach(([x, y], i) => (i ? ctx.lineTo(cam.sx(x), cam.sy(y)) : ctx.moveTo(cam.sx(x), cam.sy(y)))); ctx.stroke(); ctx.stroke() }
  }
  if (held) {
    const w = HELD, h = painter.ratio(held.o) * w, m = pointer.mouse
    ctx.globalAlpha = 0.94
    painter.thing(held.o, carrying ? pointer.x : m ? pointer.x + w * 0.42 : cam.W / 2, carrying ? pointer.y - (m ? 0 : h * 0.5 + 14) : m ? pointer.y + h * 0.4 : cam.H - 96 - h / 2, w)
    ctx.globalAlpha = 1
  }
  if (editing) placeEditor()
  if (flying.length) fly()
  if (pressed && !painter.shape) placeActions()
  const s = painter.spaceAt(root, cam.x, cam.y)
  if (s !== here) { const same = s.id === here?.id; here = s; showHere(same) }
}
const sheet = (): string => { const c = store.object(MAP, 'sheet')?.['color']; return typeof c === 'string' ? c : P.sheets[0]! }

function showHere(same: boolean): void {
  const s = here!, name = $<HTMLInputElement>('name')
  if (!same && document.activeElement === name) name.blur()
  showFar()
  $('chip').hidden = !s.parent
  $('exit').setAttribute('aria-label', words.leaveSpace(s.name || words.unnamed))
  if (document.activeElement !== name) { name.value = s.name; name.size = Math.max((s.name || words.unnamed).length, 4) }
  if (!$('look').hidden) { if (!same) { coloring = null; onlyMe = !!s.mine } paintLook() }
}
const current = (): Space => { refresh(); return painter.spaceAt(root, cam.x, cam.y) }
const enter = (s: Space): void => { if (!s.ready) { unreadable.delete(s.id); need(s.id) } cam.enter(s); redraw() }

let first = true
function resize(): void {
  const w = innerWidth, h = innerHeight
  if (!w || !h) return
  refresh()
  const full = cam.full, far = first || cam.k < cam.home(root).k * 1.15
  cam.W = w; cam.H = h
  // more than two pixels per point cannot be seen, and costs time and battery
  D = Math.min(devicePixelRatio || 1, 2)
  canvas.width = w * D; canvas.height = h * D
  if (far && !typing()) cam.jump(cam.home(root)); else if (!first && !typing()) cam.k *= cam.full / full
  first = false
  dirty = false; paint()
}

/* ---------- things in the hand ---------- */

interface Held { o: Obj; doc: string; parent: string }
/** How wide a thing is while it is in the hand. */
const HELD = 124
let held: Held | null = null, carrying = false, over: { id: string; t: number } | null = null, told = false
let pointer = { x: 0, y: 0, mouse: false }

function take(o: Obj, doc: string): void {
  held = { o, doc, parent: String(o['parent']) }; painter.hidden = o.id
  closeLook(); $('dock').hidden = true; $('hand').hidden = false
  const url = String(o['url'] ?? ''), web = o.type === 'link' && /^https?:\/\//i.test(url)
  $('open').hidden = !web
  if (web) $<HTMLAnchorElement>('open').href = url
  if (!carrying && !told) { told = true; say(words.howToMove, undefined, undefined, { up: true }) }
  redraw()
}
function letGo(): void { held = null; carrying = false; over = null; painter.hidden = null; $('dock').hidden = false; $('hand').hidden = true; hush(); redraw() }

/** Position and size inside `s` of something that should be `px` wide on screen. */
function spot(s: Space, x: number, y: number, px: number): Record<string, Json> {
  return { parent: s.id, x: (x - s.X) / s.R, y: (y - s.Y) / s.R, w: s.parent ? clamp(px / (s.R * cam.k), 0.12, px > 180 ? 0.62 : 0.34) : px / cam.k, z: Date.now() }
}
const widthOf = (o: Obj): number => contentOf(o).comfort ?? 150

function dropAt(sx: number, sy: number): void {
  const h = held!, x = cam.wx(sx), y = cam.wy(sy), s = painter.spaceAt(root, x, y), k = s.spaces.find((k) => painter.inside(k, x, y))
  letGo()
  if (k) {
    const a = Math.random() * 7
    void moveTo(h, k.doc, { parent: k.id, x: Math.cos(a) * 0.3, y: Math.sin(a) * 0.3, w: 0.3, z: Date.now() })
    say(words.movedInto(k.name || words.unnamed), words.enter, () => { const s = findSpace(root, k.id); if (s) enter(s) })
  } else {
    const at = spot(s, x, y, widthOf(h.o))
    if (s.id === h.parent) delete at['w']
    void moveTo(h, s.doc, at)
  }
}
/** Spaces are separate documents: moving between two of them means copying here and removing there. */
async function moveTo(h: Held, doc: string, at: Record<string, Json>): Promise<void> {
  if (doc === h.doc) return change(doc, h.o.id, at)
  const { id, ...fields } = h.o as Record<string, Json>
  if (typeof fields['ref'] === 'string') { const b = await store.getFile(h.doc, fields['ref']); if (b) fields['ref'] = await store.putFile(doc, b) }
  change(doc, id as string, { ...fields, ...at, [DELETED]: false })
  store.remove(h.doc, id as string)
}
$('back').onclick = letGo
$('delete').onclick = () => { const { o, doc } = held!; letGo(); deleteThing(o, doc) }
function deleteThing(o: Obj, doc: string): void { store.remove(doc, o.id); say(words.deleted); undoable(() => store.remove(doc, o.id, false)) }

/** While carrying: the edge scrolls, stopping on a space goes in, stopping on the title goes out. */
function hover(t: number): void {
  if (!cam.still) return
  const { x, y } = pointer, e = 24, inTitle = y < 70 && x < cam.W * 0.6
  const dx = x < e ? -1 : x > cam.W - e ? 1 : 0, dy = y > cam.H - e ? 1 : y < e && !inTitle ? -1 : 0
  if (dx || dy) { cam.pan(-dx * 7, -dy * 7); dirty = true }
  const s = current(), wx = cam.wx(x), wy = cam.wy(y)
  const target = inTitle && s.parent ? s.parent : painter.spaceAt(root, wx, wy).spaces.find((k) => painter.inside(k, wx, wy))
  if (target?.id !== over?.id) over = target ? { id: target.id, t } : null
  else if (target && t - over!.t > 650) { over = null; enter(target) }
}
function lift(o: Obj, doc: string, x: number, y: number): Grip {
  const hand = new Throw()
  pointer = { ...pointer, x, y }; carrying = true; take(o, doc); $('hand').hidden = true
  return {
    move(x, y) { pointer.x = x; pointer.y = y; hand.move(x, y, performance.now()); redraw() },
    drop(x, y) {
      const v = hand.away(x, y, performance.now(), cam.W, cam.H)
      if (!v) return dropAt(x, y)
      letGo(); deleteThing(o, doc)
      flyAway(x, y, v, (x, y) => painter.thing(o, x, y, HELD))
    },
    cancel: letGo,
  }
}

/* ---------- thrown away: it leaves the screen, and for a while it can come back ---------- */

const flying: { x: number; y: number; v: Speed; from: number; draw(x: number, y: number): void }[] = [], FLIGHT = 420
function flyAway(x: number, y: number, v: Speed, draw: (x: number, y: number) => void): void {
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) flying.push({ x, y, v, from: performance.now(), draw })
  redraw()
}
function fly(): void {
  const now = performance.now()
  while (flying.length && now - flying[0]!.from > FLIGHT) flying.shift()
  for (const f of flying) { const t = now - f.from; ctx.globalAlpha = 1 - t / FLIGHT; f.draw(f.x + f.v.vx * t, f.y + f.v.vy * t) }
  ctx.globalAlpha = 1
}

/* ---------- a thing or a space being touched: drag it, or choose from what appears around it ---------- */

let moving: { id: string; x: number; y: number } | null = null, pressed: string | null = null
const SHAPES = {
  open: '<path d="M5 12h13M12.500 6.500L18 12l-5.500 5.500"/>', edit: '<path d="M5 6h14M5 12h14M5 18h8"/>', color: '<path d="M4 20l1.500-5.500L15 5l4 4-9.500 9.500zM13 7l4 4"/>',
  save: '<path d="M12 4v11M7.500 11l4.500 4.500 4.500-4.500M5 20h14"/>', closer: '<circle cx="11" cy="11" r="6"/><path d="M15.500 15.500L20 20M11 8.500v5M8.500 11h5"/>',
  straight: '<path d="M4 19h16"/><rect x="6" y="6" width="12" height="9" rx="1.500"/>',
  remove: '<path d="M5 7h14M10 7V4.500h4V7M7 7l1 13h8l1-13M10.500 11v5.500M13.500 11v5.500"/>',
}

function holdThing(s: Space, t: Thing, px: number, py: number): Grip {
  let g: Grip | null = null
  press(t.o.id)
  return {
    move(x, y) {
      if (!g) { if (Math.hypot(x - px, y - py) < 8) return; press(null); g = lift(t.o, t.doc, x, y) }
      g.move(x, y)
    },
    drop(x, y) { g?.drop(x, y) },
    cancel() { if (g) g.cancel(); else press(null) },
  }
}
function holdSpace(s: Space, px: number, py: number, show = true): Grip {
  const from = { x: s.x, y: s.y }, id = s.id, hand = new Throw()
  let moved = false
  if (show) press(id)
  const stop = () => { moving = null; if (moved) painter.raised = null; stale = true; redraw() }
  return {
    move(x, y) {
      hand.move(x, y, performance.now())
      if (!moved && Math.hypot(x - px, y - py) < 8) return
      if (!moved) { moved = true; press(null); painter.raised = id }
      const s = findSpace(root, id), p = s?.parent
      if (!s || !p) return
      let nx = from.x + (x - px) / cam.k / p.R, ny = from.y + (y - py) / cam.k / p.R
      // inside another space it cannot slip out of the edge
      if (p.parent) { const d = Math.hypot(nx, ny), max = 1 - s.r * 0.8; if (d > max) { nx *= max / d; ny *= max / d } }
      moving = { id, x: nx, y: ny }; s.x = nx; s.y = ny; place(s); redraw()
    },
    drop(x, y) {
      const m = moving, s = findSpace(root, id), v = moved ? hand.away(x, y, performance.now(), cam.W, cam.H) : null
      stop()
      if (!m || !s) return
      if (!v) return change(s.parent!.parent ? s.doc : MAP, id, { x: m.x, y: m.y })
      // it comes back where it was, not where it was thrown from
      const r = s.R * cam.k, color = colorOf(s), { seed } = s, sx = cam.sx(s.X), sy = cam.sy(s.Y)
      deleteSpace(s); flyAway(sx, sy, v, (x, y) => theme.space(ctx, seed, color, { x, y, r, open: 0 }))
    },
    cancel() { press(null); stop() },
  }
}

/** Shows around that thing or space what can be done with it, or takes everything away. */
function press(id: string | null): void {
  if (pressed || id) painter.raised = id
  pressed = id
  const s = id ? findSpace(root, id) : undefined, f = id && !s ? findThing(root, id) : undefined
  if (!s && !f) { pressed = null; hideAround(); return }
  hush(); closeLook(); closeMenu(); redraw()
  if (s) showAround(s.name || words.unnamed, spaceActions(s)); else showAround(painter.contentOf(f!.t.o).describe(f!.t.o), thingActions(f!.s, f!.t), shapes(f!.t.o))
  placeActions() // now, not at the next frame: a quick finger may already be on its way
  if (f && !shown) { shown = true; say(words.howToThrow) }
}
let shown = false
/** Every action closes the circle, except those one may want to repeat. */
const action = (label: string, icon: string, act: () => void, more: Partial<Action> = {}): Action => ({ label, icon, act: () => { press(null); act(); redraw() }, ...more })
function spaceActions(s: Space): Action[] {
  const leave = !s.parent!.parent && s.people > 1
  return [
    action(words.open, SHAPES.open, () => enter(s)),
    action(words.recolor, SHAPES.color, () => openLook(s.id)),
    action(leave ? words.takeOff : words.remove, SHAPES.remove, () => deleteSpace(s), leave ? { full: words.takeOffMyMap } : {}),
  ]
}
function thingActions(s: Space, t: Thing): Action[] {
  const { o, doc } = t, url = String(o['url'] ?? ''), list: Action[] = []
  if (o.type === 'note') {
    list.push(action(words.edit, SHAPES.edit, () => edit(o.id)))
    list.push({ label: words.recolor, icon: SHAPES.color, act() { const n = findThing(root, o.id)?.t.o; if (n) change(doc, o.id, { bg: (Number(n['bg'] ?? 0) + 1) % NOTE_COLORS.length }) } })
  }
  if (o.type === 'link' && /^https?:\/\//i.test(url)) list.push(action(words.open, SHAPES.open, () => {}, { href: url }))
  if (o.type === 'photo') list.push(action(words.closer, SHAPES.closer, () => closer(s, t)))
  if (o.type === 'file') list.push(action(words.saveFile, SHAPES.save, () => void saveFile(o, doc)))
  if (turned(o)) list.push(action(words.straighten, SHAPES.straight, () => { change(doc, o.id, { rot: 0 }); refresh(); press(o.id) }))
  list.push(action(words.remove, SHAPES.remove, () => deleteThing(o, doc)))
  return list
}
function placeActions(): void {
  const s = findSpace(root, pressed!), f = s ? undefined : findThing(root, pressed!)
  if (s) { const d = 2 * s.R * cam.k; return placeAround({ x: cam.sx(s.X), y: cam.sy(s.Y), w: d, h: d }, cam.W, cam.H) }
  if (!f) return
  const w = f.t.w * f.s.R * cam.k, h = painter.ratio(f.t.o) * w, a = turned(f.t.o), c = Math.abs(Math.cos(a)), d = Math.abs(Math.sin(a))
  placeAround({ x: cam.sx(f.s.X + f.t.x * f.s.R), y: cam.sy(f.s.Y + f.t.y * f.s.R), w: w * c + h * d, h: w * d + h * c }, cam.W, cam.H)
}

/* pictures and drawings can be made bigger and turned; the rest has parts to touch or words to read */
const shapes = (o: Obj): boolean => o.type === 'photo' || o.type === 'drawing'
/** Nearly straight becomes straight: by hand nobody gets there exactly. */
const settle = (a: number): number => { const q = Math.round(a / (Math.PI / 2)) * (Math.PI / 2), b = Math.abs(a - q) < 0.07 ? q : a; return Math.atan2(Math.sin(b), Math.cos(b)) }
function reshape(id: string): Twist | null {
  const f = findThing(root, id)
  if (!f || !shapes(f.t.o)) return null
  const { s, t } = f, rot = turned(t.o), f0 = s.R * cam.k, big = s.parent ? 1.8 : 1200, small = Math.min(t.w, 36 / f0)
  hideAround()
  return {
    move(scale, angle) { painter.shape = { id, w: clamp(t.w * scale, small, Math.max(big, t.w)), rot: settle(rot + angle) }; redraw() },
    end() {
      const n = painter.shape
      painter.shape = null
      if (n) change(t.doc, id, { w: n.w, rot: n.rot })
      refresh(); press(findThing(root, id) ? id : null); redraw()
    },
  }
}
{
  const b = $('shape')
  let twist: Twist | null = null, c = { x: 0, y: 0 }, from = { d: 1, a: 0 }
  const polar = (e: PointerEvent) => ({ d: Math.max(8, Math.hypot(e.clientX - c.x, e.clientY - c.y)), a: Math.atan2(e.clientY - c.y, e.clientX - c.x) })
  b.onpointerdown = (e) => {
    const f = pressed ? findThing(root, pressed) : undefined
    if (!f || !(twist = reshape(f.t.o.id))) return
    b.setPointerCapture(e.pointerId); b.hidden = false // it holds the finger until the end
    c = { x: cam.sx(f.s.X + f.t.x * f.s.R), y: cam.sy(f.s.Y + f.t.y * f.s.R) }; from = polar(e)
  }
  b.onpointermove = (e) => { if (twist) { const p = polar(e); twist.move(p.d / from.d, p.a - from.a); b.style.translate = `${e.clientX - 23}px ${e.clientY - 23}px` } }
  b.onpointerup = b.onpointercancel = () => { twist?.end(); twist = null }
}
/** Until it fills the screen. */
function closer(s: Space, t: Thing): void {
  const w = t.w * s.R, h = painter.ratio(t.o) * w
  cam.go({ x: s.X + t.x * s.R, y: s.Y + t.y * s.R, k: Math.min((cam.W * 0.92) / w, ((cam.H - 180) * 0.96) / h) })
}
/** Downloaded and never opened here: a page made by somebody else would run as if it were ours. */
async function saveFile(o: Obj, doc: string): Promise<void> {
  const b = await store.getFile(doc, String(o['ref'])).catch(() => null)
  if (!b) return say(words.cannotOpenFile)
  const a = document.createElement('a'), u = URL.createObjectURL(b)
  a.href = u; a.download = String(o['name'] ?? 'file'); a.click(); setTimeout(() => URL.revokeObjectURL(u), 10_000)
}
function deleteSpace(s: Space): void {
  const top = !s.parent!.parent, doc = top ? MAP : s.doc, inside = pathOf(current()).some((k) => k.id === s.id)
  if (inside) enter(s.parent!)
  need(s.id) // if it comes back, it has to come back whole
  store.remove(doc, s.id)
  say(top && s.people > 1 ? words.takenOffMyMap : words.spaceDeleted)
  undoable(() => {
    store.remove(doc, s.id, false)
    if (top && store.loaded(s.id)) store.change(s.id, s.id, { name: store.object(s.id, s.id)?.['name'] ?? s.name }) // another tab may have cleaned it up meanwhile
    refresh()
    const k = findSpace(root, s.id)
    if (inside && k) enter(k)
  })
}

/** The free spot nearest to a point, in the coordinates of `p`. */
function freeSpot(p: Space, x: number, y: number, r: number): { x: number; y: number; r: number } {
  const x0 = x, y0 = y
  const busy = () => p.spaces.some((k) => Math.hypot(k.X - x, k.Y - y) < (k.R + r) * 1.06) || p.things.some((t) => Math.hypot(p.X + t.x * p.R - x, p.Y + t.y * p.R - y) < r + t.w * p.R * 0.6)
  for (let i = 1; i < 1500 && busy(); i++) { const a = i * 0.6, q = r * 0.19 * Math.sqrt(i); x = x0 + Math.cos(a) * q; y = y0 + Math.sin(a) * q }
  return { x: (x - p.X) / p.R, y: (y - p.Y) / p.R, r: r / p.R }
}

/** Born empty, without a name, and you are already inside. */
function newSpace(x = cam.x, y = cam.y): void {
  refresh()
  const p = painter.spaceAt(root, x, y), r = p.parent ? p.R * 0.22 : Math.min((0.3 * cam.full) / cam.k, 150)
  const at = freeSpot(p, x, y, r)
  const used = [colorOf(p), ...p.spaces.map(colorOf)], free = P.crayons.filter((c) => !used.includes(c)), choice = free.length ? free : P.crayons
  const id = newId(), base = { type: 'space', name: '', color: choice[Math.floor(Math.random() * choice.length)]! }
  if (p.parent) change(p.doc, id, { ...base, ...at, parent: p.id })
  else { change(id, id, base); change(MAP, id, { type: 'place', ...at }) }
  refresh()
  const s = findSpace(root, id)!
  enter(s)
  say(words.spaceCreated, words.undo, () => { enter(findSpace(root, p.id) ?? root); store.remove(p.parent ? p.doc : MAP, id) })
}

/* ---------- gestures ---------- */

const PEN = 7
interface Line { color: string; points: [number, number][] }
let strokes: Line[] | null = null, penColor = P.crayons[0]!, lastTap = { x: 0, y: 0, t: 0 }
const idle: Grip = { move() {}, drop() {}, cancel() {} }

gestures(canvas, {
  touch(x, y, mouse) {
    if (typing()) (document.activeElement as HTMLElement).blur()
    // a second finger may be coming: what is chosen stays chosen while it is being touched
    const at = pressed && painter.hit(root, cam.wx(x), cam.wy(y))
    if (!at || (at.t?.o.id ?? at.s.id) !== pressed) press(null)
    closeMenu(); cam.stop(); pointer = { x, y, mouse }
    if (!strokes) return null
    const list = strokes, line: Line = { color: penColor, points: [[cam.wx(x), cam.wy(y)]] }
    list.push(line); redraw()
    return { move(x, y) { line.points.push([cam.wx(x), cam.wy(y)]); redraw() }, drop() {}, cancel() { list.splice(list.indexOf(line), 1); redraw() } }
  },
  hold(x, y) {
    if (held) return null
    const h = painter.hit(root, cam.wx(x), cam.wy(y))
    if (h) return h.t ? holdThing(h.s, h.t, x, y) : holdSpace(h.s, x, y)
    newSpace(cam.wx(x), cam.wy(y))
    return idle
  },
  mouseDrag(x, y) {
    const h = held ? null : painter.hit(root, cam.wx(x), cam.wy(y))
    return !h ? null : h.t ? lift(h.t.o, h.t.doc, x, y) : holdSpace(h.s, x, y, false)
  },
  menu(x, y) {
    if (held || strokes) return
    const h = painter.hit(root, cam.wx(x), cam.wy(y))
    closeMenu(); press(h ? (h.t?.o.id ?? h.s.id) : null)
  },
  hover(x, y) { pointer = { x, y, mouse: true }; if (held) redraw() },
  pan(dx, dy) { cam.pan(dx, dy); redraw() },
  twist() { return pressed ? reshape(pressed) : null },
  glide(x, y) { cam.glide(x, y); redraw() },
  zoom(f, x, y) { cam.zoom(f, x, y); redraw() },
  tap(x, y) {
    const now = performance.now(), twice = now - lastTap.t < 380 && Math.hypot(x - lastTap.x, y - lastTap.y) < 24
    lastTap = { x, y, t: now }
    if (held) return dropAt(x, y)
    const h = painter.hit(root, cam.wx(x), cam.wy(y))
    if (!h) return closeLook()
    if (!h.t) return enter(h.s)
    const { t, s } = h, c = painter.contentOf(t.o), w = t.w * s.R * cam.k
    if (c.tap) {
      // too small to touch its parts: get closer first
      if (c.comfort && w < c.comfort * 0.75) { cam.go({ x: s.X + t.x * s.R, y: s.Y + t.y * s.R, k: (cam.k * Math.min(360, cam.W * 0.84)) / w }); return redraw() }
      try { if (c.tap(t.o, h.u!, h.v!, env)) return redraw() } catch (e) { painter.onBroken(t.o, e) }
    }
    if (twice && t.o.type === 'note') return edit(t.o.id)
    press(t.o.id)
  },
})

/* ---------- writing in place ---------- */

let editing: { id: string; doc: string } | null = null
const inline = $<HTMLTextAreaElement>('inline')
function edit(id: string): void {
  refresh()
  const f = findThing(root, id)
  if (!f) return
  const { s, t } = f, w = Math.min(260, cam.W * 0.62), k = w / (t.w * s.R)
  editing = { id, doc: t.doc }; painter.hidden = id
  inline.value = String(t.o['text'] ?? ''); inline.hidden = false
  // the keyboard opens only if the field takes the focus right here, inside the touch
  placeEditor(); inline.focus({ preventScroll: true })
  cam.go({ x: s.X + t.x * s.R, y: s.Y + t.y * s.R + (cam.H * 0.2) / k, k }); redraw()
}
function placeEditor(): void {
  const f = findThing(root, editing!.id)
  if (!f) return
  const { s, t } = f, w = t.w * s.R * cam.k, h = painter.ratio(t.o) * w, x = cam.sx(s.X + t.x * s.R), y = cam.sy(s.Y + t.y * s.R), k = w / 250
  ctx.fillStyle = NOTE_COLORS[Number(t.o['bg'] ?? 0)] ?? '#fff'; ctx.beginPath(); ctx.roundRect(x - w / 2, y - h / 2, w, h, w * 0.04); ctx.fill()
  inline.style.width = 250 * (NOTE.width + 0.03) + 'px'; inline.style.height = (h / k) - 250 * 0.08 + 'px'
  inline.style.transform = `translate(${x - w / 2 + w * NOTE.x}px,${y - h / 2 + w * NOTE.y}px) scale(${k})`
}
inline.oninput = () => { if (editing) store.change(editing.doc, editing.id, { text: inline.value }) }
inline.onblur = () => {
  if (!editing) return
  const { id, doc } = editing, text = inline.value.trim()
  editing = null; inline.hidden = true; painter.hidden = null
  if (!text) store.remove(doc, id); else if (isUrl(text)) store.change(doc, id, fromText(text))
  redraw()
}
const nameField = $<HTMLInputElement>('name')
nameField.oninput = () => { if (here?.parent) { nameField.size = Math.max((nameField.value || words.unnamed).length, 4); store.change(here.doc, here.id, { name: nameField.value }) } }
nameField.onfocus = () => nameField.select()
nameField.onkeydown = (e) => { if (e.key === 'Enter' || e.key === 'Escape') { e.stopPropagation(); nameField.blur() } }
$('exit').onclick = () => { const s = current(); if (s.parent) enter(s.parent) }

/* ---------- adding ---------- */

const isUrl = (s: string): boolean => /^https?:\/\/\S+$/i.test(s.trim())
const anyPaper = (): number => Math.floor(Math.random() * NOTE_COLORS.length)
const fromText = (s: string): Record<string, Json> => (isUrl(s) ? { type: 'link', text: s.trim().replace(/^https?:\/\/(www\.)?/i, '').slice(0, 60), url: s.trim() } : { type: 'note', text: s.trim().slice(0, 2000), bg: anyPaper() })
const little = (): number => (Math.random() - 0.5) * 0.08

function add(fields: Record<string, Json>, scatter = true): string {
  const id = newId()
  if (dumpOpen) { change(MAP, id, { ...fields, parent: DUMP, z: Date.now() }); page.add(id); paintDump(); return id }
  const s = current(), j = () => (scatter ? ((Math.random() - 0.5) * 70) / cam.k : 0)
  change(s.doc, id, { ...fields, ...spot(s, cam.x + j(), cam.y + j(), contentOf({ id, type: String(fields['type']) }).comfort ?? 150) })
  return id
}
async function addFile(f: Blob, name: string): Promise<void> {
  const doc = dumpOpen ? MAP : current().doc
  try {
    if (f.type.startsWith('image/') && f.type !== 'image/svg+xml') {
      const { blob, aspect } = await shrink(f)
      add({ type: 'photo', ref: await store.putFile(doc, blob), aspect, name, rot: little() })
    } else if (f.size > 10e6) say(words.fileTooBig)
    else add({ type: 'file', ref: await store.putFile(doc, f), name })
  } catch { say(words.cannotOpenFile) }
}
async function paste(): Promise<void> {
  closeMenu()
  try {
    for (const c of await navigator.clipboard.read()) {
      const im = c.types.find((t) => t.startsWith('image/'))
      if (im) return await addFile(await c.getType(im), words.photo)
      if (c.types.includes('text/plain')) { const s = await (await c.getType('text/plain')).text(); if (s.trim()) { add(fromText(s)); return } }
    }
    say(words.clipboardEmpty)
  } catch { say(words.clipboardRefused) }
}
$('paste').onclick = paste
addEventListener('paste', (e) => {
  if (typing() || !e.clipboardData) return
  const files = [...e.clipboardData.files], s = e.clipboardData.getData('text')
  if (files.length) for (const f of files) void addFile(f, f.name); else if (s.trim()) add(fromText(s))
})
addEventListener('dragover', (e) => e.preventDefault())
addEventListener('drop', (e) => { e.preventDefault(); for (const f of e.dataTransfer?.files ?? []) void addFile(f, f.name) })
const picker = $<HTMLInputElement>('file')
picker.onchange = () => { for (const f of picker.files ?? []) void addFile(f, f.name); picker.value = '' }

/* the + is tapped, or held and slid onto an entry: a single gesture */
const icon = { space: '<path d="M4 12c0-5 4-8 9-7s8 4 7 9-5 6-9 5-7-3-7-7z"/><path d="M12 9v6M9 12h6"/>', draw: '<path d="M3 17c3-8 6-10 7-7s-3 8 0 8 4-7 6-7 0 5 5 4"/>', photo: '<rect x="3" y="5" width="18" height="14" rx="3"/><circle cx="9" cy="10" r="1.600"/><path d="M4 17l5-4 3 2 4-4 5 5"/>', write: '<path d="M5 6h14M5 12h14M5 18h8"/>' }
const entry = (label: string, act: () => void, svg?: string): HTMLButtonElement => {
  const b = button(label, () => { closeMenu(); act() }, svg ? 'wide' : '')
  if (svg) b.insertAdjacentHTML('afterbegin', `<svg viewBox="0 0 24 24">${svg}</svg>`)
  return b
}
async function addContent(id: string): Promise<void> { try { const c = await contents.get(id); add({ type: id, ...c.create?.(env) }, false) } catch { say(words.needsNetwork) } }
const fillMenu = (): void => $('menu').replaceChildren(
  ...games.list().map((g) => entry(g.name?.() ?? g.id, () => { void games.get(g.id).then(redraw, () => {}); add({ type: 'game', game: g.id }, false) })),
  ...contents.list().filter((c) => using.menu.includes(c.id)).map((c) => entry(c.name?.() ?? c.id, () => void addContent(c.id))),
  entry(words.newSpace, () => newSpace(), icon.space), entry(words.draw, startDrawing, icon.draw), entry(words.photoOrFile, () => picker.click(), icon.photo),
  entry(words.write, () => edit(add({ type: 'note', text: '', bg: anyPaper() }, false)), icon.write),
)
fillMenu()
let sliding = false
const openMenu = (v: boolean): void => { $('menu').hidden = !v; $('plus').setAttribute('aria-expanded', String(v)) }
function closeMenu(): void { openMenu(false) }
const under = (e: PointerEvent): Element | null | undefined => document.elementFromPoint(e.clientX, e.clientY)?.closest('#menu button')
$('plus').onpointerdown = (e) => { try { (e.target as Element).releasePointerCapture(e.pointerId) } catch { /* it was not captured */ } sliding = !!$('menu').hidden; openMenu(sliding); press(null); hush() }
$('plus').onclick = (e) => { if (e.detail === 0) openMenu(!!$('menu').hidden) }
addEventListener('pointermove', (e) => { if (sliding) { const b = under(e); for (const k of $('menu').children) k.classList.toggle('on', k === b) } })
addEventListener('pointerup', (e) => { if (!sliding) return; sliding = false; for (const k of $('menu').children) k.classList.remove('on'); (under(e) as HTMLElement | null)?.click() })
addEventListener('pointercancel', () => { sliding = false })

/* ---------- colour: one for everybody and, if you like, one only for you ---------- */

let onlyMe = false
/** The space being coloured from outside, without going in. */
let coloring: string | null = null
const text = (label: string, act: () => void, pressed?: boolean, cls = ''): HTMLButtonElement => button(label, () => { act(); redraw(); if (!$('look').hidden) paintLook() }, 'text ' + cls, pressed)
const mine = (s: Space, color: string | null): void => change(MAP, `mine_${s.id}`, { type: 'mine', color })
let painted = ''
function paintLook(): void {
  const s = (coloring && findSpace(root, coloring)) || current(), colors = $('colors'), options = $('options'), keep = colors.scrollLeft
  // buttons replaced under a finger lose the tap: they change only when what they show does
  const now = JSON.stringify([s.id, colorOf(s), s.mine, s.people > 1, onlyMe, !!strokes, penColor, sheet()])
  if (now === painted && options.childElementCount + colors.childElementCount) return
  painted = now
  const pick = (act: () => void) => () => { act(); paintLook(); redraw() }
  options.hidden = !strokes && !s.parent
  if (strokes) {
    colors.replaceChildren(...[...P.crayons, '#a5a0b8'].map((c, i) => crayonButton(words.crayon(i + 1), c, penColor === c, pick(() => { penColor = c }))))
    options.replaceChildren(text(words.undoStroke, () => strokes?.pop()), text(words.done, endDrawing, undefined, 'hot last'))
  } else if (!s.parent) colors.replaceChildren(...P.sheets.map((c, i) => sheetButton(words.sheet(i + 1), c, sheet() === c, pick(() => change(MAP, 'sheet', { type: 'sheet', color: c })))))
  else {
    colors.replaceChildren(...P.crayons.map((c, i) => crayonButton(words.color(i + 1), c, colorOf(s) === c, pick(() => { if (onlyMe) mine(s, c); else { change(s.doc, s.id, { color: c }); if (s.mine) mine(s, null) } }))))
    options.replaceChildren(...(s.people > 1 ? [text(words.forEverybody, () => { onlyMe = false; if (s.mine) mine(s, null) }, !onlyMe), text(words.onlyForMe, () => { onlyMe = true }, onlyMe)] : []),
      text(words.deleteSpace, () => { closeLook(); deleteSpace(s) }, undefined, 'last'))
  }
  colors.scrollLeft = keep
}
function closeLook(): void { if ($('look').hidden || strokes) return; coloring = null; $('look').hidden = true; $('dock').hidden = !!held; $('crayon').setAttribute('aria-expanded', 'false') }
$('crayon').onclick = () => {
  if (strokes) return endDrawing()
  if (held) letGo()
  if (!$('look').hidden) return closeLook()
  openLook(null)
}
function openLook(id: string | null): void {
  closeMenu(); hush(); press(null); coloring = id
  onlyMe = !!((id && findSpace(root, id)) || current()).mine; $('look').hidden = false; $('dock').hidden = true; $('crayon').setAttribute('aria-expanded', 'true'); paintLook()
}

/* ---------- drawing ---------- */

function startDrawing(): void { strokes = []; canvas.classList.add('pen'); $('dock').hidden = true; $('look').hidden = false; paintLook() }
function endDrawing(): void {
  const lines = strokes!.filter((l) => l.points.length > 1)
  strokes = null; canvas.classList.remove('pen'); $('look').hidden = true; $('dock').hidden = false; redraw()
  if (!lines.length) return
  const p = lines.flatMap((l) => l.points), xs = p.map((a) => a[0]), ys = p.map((a) => a[1]), low = (v: number[]) => v.reduce((a, b) => Math.min(a, b)), high = (v: number[]) => v.reduce((a, b) => Math.max(a, b))
  const x0 = low(xs), y0 = low(ys), W = high(xs) - x0, H = high(ys) - y0, w = Math.max(W, H * 0.25, 8 / cam.k), cx = x0 + W / 2, s = painter.spaceAt(root, cx, y0 + H / 2)
  const short = (v: number) => Math.round(v * 1000) / 1000
  change(s.doc, newId(), {
    type: 'drawing', parent: s.id, x: (cx - s.X) / s.R, y: (y0 + H / 2 - s.Y) / s.R, w: w / s.R, z: Date.now(), thick: PEN / (w * cam.k), aspect: Math.max(H / w, 0.05),
    strokes: lines.map((l): Stroke => [l.color, ...l.points.flatMap(([x, y]) => [short((x - cx) / w + 0.5), short((y - y0) / w)])]),
  })
}

/* ---------- dump ---------- */

let dumpOpen = false, showAll = false
const page = new Set<string>(), dumpText = $<HTMLTextAreaElement>('dumpText')
const dumped = (): Obj[] => { const d = store.doc(MAP); return d ? Object.keys(d.objects).map((id) => read(d, id)).filter((o) => o?.['parent'] === DUMP).sort((a, b) => Number(b!['z'] ?? 0) - Number(a!['z'] ?? 0)) as Obj[] : [] }
function paintDump(): void {
  const list = dumped()
  dumpText.hidden = $('dumpDock').hidden = showAll
  $('dumpAll').textContent = showAll ? words.newPage : words.seeAll(list.length)
  $('grid').replaceChildren(...list.filter((o) => showAll || page.has(o.id)).map((o) => {
    const b = button('', () => { closeDump(); take(o, MAP) }), k = document.createElement('canvas')
    k.width = k.height = 260
    const p = new Painter(k.getContext('2d')!, cam, { ...env, me: env.me, image: (_id, ref, w) => images.get(MAP, ref, w) }, contentOf), h = p.ratio(o)
    p.thing(o, 130, 130, Math.min(236, 236 / h))
    b.append(k); b.setAttribute('aria-label', words.take(contentOf(o).describe(o)))
    return b
  }))
}
function saveDump(): void { const v = dumpText.value; if (!v.trim()) return; dumpText.value = ''; const id = newId(); change(MAP, id, { ...fromText(v), parent: DUMP, z: Date.now() }); page.add(id); if (dumpOpen) paintDump() }
function closeDump(): void { saveDump(); dumpOpen = false; $('dump').hidden = true; redraw() }
dumpText.onblur = saveDump
$('toDump').onclick = () => { closeMenu(); hush(); press(null); dumpOpen = true; page.clear(); showAll = false; $('dump').hidden = false; paintDump() }
$('dumpClose').onclick = closeDump
$('dumpAll').onclick = () => { saveDump(); showAll = !showAll; page.clear(); paintDump() }
$('dumpPaste').onclick = paste
$('dumpFile').onclick = () => picker.click()

/* ---------- profile and settings ---------- */

const settings: SettingsHost = {
  crayons: P.crayons, demo,
  profile() { const m = store.object(MAP, 'me'); return { name: String(m?.['name'] ?? ''), color: String(m?.['color'] ?? '#ffffff') } },
  setProfile(p) { change(MAP, 'me', p); void introduce() },
  far: () => (far ? { name: storages.list().find((s) => s.id === using.far)?.name?.() ?? using.far, connected: !!store.far?.signedIn(), connect } : null),
  languages: languages.list().map((l) => ({ id: l.id, name: l.name?.() ?? l.id })),
  setLanguage(id) { void languages.get(id).then(changeLanguage) },
  exportAll() {
    void exportAll(store).then((b) => { const a = document.createElement('a'), u = URL.createObjectURL(b); a.href = u; a.download = `spaces-${new Date().toISOString().slice(0, 10)}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(u), 10_000) })
  },
  importAll(f) { importAll(store, f).then(() => { closeSettings(); cam.enter(current().parent ?? root); redraw(); say(words.copyRestored) }, (e: Error) => say(e.message)) },
}
/** Everything already on screen is said again; the rest reads its words when it shows them. */
function changeLanguage(l: Language): void {
  speak(l)
  try { localStorage.setItem(LANGUAGE, l.id) } catch { /* it lasts until the page is closed */ }
  hush(); fillPage(); fillMenu(); listed = painted = ''; stale = true
  if (here) showHere(true)
  if (!$('settings').hidden) openSettings(settings)
  redraw()
}
function closeSettings(): void { (document.activeElement as HTMLElement | null)?.blur(); $('settings').hidden = true }
$('me').onclick = () => { ready(); closeMenu(); press(null); hush(); openSettings(settings) }
$('settingsClose').onclick = closeSettings
/** In shared spaces the others see my name and my colour. */
async function introduce(): Promise<void> {
  const { name, color } = settings.profile()
  if (!name) return
  for (const id of store.ids()) {
    const me = store.people(id).find((p) => p.me)
    if (!me || id === MAP || store.people(id).length < 2) continue
    const d = await store.load(id).catch(() => undefined), old = d && read(d, `person_${me.id}`)
    if (d && (old?.['name'] !== name || old['color'] !== color)) store.change(id, `person_${me.id}`, { type: 'person', name, color })
  }
}

/* ---------- the far storage: optional, asked for only when it is needed ---------- */

let far: StorageProvider | null = null
const FAR = 'spaces.far'
const remembered = (): boolean => { try { return localStorage.getItem(FAR) === far?.id } catch { return false } }
const ready = (): void => { far?.prepare?.().catch(() => {}) }
const failed = (e: unknown): void => { say(e instanceof Error ? e.message : String(e)); showFar() }
/** Sharing shows on a space of the map: what is inside follows it. */
function showFar(): void {
  const top = !!here?.parent && !here.parent.parent
  $('share').hidden = !far || !top; $('cloud').hidden = !far || !!here?.parent || !remembered() || far.signedIn()
}
async function connected(): Promise<void> {
  try { localStorage.setItem(FAR, far!.id) } catch { /* it will be asked again next time */ }
  if (store.far !== far) store.connect(far)
  showFar(); if (!$('settings').hidden) openSettings(settings)
  await store.sync(); void introduce(); images.retry(); redraw()
}
// signIn first, with nothing before it: Google's window opens only straight from the tap
function connect(): void { far!.signIn().then(connected).then(() => say(words.connected), failed) }
$('cloud').onclick = connect
$('share').onclick = () => {
  const s = current()
  if (!far?.sharing) return
  if (!far.signedIn()) return void far.signIn().then(connected).then(() => say(words.connectedTapAgain), failed)
  far.sharing.invite(s.id, s.name || words.unnamed).then(({ link }) => say(words.shareFolder, words.copyLink, () => {
    if (navigator.share && matchMedia('(pointer: coarse)').matches) navigator.share({ title: s.name || words.unnamed, url: link }).catch(() => {})
    else navigator.clipboard.writeText(link).then(() => say(words.linkCopied), () => say(link, undefined, undefined, { stay: true }))
  }, { stay: true }), failed)
}
async function join(id: string): Promise<void> {
  await connected(); refresh()
  const place = store.doc(MAP)?.objects[id]
  if (!place || place[DELETED]?.[0]) {
    store.trashed = new Set([...store.trashed].filter((k) => k !== id))
    const home = cam.home(root)
    change(MAP, id, { type: 'place', ...freeSpot(root, home.x, home.y, 150), [DELETED]: false })
    if (!store.has(id)) await store.sync()
  }
  refresh(); const s = findSpace(root, id); if (s) enter(s)
}
function invited(invite: string): void {
  if (!far?.sharing) return say(words.cannotOpenInvite)
  ready(); say(words.invited, words.enter, () => { far!.sharing!.accept(invite).then((r) => join(r.id)).catch((e) => { failed(e); setTimeout(() => invited(invite), 4000) }) }, { stay: true })
}
async function startFar(): Promise<void> {
  const invite = new URLSearchParams(location.hash.slice(1)).get('invite')
  if (!demo && storages.has(using.far)) {
    far = await storages.get(using.far)
    const back = await far.finishRedirect?.()
    if (back) return 'id' in back ? join(back.id) : invited(back.invite)
    if (remembered()) ready()
    showFar()
  }
  if (invite) { history.replaceState(null, '', location.pathname + location.search); invited(invite) }
}
const POLL = 15_000
setInterval(() => { if (!document.hidden && store.far) { showFar(); void store.sync() } }, POLL)

/* ---------- keyboard ---------- */

addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (editing) return inline.blur()
    if (!$('settings').hidden) return closeSettings()
    if (dumpOpen) return closeDump()
    if (pressed) return press(null)
    if (held) return letGo()
    if (strokes) return endDrawing()
    if (!$('menu').hidden) return closeMenu()
    if (!$('look').hidden) return closeLook()
    return $('exit').click()
  }
  if (dumpOpen || !$('settings').hidden || typing()) return
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); return undoLast() }
  const m = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, [number, number]>)[e.key]
  if (m) cam.go({ x: cam.x + (m[0] * cam.W * 0.3) / cam.k, y: cam.y + (m[1] * cam.H * 0.3) / cam.k, k: cam.k })
  if (e.key === '+' || e.key === '=') cam.zoom(1.3, cam.W / 2, cam.H / 2)
  if (e.key === '-') cam.zoom(1 / 1.3, cam.W / 2, cam.H / 2)
  redraw()
})

/* ---------- start ---------- */

let lastError = ''
store.onError = (e) => { const m = e instanceof Error ? e.message : String(e); if (m !== lastError) { lastError = m; say(m) } }
if (!demo) store.notes = (() => { try { return localStorage } catch { return null } })()
// only the map: what is inside the spaces can wait, and must not be able to stop it
await store.open(MAP).catch(store.onError)
if (unsaved) say(words.cannotSave, undefined, undefined, { stay: true })
// spaces deleted last time: the moment for undoing is over
{ const m = store.doc(MAP), gone = m ? Object.keys(m.objects).filter((id) => m.objects[id]!['type']?.[0] === 'place' && m.objects[id]![DELETED]?.[0]) : []; store.trashed = new Set(gone); for (const id of gone) if (store.has(id)) store.forget(id).catch(store.onError) }
if (!demo && 'BroadcastChannel' in globalThis) {
  const tabs = new BroadcastChannel('spaces')
  store.onSaved = (id) => tabs.postMessage(id)
  tabs.onmessage = (e) => { if (typeof e.data === 'string') store.reload(e.data).catch(store.onError) }
}
document.addEventListener('visibilitychange', () => { void (document.hidden ? store.flush() : store.sync()) })
addEventListener('pagehide', () => void store.flush())
addEventListener('resize', resize)
resize()
document.fonts.load('600 20px "Playpen Sans"').then(() => document.fonts.load('600 20px Figtree')).then(() => { forgetWraps(); redraw() }, () => {})
if (import.meta.env.PROD && 'serviceWorker' in navigator && !demo) {
  void navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready).then((r) => r.active?.postMessage('fill'))
}

startFar().catch(failed)

/** Read only: what a test, or a curious person in the console, can know about the map. */
const state = () => {
  refresh()
  const spaces = [], items = []
  for (const s of all(root)) {
    const path = pathOf(s).map((k) => k.name || words.unnamed).join(' / ')
    if (s.parent) spaces.push({ path, name: s.name || words.unnamed, x: cam.sx(s.X), y: cam.sy(s.Y), r: s.R * cam.k, open: painter.openness(s), shared: s.people > 1, colAll: s.color, colMine: s.mine, seen: colorOf(s) })
    for (const t of s.things) if (t.o.id !== held?.o.id) { const w = t.w * s.R * cam.k; items.push({ id: t.o.id, in: path, type: t.o.type, text: painter.contentOf(t.o).describe(t.o), x: cam.sx(s.X + t.x * s.R), y: cam.sy(s.Y + t.y * s.R), w, h: painter.ratio(t.o) * w, o: t.o }) }
  }
  return { here: pathOf(current()).map((k) => k.name || words.unnamed).join(' / '), zoom: cam.k, moving: !cam.still || flying.length > 0, held: held ? contentOf(held.o).describe(held.o) : null, dump: dumped().length, spaces, items, read: [...store.ids()].filter((id) => store.loaded(id)), pictures: images.size }
}
declare global { interface Window { spaces: { state: typeof state; flush: () => Promise<void> } } }
window.spaces = { state, flush: () => store.flush() }
