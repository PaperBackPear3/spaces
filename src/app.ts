import '@fontsource/playpen-sans/latin-600.css'
import '@fontsource/figtree/latin-400.css'
import '@fontsource/figtree/latin-600.css'
import './ui/style.css'
import type { Passing } from './core/passing.ts'
import { contents, cover, games, hands, languages, live, looks, photo, practice, preview, show, storages, themes, using } from './composition.ts'
import { NOTE, noteColor, unknown, waiting, type Stroke } from './content/basic.ts'
import { gameCard } from './content/game-card.ts'
import { forgetWraps } from './content/paper.ts'
import { Clock, DELETED, newId, read, type Doc, type Json, type Obj } from './core/document.ts'
import { kindOf } from './core/kinds.ts'
import { clamp } from './core/math.ts'
import { Store } from './core/store.ts'
import { tabs } from './core/tabs.ts'
import { choose, language, speak, words } from './core/words.ts'
import { Camera } from './map/camera.ts'
import { arrange } from './map/arrange.ts'
import { gestures, type Grip, type Twist } from './map/gestures.ts'
import { Images, shrink } from './map/images.ts'
import { body } from './map/outline.ts'
import { Painter, turned } from './map/painter.ts'
import { Throw, type Speed } from './map/throw.ts'
import { byOrder, orders, type Border, type Setting } from './map/tiles.ts'
import { View, type Goal } from './map/view.ts'
import type { Rect } from './map/pack.ts'
import { summary } from './map/glimpse.ts'
import { Opening } from './map/opening.ts'
import { Kept, collect, forMe, insideOf, type Row } from './map/outside.ts'
import { arriving } from './content/arriving.ts'
import { dayOfDate } from './content/lines.ts'
import { between, keyOf, MOST, pinsOf, readPoses, type Pin } from './map/pins.ts'
import { DUMP, MAP, all, aside, build, colorOf, findBrief, findSpace, findThing, pathOf, place, put, unit, wear, type Dressed, type Frame, type Head, type Space, type Thing } from './map/scene.ts'
import { NotMine, belongs, canTake, keepWith } from './map/big.ts'
import { ties } from './map/ties.ts'
import { NotShown, transplant, type Place } from './map/transplant.ts'
import type { Choice, Content, Env, Face } from './ports/content.ts'
import type { Room } from './ports/hands.ts'
import type { Language } from './ports/language.ts'
import type { StorageProvider } from './ports/storage.ts'
import type { Recipe, Theme } from './ports/theme.ts'
import { Away } from './ports/viewer.ts'
import { copied } from './previews/clipboard.ts'
import { exportAll, importAll } from './core/backup.ts'
import { bars, hideAround, placeAround, showAround, showMenu, type Action, type Box, type Point } from './ui/around.ts'
import { handsOver } from './ui/hands.ts'
import { icons } from './ui/icons.ts'
import { lookMenu } from './ui/look.ts'
import { frames, inner, MOST as PANES, TITLE } from './ui/frames.ts'
import { paneTitles } from './ui/panes.ts'
import { pick } from './ui/pick.ts'
import { pinRow, type Target } from './ui/pins.ts'
import { asOne, undoLast, undoable } from './ui/undo.ts'
import { writer } from './ui/writer.ts'
import { linesSheet } from './ui/lines.ts'
import { agenda as agendaPanel } from './ui/agenda.ts'
import { avatar, openSettings, showAbout, showSizes, showSync, type Gesture, type SettingsHost } from './ui/settings.ts'
import { Watch } from './core/watch.ts'
import { mend, onlyIn } from './core/mixed.ts'
import { NOBODY, NotYours, Whose, half, unfinished } from './core/whose.ts'
import { $, button, cannot, crayonButton, failed, fillPage, hush, say, sheetButton, typing } from './ui/dom.ts'

/* ---------- what the app is made of ---------- */

/** The step to begin with, when this page is the map to practise on (`?learn`): how the app works, by doing it. Otherwise `null`. */
const learning = ((asked) => (asked.has('learn') ? Number(asked.get('learn')) || 0 : null))(new URLSearchParams(location.search))
// that map too is an example: in memory, with nothing of the device read or written
const demo = learning !== null || new URLSearchParams(location.search).has('demo') || 'demo' in document.documentElement.dataset // the preview is a page that can only be the demo
const DEVICE = 'spaces.device'
/** The far storage in use. */
const FAR = 'spaces.far'
/** An invite one has said yes to, until one is in: the page may have to be opened again in between. */
const INVITE = 'spaces.invite'
const device = (() => { try { const k = localStorage.getItem(DEVICE) ?? newId().slice(0, 8); localStorage.setItem(DEVICE, k); return k } catch { return newId().slice(0, 8) } })()
/** The one chosen in the settings, otherwise the browser's. It comes before everything else: what follows may already have something to say. */
const LANGUAGE = 'spaces.language'
const chosen = (() => { try { return localStorage.getItem(LANGUAGE) } catch { return null } })()
speak(await languages.get(choose([...(chosen ? [chosen] : []), ...navigator.languages], languages.list().map((l) => l.id), using.language)))
fillPage()
/** Without the device storage (private windows, a full disk) the app still works, until it is closed. */
let unsaved = false
const nearest = async (): Promise<StorageProvider> => { try { const s = await (learning !== null ? practice(learning) : storages.get(demo ? 'demo' : using.near)); await s.signIn(); return s } catch (e) { console.error(e); unsaved = true; return storages.get('memory') } }
/** What this app keeps outside the documents. `label` is whose they are now: of an account that is already coming in, its permission stays. */
function wipe(label: string): void {
  const storage = label.includes(':') ? label.slice(0, label.indexOf(':')) : '', stays = (k: string): boolean => k === DEVICE || k === INVITE || (!!storage && k.startsWith(`spaces.${storage}.`))
  for (const kept of [() => localStorage, () => sessionStorage]) try { for (const k of Object.keys(kept())) if (k.startsWith('spaces.') && !stays(k)) kept().removeItem(k) } catch { /* nothing was kept */ }
  if (storage) try { localStorage.setItem(FAR, storage) } catch { /* it will be asked again */ }
}
const [near, usual] = await Promise.all([nearest(), themes.get(using.theme), ...themes.list().map((t) => themes.get(t.id))])
let theme = looks.of(usual), P = theme.palette
const dress = (): void => { P = theme.palette; for (const [k, v] of Object.entries(theme.css)) document.documentElement.style.setProperty(k, v) }
dress()

/** The page was closed while everything was going away: before anything else, the rest goes too. */
const halfway = demo ? null : unfinished(await near.label?.read().catch(() => null) ?? null)
if (halfway !== null) wipe(halfway)

const store = new Store(near, new Clock(device))
const canvas = $<HTMLCanvasElement>('map'), ctx = canvas.getContext('2d', { alpha: false })!
/** The screen; and what shows of the map on it: one view, or several panes. Everything below works on the one in use, whichever it is. */
const screen = { W: 1, H: 1 }
let view = new View(), views: View[] = [view], many = false
let { cam, tiles, root } = view, stale = true, here: Space | null = null
function use(v: View): void { view = v; ({ cam, tiles, root } = v); painter.cam = cam; painter.bars = v.bars }
/** Does something in another one, and comes back. */
function within<T>(v: View, f: () => T): T { const was = view; if (v === was) return f(); use(v); try { return f() } finally { use(was) } }

const images = new Images((doc, ref, far) => (far ? store : store.near).getFile(doc, ref), () => { redraw(); if (lacking.size) showPins(); if (dumpOpen) paintDump(); if (!$('look').hidden) paintLook() })
/** How the storage calls the person whose things are here, the same on all their devices and in every space. It is on the label of this device, so it is known without a network too. */
let account: string | undefined
const self = (doc: string): string | undefined => account ?? store.people(doc).find((p) => p.me)?.id
/** Who is in each space is known only after the first round with the storage; who has none is alone. */
const known = (): boolean => demo || !remembered() || (firstRound && !!store.far?.signedIn())
/** Told once for the people of a space: cards ask at every frame. */
const faces = new WeakMap<object, Map<string, Face>>()
const env: Env = {
  get theme() { return theme },
  /** The same on all my devices once the map is shared between them. */
  get me() { return String(store.object(MAP, 'me')?.['who'] ?? device) },
  mine(id) { const f = findThing(root, id), p = f && self(f.t.doc); return p && p !== env.me ? [p, env.me] : [env.me] },
  change(id, fields) { const f = whole(id); if (f) (choosing ? revise : store.change.bind(store))(f.doc, id, fields) },
  image(id, ref, w) {
    // what is in the hand does not grow with the map
    if (held && inHand(id)) return images.get(whole(id)?.doc ?? held.doc, ref, w * D)
    const f = findThing(root, id), far = f ? undefined : findBrief(root, id)
    // a space seen from outside shows what is already here: looking at the map asks nothing of anybody
    if (far) return images.get(far.t.doc, ref, w * D, false)
    const top = f && findSpace(root, f.t.doc)
    const stays = !f || cam.meets(f.s.table.X + f.t.x * f.s.table.R, f.s.table.Y + f.t.y * f.s.table.R, f.t.w * f.s.table.R)
    return images.get(f?.t.doc ?? MAP, ref, stays ? (w * D * cam.aim.k) / cam.k : 0, !top || painter.openness(top) > 0)
  },
  asks: (id, ref) => { const f = findThing(root, id); return !!f && asks(f.t.doc) && images.missing(f.t.doc, ref) },
  notify: (text) => say(text),
  edit: (id) => edit(id),
  recolor: (id) => openLook(id),
  copy(text) { navigator.clipboard.writeText(text).then(() => say(words.copied), () => say(text, undefined, undefined, { stay: true })) },
  save(id) { const f = whole(id); if (f) void saveFile(f.o, f.doc) },
  view(id) { const f = whole(id); if (f) void openFile(f.o, f.doc) },
  closer(id) { const f = findThing(root, id); if (f) closer(f.s, f.t) },
  play(id) { play(id); const f = findThing(root, id); if (f) nearEnough(f.s, f.t) },
  playing: (id) => playing === id,
  page: (way) => far?.large?.page(way) ?? null,
  beside(id) {
    const f = findThing(root, id) ?? findBrief(root, id)
    if (f) return f.s.ready ? f.s.things : f.s.brief?.things ?? []
    const o = whole(id)?.o; return o ? [{ o }] : []
  },
  open: (id, day = '', now = false) => openLines(id, day, now),
  opened: (id) => (lines.on?.id === id ? lines.on.day : null),
  face(id, who) {
    const s = findThing(root, id)?.s
    if (!s || s.people < 2) return undefined
    let l = faces.get(s.who)
    if (!l) faces.set(s.who, (l = new Map()))
    const was = l.get(who)
    if (was) return was
    // who is not in any more has left their name here
    const there = s.who.get(env.mine(id).includes(who) ? self(s.doc) ?? who : who), gone = there ? undefined : store.object(s.doc, `person_${who}`), name = there?.name ?? (typeof gone?.['name'] === 'string' ? gone['name'].slice(0, 60) : ''), color = there?.color ?? (/^#[0-9a-f]{6}$/i.test(String(gone?.['color'])) ? String(gone!['color']) : '#d9d5e3')
    const f = { name, color, letter: ([...name][0] ?? '?').toUpperCase() }
    l.set(who, f)
    return f
  },
}
contents.add({ id: 'game', load: async () => gameCard(games, () => redraw(), (o) => { const f = findThing(root, o.id); return !f || f.s.people > 1 || known() ? f?.s.people ?? 1 : undefined }) })
const hide = (...ids: readonly string[]): void => { painter.hidden = new Set(ids) }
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
painter.wearOf = (o) => (findThing(root, o.id) ?? findBrief(root, o.id))?.t.wear ?? (o['theme'] ? looks.of(o['theme']) : theme)
view.bars = painter.bars = bars

/* ---------- spaces are read when one gets near them: until then, their name and colour are enough ---------- */

/** Written while drawing, only to be quicker at the next opening. Not when this device has been emptied: it says the names of what was here. */
function drawn(key: string, what: () => string): void { if (!demo && !emptied && !store.over()) try { localStorage.setItem(key, what()) } catch { /* it is only quicker with it */ } }
/** Everything has gone from this device, and the page is about to be opened again. */
let emptied = false
const HEADS = 'spaces.heads', heads = new Map<string, Head>(), unreadable = new Set<string>(), summed = new Map<string, string>()
if (!demo) try { for (const [id, h] of Object.entries(JSON.parse(localStorage.getItem(HEADS) ?? '{}') as Record<string, Head>)) heads.set(id, h) } catch { /* only a shortcut: they come from the spaces */ }
function need(id: string): void {
  if (store.loaded(id) || unreadable.has(id)) return
  store.load(id).catch((e) => { if (unreadable.has(id)) return; unreadable.add(id); console.error(id, e); failed(words.cannotOpen(heads.get(id)?.name ?? '')) })
}
/** Read once only to know what shows from outside, or in a circle, one after the other. One that cannot be read shows its name, and says why when somebody goes there. */
const looking = new Set<string>()
let inTurn: Promise<unknown> = Promise.resolve()
function lookInto(id: string): void {
  if (looking.has(id) || unreadable.has(id)) return
  looking.add(id); inTurn = inTurn.then(async () => { if (findSpace(root, id)?.wear.inside || pinned.some((p) => p.doc === id)) await store.load(id); else looking.delete(id) }).catch((e) => console.error(id, e))
}
function keepHeads(): void {
  let news = false
  // those at hand show what they have in every look; the ones inside another space are known by the same means
  pinned = pinsOf(store.doc(MAP)); const top = new Set(root.spaces.map((s) => s.id)), kept = new Set(pinned.map((p) => p.id)), deep = pinned.filter((p) => !top.has(p.id) && top.has(p.doc)), there = new Set(top)
  for (const p of deep) if (findSpace(root, p.id)) there.add(p.id); else if (store.has(p.doc) && !store.loaded(p.doc)) { if (heads.has(p.id)) there.add(p.id); else lookInto(p.doc) }
  for (const s of [...root.spaces, ...deep.flatMap((p) => findSpace(root, p.id) ?? [])]) {
    const { id, ready, name, color } = s, h = heads.get(id), shows = (s.wear.inside || kept.has(id)) && !s.shut, look = s.dress && { theme: s.dress }
    if (!ready) {
      if (!h) need(id)
      else if (!shows && h.inside) { heads.set(id, { name: h.name, color: h.color, ...(h.theme && { theme: h.theme }) }); news = true }
      else if (shows && !h.inside) lookInto(id)
      continue
    }
    const now = `${store.rev(s.doc)} ${shows}`
    if (summed.get(id) === now && h) continue
    // what is not seen from outside is not written outside either
    const head: Head = { name, color, ...look, ...(shows && { inside: summary(s, (o, t) => painter.ratio(o, t), (o) => painter.contentOf(o).brief?.(o) ?? o) }) }
    summed.set(id, now)
    if (JSON.stringify(head) !== JSON.stringify(h)) { heads.set(id, head); news = true }
  }
  for (const id of heads.keys()) if (!there.has(id)) { heads.delete(id); summed.delete(id); news = true }
  pinned = pinned.filter((p) => there.has(p.id)).slice(0, MOST)
  if (news) drawn(HEADS, () => JSON.stringify(Object.fromEntries(heads))) // otherwise they will be read from the spaces
}

/** A look given to a space counts for everybody who is in it, unless one has another only for oneself; `plain` hides those that others have given in there. */
const byOther = (k: Dressed): boolean => !!k.dress && (k.dress as { by?: Json }).by !== env.me
const theirs = (k: Dressed, people: number): boolean => byOther(k) && (people > 1 || store.sealed(k.doc))
/** What is hidden is so also before the storage has said who is in there, and without a connection. */
const wornBy = (k: Dressed, plain: boolean): Theme | null => { k.worn = k.own === 'around' ? null : k.own ?? (plain && byOther(k) ? null : k.dress); return k.worn ? looks.of(k.worn) : null }

/** The spaces at hand that can be shown now, in order. */
let pinned: readonly Pin[] = []

/* ---------- in some looks the spaces are tiles: where they are on screen is worked out, and what is written of them does not change ---------- */

const TILES = 'spaces.tiles'
if (!demo) try { tiles.load(localStorage.getItem(TILES) ?? '[]') } catch { /* only how they were cut: they are cut again */ }
/** Are the spaces in that one laid as tiles? Each has its own way. */
const tiled = (s: Space = current()): boolean => s.wear.tiles !== null
/** Is it one that fills the screen when one is in it? Then the view stops on all of it. */
const fills = (s: Space = current()): boolean => !!s.tile || tiled(s)
const setting = (): Setting => ({ ...view.area, top: view.pane ? 0 : bars.top, bottom: view.pane ? 0 : bars.bottom, slow: view.moving, small: view.pane, gap: (s) => s.wear.tiles, ratio: (s, i) => painter.ratio(s.things[i]!.o, s.things[i]!.wear), calm: calm() })
const tiling = (): boolean => [...view.laidOut.values()].includes(true)
/** One step of those that are moving. The view stays on the one it is in, or is going to. */
function slide(): void {
  const { x, y, k } = cam.aim, s = painter.spaceAt(view.base, x, y, k), was = { X: s.X, Y: s.Y, R: s.R }, arriving = painter.spaceAt(view.base, cam.x, cam.y) !== s
  tiles.lay(root, setting()); measureView()
  if (s.parent && (s.X !== was.X || s.Y !== was.Y || s.R !== was.R)) cam.follow(was, s, arriving)
}
/** How much there is in the place of a pane, after it has been laid. */
const measureView = (): void => view.measure(fills(view.base), (s, i) => painter.ratio(s.things[i]!.o, s.things[i]!.wear))
/** Where a space being carried would go between two others, instead of into one. */
function borderAt(x: number, y: number, moving: ReadonlySet<string>): Border | null {
  const p = painter.spaceAt(view.base, x, y)
  return tiled(p) ? tiles.border(p, x, y, moving, ((p.wear.tiles ?? 0) + 10) / cam.k, 64 / cam.k, setting()) : null
}
/** After all the others. */
const last = (p: Space, n = 1): number[] => orders([...p.spaces].sort(byOrder).at(-1), undefined, n)

/* ---------- redrawing: only when something changed ---------- */

let dirty = false, scheduled = false, D = 1
function redraw(): void { dirty = true; if (!scheduled) { scheduled = true; requestAnimationFrame(frame) } }
function frame(t: number): void {
  scheduled = false
  const from = performance.now()
  for (const v of views) if (v.step(performance.now()) || v.cam.step(t)) dirty = true
  if (!many && views.length > 1 && !view.moving) { views = [view]; view.place = null }
  if (carrying) hover(t)
  if (goingOn()) dirty = true
  if (dirty) { dirty = false; paint(); guests.follow(); gauge?.(t, from, painter.moving || (plain && inMotion())) }
  // what is in a pane has changed: once the hand is still, all of it is seen again
  if (many && !engaged() && !returning) for (const v of views) if (!v.moving && !v.tiles.moving) v.cam.back()
  if (goingOn() || carrying || views.some((v) => !v.cam.still)) { scheduled = true; requestAnimationFrame(frame) }
  // drawn from pictures because the view was moving: a moment after the last push, as it is
  else { clearTimeout(quiet); quiet = window.setTimeout(painter.moving ? redraw : prepare, PUSH); gatherSoon() }
}
/** What will be needed at the first frame of the next movement, a little at a time and only while nothing happens. */
function prepare(): void { if (!scheduled && !document.hidden && painter.stills.prepare()) quiet = window.setTimeout(prepare, 16) }
addEventListener('visibilitychange', () => { if (document.hidden) painter.stills.clear() })
/** Fingers or a wheel have moved the view: for how long it counts as moving, and when it was. */
const PUSH = 90
let pushed = -Infinity, quiet = 0
const inMotion = (): boolean => performance.now() - pushed < PUSH || views.some((v) => v.moving || !v.cam.still)
/** Only with `?speed` in the address: how fast it goes, and the map drawn without stills, to compare. */
let gauge: ReturnType<typeof import('./ui/speed.ts')['speed']> | undefined, plain = false, times: () => object = () => ({})
if (new URLSearchParams(location.search).has('speed')) void import('./ui/speed.ts').then(async ({ speed, trips }) => {
  const t = trips(); times = t.all; gauge = speed((on) => { plain = on; redraw() }, t.text)
  store.onStep = (step) => { t.step(step); if (step === 'sent' || step === 'shown') gauge!.show() }
  if (import.meta.env.DEV) (await import('./ui/trail.ts')).trail(store, device, () => company?.id ?? null)
})
const push = (): void => { pushed = performance.now(); redraw() }

/** Something is moving by itself. */
const goingOn = (): boolean => flying.length > 0 || painter.popping || !!returning || opening.on || views.some((v) => v.moving || v.tiles.moving)

function refresh(): void {
  if (stale) { stale = false; for (const v of views) v.stale = true }
  if (!view.stale) return
  view.stale = false
  const { x, y, k } = cam.aim, look = looks.of(store.object(MAP, 'me')?.['theme'] ?? usual), was = root as Space | undefined && painter.spaceAt(view.base, x, y, k)
  if (look !== theme) { theme = look; dress() }
  painter.age++
  root = view.root = build(store, P.crayons, heads); wear(root, theme, wornBy)
  keepHeads()
  if (sizing) { const s = findSpace(root, sizing.id); if (s) { if (sizing.size) s.size = sizing.size; else { s.r = sizing.r; place(s) } } }
  const now = new Map([...all(root)].map((s) => [s.id, tiled(s)])), other = [...now].some(([id, on]) => (view.laidOut.get(id) ?? on) !== on); view.laidOut = now
  if (tiling()) { if (other) tiles.settle(); tiles.lay(root, setting()); if (tiles.news && !view.pane) drawn(TILES, () => tiles.save()) } else tiles.moving = false
  measureView()
  // moved from elsewhere, or by going back: who is in it stays in it. If it is gone, what it was in counts
  for (let p: Space | null | undefined = was; p?.parent; p = p.parent) { const s = findSpace(root, p.id); if (s) { if (s.X !== p.X || s.Y !== p.Y || s.R !== p.R) cam.follow(p, s); break } }
  if (was && other) { const s = was.parent ? findSpace(root, was.id) : root; if (s && tiled(s) !== tiled(was)) cam.jump(cam.whole && s === view.base ? cam.whole : s.parent ? cam.on(s) : cam.home(s)) }
  if (pressed && !findSpace(root, pressed) && !whole(pressed) && pressed !== PANE && !pinned.some((p) => keyOf(p.id) === pressed)) press(null)
  if (pinned.length !== counted) measure()
  showPins()
  // somebody else may have taken them away
  if (picked && !held) { const n = picked.size; for (const id of picked) if (!findSpace(root, id) && !findThing(root, id)) picked.delete(id); if (picked.size !== n) showMany() }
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
/** Who keeps how to go back: by itself each change is one step, together they are one for all. */
type Done = (back: () => void) => void
type Values = Readonly<Record<string, Json | undefined>>
const alike = (a?: Json, b?: Json): boolean => JSON.stringify(a ?? null) === JSON.stringify(b ?? null)
/** Those fields go back to what they were, except where somebody has written something else since. */
function undoFields(doc: string, id: string, before: Values | undefined, fields: Values, done: Done = undoable): void {
  if (Object.keys(fields).every((k) => alike(before?.[k], fields[k]))) return
  done(() => {
    const now: Values | undefined = store.object(doc, id), back: Record<string, Json> = {}
    for (const k in fields) if (alike(now?.[k], fields[k])) back[k] = before?.[k] ?? null
    if (Object.keys(back).length) change(doc, id, back)
  })
}
/** A change that the person has asked for: for a while it can be undone. */
function revise(doc: string, id: string, fields: Record<string, Json>, before: Values | undefined = store.object(doc, id), done: Done = undoable): void { change(doc, id, fields); undoFields(doc, id, before, fields, done) }

/** Whatever goes wrong in a frame, the next one starts from scratch. */
function paint(): void {
  if (untidy) { untidy = false; canvas.width = canvas.width }
  images.frame()
  // tiles that slide change shape at every frame: there is no picture of them that would do
  painter.moving = !plain && inMotion() && !views.some((v) => v.tiles.moving)
  painter.resting = !painter.moving && !goingOn() && !carrying
  try { compose() } catch (e) { untidy = true; console.error(e) }
}
function compose(): void {
  for (const v of views) within(v, () => { if (!stale && !v.stale && tiles.moving) slide(); refresh() })
  if (many) tend()
  ctx.setTransform(D, 0, 0, D, 0, 0)
  opening.before(ctx, cam)
  painter.begin()
  if (views.length === 1) drawView(); else drawPanes()
  opening.after(ctx, cam)
  if (bare) return
  if (carrying) drawBorder()
  if (where0) drawPlace(where0)
  if (carried) drawCarried()
  if (returning) drawReturn()
  if (strokes) {
    ctx.lineWidth = PEN; ctx.lineCap = ctx.lineJoin = 'round'
    for (const s of strokes) { theme.stroke(ctx, s.color); ctx.beginPath(); s.points.forEach(([x, y], i) => (i ? ctx.lineTo(cam.sx(x), cam.sy(y)) : ctx.moveTo(cam.sx(x), cam.sy(y)))); ctx.stroke(); ctx.stroke() }
  }
  if (shaping?.length) { theme.stroke(ctx, P.crayons[6]!); ctx.lineWidth = PEN; ctx.lineCap = ctx.lineJoin = 'round'; ctx.beginPath(); for (const p of shaping) ctx.lineTo(...p); ctx.stroke() }
  if (held) {
    const w = HELD, h = held.many ? w : painter.ratio(held.o) * w, m = pointer.mouse
    ctx.globalAlpha = 0.94
    drawHand(carrying ? pointer.x : m ? pointer.x + w * 0.42 : screen.W / 2, carrying ? pointer.y - (m ? 0 : h * 0.5 + 14) : m ? pointer.y + h * 0.4 : screen.H - 96 - h / 2)
    ctx.globalAlpha = 1
  }
  if (frameOf) { const { x0, y0, x1, y1 } = frameOf; ctx.lineWidth = 3; ctx.strokeStyle = P.chosen; ctx.fillStyle = P.chosen + '22'; ctx.beginPath(); ctx.roundRect(x0, y0, x1 - x0, y1 - y0, 14); ctx.fill(); ctx.stroke() }
  if (editing || home || grownPanel) keepInSight()
  if (flying.length) fly()
  if (pressed && !painter.shape && !sizing) placeActions()
  if (dumpOpen && dumpRev !== store.rev(MAP)) paintDump()
  lines.paint()
  const s = current()
  if (s !== here) { const same = s.id === here?.id; here = s; showHere(same); showPins() }
  for (const v of views) if (v.cam.still && !v.moving && !opening.on) within(v, () => remember(current()))
  if (views.length > 1 || many || titled) showTitles()
  meet()
}
const sheet = (): string => { const c = store.object(MAP, 'sheet')?.['color']; return typeof c === 'string' ? c : P.sheets[0]! }

function showHere(same: boolean): void {
  const s = here!, name = $<HTMLInputElement>('name')
  if (!same && document.activeElement === name) name.blur()
  if (!same && !(goingTo && lines.on?.id === goingTo)) lines.close()
  showFar()
  document.body.classList.toggle('looking', store.sealed(s.doc)); name.readOnly = store.sealed(s.doc)
  $('chip').hidden = !s.parent; document.body.classList.toggle('many-panes', many)
  $('exit').setAttribute('aria-label', words.leaveSpace(s.name || words.unnamed))
  { const b = $('pin'), on = pinned.some((p) => p.id === s.id); b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${on ? icons.pinned : icons.pin}</svg>`; b.title = on ? words.unpin : words.pin; b.setAttribute('aria-label', b.title); b.setAttribute('aria-pressed', String(on)) }
  if (document.activeElement !== name) { name.value = s.name; name.size = Math.max((s.name || words.unnamed).length, 4) }
  if (!$('look').hidden) { if (!same && !home) aimAt(null); paintLook() } else paintPen()
}
/** A space seen through a link: says why nothing happens. */
function onlyLook(doc: string): boolean { if (!store.sealed(doc)) return false; cannot(words.onlyLook); return true }
/** Nothing can be put there. `null` is the middle of the screen. */
function blocked(p: Point | null): boolean { if (dumpOpen) return false; refresh(); return onlyLook(painter.spaceAt(view.base, (p ?? cam).x, (p ?? cam).y).doc) }
/** The space I am in. While another one opens I am already there. */
const current = (): Space => { refresh(); const v = opening.on ? cam.aim : cam; return painter.spaceAt(view.base, v.x, v.y, v.k) }
const enter = (s: Space): void => { arrive(); play(null); const k = many && !carrying ? paneFor(s) : s; if (k) goIn(k) }
/** In the view in use. */
function goIn(s: Space): void { home = null; if (!s.ready) { unreadable.delete(s.id); need(s.id) } if (cam.whole && s.id === view.base.id) cam.go(cam.whole); else cam.enter(s); redraw() }

// more than two pixels per point cannot be seen, and costs time and battery: that is `D`
let first = true
function resize(): void {
  const w = innerWidth, h = innerHeight
  if (!w || !h) return
  arrive(); pushed = -Infinity
  screen.W = w; screen.H = h; D = Math.min(devicePixelRatio || 1, 2)
  if (many || views.length > 1) return resizeMany()
  refresh()
  const full = cam.full, far = first || cam.k < cam.home(root).k * 1.15, s = far || typing() || !fills() ? null : current()
  const from = s && { id: s.id, x: (cam.x - s.X) / s.R, y: (cam.y - s.Y) / s.R, k: (cam.k * s.R) / full }
  cam.W = w; cam.H = h
  insets()
  if (first || !typing()) { view.area = { W: w, H: h, full: cam.full }; if (tiling()) { tiles.settle(); stale = true; refresh() } }
  measure()
  canvas.width = w * D; canvas.height = h * D
  const now = from && findSpace(root, from.id)
  if (now) cam.jump({ x: now.X + from.x * now.R, y: now.Y + from.y * now.R, k: (from.k * cam.full) / now.R })
  else if (far && !typing()) cam.jump(cam.home(root)); else if (!first && !typing()) cam.k *= cam.full / full
  first = false
  dirty = false; paint()
}
function insets(): void {
  const css = getComputedStyle(document.documentElement), inset = (k: string) => parseFloat(css.getPropertyValue(k)) || 0
  bars.top = 76 + inset('--t'); below = inset('--b')
}

/* ---------- things in the hand ---------- */

/** `many`: several together, and `o` is one of them or stands for all. */
interface Held { o: Obj; doc: string; parent: string; many?: readonly string[] }
/** How wide a thing is while it is in the hand. */
const HELD = 124
let held: Held | null = null, carrying = false, over: { id: string; t: number } | null = null, told = false
let pointer = { x: 0, y: 0, mouse: false }

const inHand = (id: string): boolean => !!held && (held.many?.includes(id) ?? held.o.id === id)
function take(o: Obj, doc: string, many?: readonly string[]): void {
  held = { o, doc, parent: String(o['parent']), ...(many && { many }) }; hide(...(many ?? [o.id])); showMany()
  closeLook()
  if (!carrying && !told) { told = true; say(words.howToMove, undefined, undefined, { up: true }) }
  redraw()
}
function letGo(): void { held = null; carrying = false; over = null; row.carry(null); hide(); showMany(); $('toDump').classList.remove('on'); hush(); redraw() }
/** Over the button of the dump, or nearly. */
function onDump(x: number, y: number): boolean { const b = $('toDump').getBoundingClientRect(), m = 10; return x > b.left - m && x < b.right + m && y > b.top - m && y < b.bottom + m }

interface Spot extends Point { readonly w: number }
/** Position and size inside `s` of something that should be `px` wide on screen. `o`: what it is, when it is known. */
function spot(s: Space, x: number, y: number, px: number, o?: Obj): Record<string, Json> {
  const { X, Y, R } = s.table, w = s.parent ? clamp(px / (R * cam.k), 0.12, px > 180 ? 0.62 : 0.34) : px / (R * cam.k), at = { parent: s.id, x: (x - X) / R, y: (y - Y) / R, w, z: Date.now() }
  // a pane is all of the colour of its space, but the space ends where it ends: nothing is left out of it
  if (view.pane && s === view.base && s.parent && !s.tile) { const d = Math.hypot(at.x, at.y); if (d > 0.85) { at.x *= 0.85 / d; at.y *= 0.85 / d } }
  // among the tiles there is one for the things: outside it, they go next to the others
  if (!s.spaces[0]?.tile) return at
  if (!s.things.length || !tiles.onTable(s, x, y)) return { ...at, ...beside(s, w) }
  // whole inside it: otherwise all the others would move to make room
  const q = tiles.room(s), wide = o && s.things.some((t) => t.o.id === o.id) ? Number(o['w']) || w : w, hw = (wide * R) / 2, hh = hw * (o ? painter.ratio(o) : 0.6), into = (v: number, low: number, long: number, half: number): number => (long < 2 * half ? low + long / 2 : clamp(v, low + half, low + long - half))
  return q ? { ...at, x: (into(x, q.x, q.w, hw) - X) / R, y: (into(y, q.y, q.h, hh) - Y) / R } : at
}
/** A free place near the other things of `s`: inside their tile, a little smaller if that is enough to stay there, so that none of the others moves. */
function beside(s: Space, w: number): Spot {
  const l = s.things, n = l.length || 1, x0 = l.reduce((t, k) => t + k.x, 0) / n, y0 = l.reduce((t, k) => t + k.y, 0) / n, q = tiles.room(s), { X, Y, R } = s.table
  const free = (x: number, y: number, w: number): boolean => l.every((k) => Math.abs(k.x - x) >= (k.w + w) * 0.52 || Math.abs(k.y - y) >= (k.w * painter.ratio(k.o, k.wear) + w) * 0.52)
  const inside = (x: number, y: number, w: number): boolean => !q || (Math.abs(X + x * R - q.x - q.w / 2) <= (q.w - w * R) / 2 && Math.abs(Y + y * R - q.y - q.h / 2) <= (q.h - w * R) / 2)
  const look = (w: number, ok: (x: number, y: number, w: number) => boolean): Spot | null => { for (let i = 0; i < 900; i++) { const a = i * 0.6, d = i ? w * 0.09 * Math.sqrt(i) : 0, x = x0 + Math.cos(a) * d, y = y0 + Math.sin(a) * d; if (ok(x, y, w) && free(x, y, w)) return { x, y, w } } return null }
  for (const k of q ? [1, 0.85, 0.7, 0.55] : []) { const p = look(w * k, inside); if (p) return p }
  return look(w, () => true) ?? { x: x0, y: y0, w }
}
/**
 * The nearest place to the middle of what I see with nothing under it. A list grows while one writes, so there should be room for some lines; where there is not, less, and then a smaller card.
 * When nothing is free in sight, the nearest there is, and the map goes there. When it is all taken, the middle.
 */
function roomFor(s: Space, at: Record<string, Json>, o: Obj): Record<string, Json> {
  const { X, Y, R } = s.table, k = R * cam.k, x0 = Number(at['x']), y0 = Number(at['y']), r = painter.ratio(o), grows = !!contents.ready(o.type)?.written, air = 12 / k, top = bars.top + 6, low = cam.T + cam.H - bars.bottom - 6
  const things = s.things.map((t) => ({ x: t.x, y: t.y, w: t.w / 2 + air, h: (t.w * painter.ratio(t.o, t.wear)) / 2 + air }))
  for (const seen of [true, false]) for (const [size, tall] of [...(grows ? [[1, 1.2]] : []), [1, grows ? 0.8 : r], [0.8, grows ? 0.8 : r], [0.65, grows ? 0.8 : r]] as [number, number][]) {
    const w = Number(at['w']) * size, a = w / 2, b = (w * tall) / 2
    for (let i = 0; i < 1200; i++) {
      const g = i * 0.6, d = (10 * Math.sqrt(i)) / k, x = x0 + Math.cos(g) * d, y = y0 + Math.sin(g) * d, sx = cam.sx(X + x * R), sy = cam.sy(Y + y * R)
      if (s.parent && Math.hypot(Math.abs(x) + a, Math.abs(y) + b) > 1) continue
      if (seen && (sx - a * k < cam.L + 8 || sx + a * k > cam.L + cam.W - 8 || sy - b * k < top || sy + b * k > low)) continue
      if (things.every((t) => Math.abs(t.x - x) >= t.w + a || Math.abs(t.y - y) >= t.h + b) && s.spaces.every((c) => Math.hypot(Math.max(0, Math.abs(c.x - x) - a), Math.max(0, Math.abs(c.y - y) - b)) >= c.r + air)) return { ...at, x, y, w }
    }
  }
  return at
}
/** The closed space of `s` where one lets go. Whoever has just come out by the title wants it out: not in the tile that happens to be under the title. */
const under = (s: Space, x: number, y: number): Space | undefined => (risen && tiled(s) ? undefined : closedAt(s, x, y))
/** The closed space of `s` at that point. */
const closedAt = (s: Space, x: number, y: number): Space | undefined => s.spaces.find((k) => !painter.hidden.has(k.id) && painter.inside(k, x, y))
const widthOf = (o: Obj): number => contentOf(o).comfort ?? 150

function dropAt(sx: number, sy: number): void {
  const circle = onRow(sx, sy)
  if (!circle && !onDump(sx, sy)) [sx, sy] = inPane(sx, sy)
  if (held!.many) return dropMany(sx, sy, circle)
  const h = held!, x = cam.wx(sx), y = cam.wy(sy), s = painter.spaceAt(view.base, x, y), k = under(s, x, y)
  letGo()
  if (circle?.on !== undefined) return void pinnedSpace(circle.on).then((k) => { if (k && !onlyLook(k.doc)) into(h, k) })
  if (!onDump(sx, sy) && onlyLook((k ?? s).doc)) return
  if (onDump(sx, sy)) {
    if (h.parent === DUMP) return
    void moveTo(h, MAP, { parent: DUMP, z: Date.now() })
    return say(words.intoDump)
  }
  if (k) into(h, k)
  else {
    const at = spot(s, x, y, widthOf(h.o), h.o)
    if (s.id === h.parent) delete at['w']
    void moveTo(h, s.doc, at)
  }
}
/** Somewhere in a closed space, without going there. */
function into(h: Held, k: Space): void {
  const a = Math.random() * 7
  if (k.id === h.parent) return
  void moveTo(h, k.doc, { parent: k.id, x: Math.cos(a) * 0.3, y: Math.sin(a) * 0.3, w: 0.3, z: Date.now() })
  sayInto(k)
}
const sayInto = (k: Space): void => say(words.movedInto(k.name || words.unnamed), words.enter, () => { const s = findSpace(root, k.id); if (s) enter(s) })
/** Spaces are separate documents: moving between two of them means copying here and removing there. */
async function moveTo(h: Held, doc: string, at: Record<string, Json>, done: Done = undoable): Promise<void> {
  if (doc === h.doc) return revise(doc, h.o.id, at, undefined, done)
  const { id, ...fields } = h.o as Record<string, Json>
  let big: string | null = null
  try { if (await canTake(store, h.doc, fields['big'])) big = fields['big'] as string } catch (e) { return notMoved(e) }
  if (typeof fields['ref'] === 'string' || typeof fields['cover'] === 'string') for (const d of [h.doc, doc]) if (asks(d)) return noPhotos(d)
  if (typeof fields['ref'] === 'string') { const b = await store.getFile(h.doc, fields['ref']).catch(() => null); if (b) fields['ref'] = await store.putFile(doc, b); else if (fields['type'] === 'link') fields['ref'] = null; else return failed(words.cannotMove) } // a link is a link even without its picture
  if (typeof fields['cover'] === 'string') { const b = await store.getFile(h.doc, fields['cover']).catch(() => null); fields['cover'] = b && (await store.putFile(doc, b)) }
  change(doc, id as string, { ...fields, ...at, [DELETED]: false })
  store.remove(h.doc, id as string)
  if (big) keepWith(store, big, doc)
  done(() => { store.remove(doc, id as string); store.remove(h.doc, id as string, false); if (big) keepWith(store, big, h.doc) })
}
const notMoved = (e: unknown): void => { if (e instanceof NotShown) noPhotos(e.doc); else if (e instanceof NotMine) cannot(words.bigStays); else failed(words.cannotMove) }
function deleteThing(o: Obj, doc: string): void { store.remove(doc, o.id); say(words.deleted); undoable(() => store.remove(doc, o.id, false)) }

/** While carrying, the view follows: stopping on a space goes in; on the edge of the screen, on what is outside, or on the title, goes out.
 * Close to something the edge scrolls first, until there is no more of that space on that side. */
let edge = 0, climbed = false, risen = false
function hover(t: number): void {
  const on = onRow(pointer.x, pointer.y)
  if (!cam.still || opening.on) return
  const { x, y } = pointer, e = 24, { L, T, W, H } = cam, inTitle = many ? y < T && y > T - TITLE && x > L && x < L + W : y < 70 && x < W * 0.6, dump = !!held && onDump(x, y), s = current()
  $('toDump').classList.toggle('on', dump)
  if (dump) { over = null; edge = 0; return }
  if (on) { edge = 0; return overCircle(on.on, t) }
  // the one under the finger is the one in use: that is where it would go
  if (many) { const v = paneAt(x, y); if (v && v !== view) { over = null; edge = 0; return turnTo(v) } if (!v && !inTitle) { over = null; edge = 0; return } }
  const dx = x < L + e ? -1 : x > L + W - e ? 1 : 0, dy = y > T + H - e ? 1 : y < T + e && !inTitle ? -1 : 0
  // who is throwing something away only passes by
  if (!dx && !dy) { edge = 0; climbed = false } else if (!edge) edge = t
  else if (s.parent && s !== view.base && !(s.R * cam.k > cam.full * 1.15 && painter.inside(s, cam.wx(x + dx * 30), cam.wy(y + dy * 30)))) {
    if (t - edge > 300) { edge = 0; climbed = true; over = null; return enter(s.parent) }
  // who has just come out by staying on the edge has not asked to scroll the map too
  // the tiles are all there already
  } else if (t - edge > 200 && !climbed && !(!s.parent && tiled(s) && cam.k < 1.15)) { cam.pan(-dx * 7, -dy * 7, false); dirty = true }
  // nor to go into what the edge has brought under the finger
  if (!inTitle) risen = false
  if (climbed || (risen && !s.parent)) { over = null; return }
  const wx = cam.wx(x), wy = cam.wy(y), under = painter.spaceAt(view.base, wx, wy)
  const target = inTitle && s.parent && s !== view.base ? s.parent : closedAt(under, wx, wy) ?? (under !== s && [root, ...pathOf(s)].includes(under) ? under : undefined)
  if (borderOf(wx, wy)) { over = null; return }
  if (refused(target, t)) return
  if (target?.id !== over?.id) over = target ? { id: target.id, t } : null
  else if (target && t - over!.t > 500) { over = null; risen = inTitle; enter(target) }
}
/** Said while there is still time to go elsewhere, and the view does not follow where it cannot be left. */
function refused(target: Space | undefined, t: number, wait = tiled()): boolean {
  const moving = carried && target && findSpace(root, carried.id), no = moving && whyNot(moving, target)
  if (no) {
    // among the tiles one is always over some other: it is said when the finger stops
    if (over?.id !== target.id) over = { id: target.id, t: wait ? t : -1e9 }
    if (t - over.t > 300) { if (over.t !== Infinity) cannot(no); over = { id: target.id, t: Infinity } }
  }
  return !!no
}
function lift(o: Obj, doc: string, x: number, y: number, many?: readonly string[]): Grip {
  const hand = new Throw()
  pointer = { ...pointer, x, y }; carrying = true; risen = false; from0 = view; take(o, doc, many)
  const show = handful()
  return {
    move(x, y, t) { pointer.x = x; pointer.y = y; hand.move(x, y, t); redraw() },
    drop(x, y, t) {
      const v = onDump(x, y) || onRow(x, y) ? null : hand.away(x, y, t, screen.W, screen.H)
      if (!v) return dropAt(x, y)
      letGo(); if (many) deleteMany(many); else deleteThing(o, doc)
      flyAway(x, y, v, show)
    },
    cancel: letGo,
  }
}

/* ---------- thrown away: it leaves the screen, and for a while it can come back ---------- */

const flying: { x: number; y: number; v: Speed; from: number; draw(x: number, y: number): void }[] = [], FLIGHT = 420
function flyAway(x: number, y: number, v: Speed, draw: (x: number, y: number) => void): void {
  if (!calm()) flying.push({ x, y, v, from: performance.now(), draw })
  redraw()
}
function fly(): void {
  const now = performance.now()
  while (flying.length && now - flying[0]!.from > FLIGHT) flying.shift()
  for (const f of flying) { const t = now - f.from; ctx.globalAlpha = 1 - t / FLIGHT; f.draw(f.x + f.v.vx * t, f.y + f.v.vy * t) }
  ctx.globalAlpha = 1
}

/* ---------- a thing or a space being touched: drag it, or choose from what appears around it ---------- */

let pressed: string | null = null
/** Not while the finger is still down: it may be about to drag, and on a phone this takes the place of the dump. */
function offerMore(down = false): void { $('pickMore').hidden = down || !pressed || dumpOpen || !pickable(pressed) }
const calm = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches

function holdThing(s: Space, t: Thing, px: number, py: number): Grip {
  let g: Grip | null = null, stuck = false
  press(t.o.id); offerMore(true)
  return {
    move(x, y, now) {
      if (stuck) return
      if (!g) { if (Math.hypot(x - px, y - py) < 8) return; press(null); if (onlyLook(t.doc)) { stuck = true; return } g = lift(t.o, t.doc, x, y) }
      g.move(x, y, now)
    },
    drop(x, y, now) { if (g) g.drop(x, y, now); else offerMore() },
    cancel() { if (g) g.cancel(); else press(null) },
  }
}
/** A space in the hand, as big as it was on screen; `dx` and `dy` go from the finger to its middle. */
let carried: { readonly id: string; readonly r: number; readonly dx: number; readonly dy: number; /** How much smaller it is in the hand: a tile may be as big as half of the screen, and would hide where it is going. */ readonly small: number; readonly from: number } | null = null
const inHandNow = (): Frame => { const { r, dx, dy, small, from } = carried!, q = Math.min(1, (performance.now() - from) / 180), f = 1 + (small - 1) * (1 - (1 - q) ** 3); return { X: cam.wx(pointer.x + dx * f), Y: cam.wy(pointer.y + dy * f), R: (r * f) / cam.k } }
function drawCarried(): void {
  const s = findSpace(root, carried!.id), at = inHandNow()
  if (!s) return
  put(s, at.X, at.Y, at.R)
  painter.carried(s)
}
/** The border where what is in the hand would go. Things have no place among the tiles. */
function borderOf(x: number, y: number): Border | null {
  const ids = carried ? [carried.id] : (held?.many ?? []), b = ids.length && !risen ? borderAt(x, y, new Set(ids)) : null, them = b ? ids.flatMap((id) => findSpace(root, id) ?? []) : []
  return b && !store.sealed(b.p.parent ? b.p.doc : MAP) && them.some((s) => !whyNot(s, b.p) && !pathOf(b.p).includes(s)) ? b : null
}
function drawBorder(): void {
  const b = cam.still && !onDump(pointer.x, pointer.y) && !onRow(pointer.x, pointer.y) ? borderOf(cam.wx(pointer.x), cam.wy(pointer.y)) : null
  if (!b) return
  const [x0, y0, x1, y1] = b.line, g = (b.p.wear.tiles ?? 0) / 2, side = x0 === x1, s = side ? (Math.abs(x0 - b.k.X) > 0 && x0 > b.k.X ? g : -g) : y0 > b.k.Y ? g : -g, { L, T } = cam, at = (v: number, a: number, m: number) => clamp(v, a + 5, a + m - 5)
  ctx.save(); ctx.lineCap = 'round'; ctx.beginPath()
  ctx.moveTo(at(cam.sx(x0) + (side ? s : 8), L, cam.W), at(cam.sy(y0) + (side ? 8 : s), T, cam.H)); ctx.lineTo(at(cam.sx(x1) + (side ? s : -8), L, cam.W), at(cam.sy(y1) + (side ? -8 : s), T, cam.H))
  ctx.lineWidth = 11; ctx.strokeStyle = '#fff'; ctx.stroke(); ctx.lineWidth = 6; ctx.strokeStyle = P.chosen; ctx.stroke(); ctx.restore()
}
function holdSpace(s: Space, px: number, py: number, show = true): Grip {
  const id = s.id, hand = new Throw(), r = s.R * cam.k, dx = cam.sx(s.X) - px, dy = cam.sy(s.Y) - py, small = s.tile ? Math.min(1, 110 / (Math.max(s.tile.hw, s.tile.hh) * cam.k)) : 1
  let moved = false, stuck = false
  if (show) { press(id); offerMore(true) }
  const stop = () => { carried = null; carrying = false; over = null; row.carry(null); hide(); stale = true; redraw() }
  return {
    move(x, y, t) {
      hand.move(x, y, t)
      if (stuck) return
      if (!moved) { if (Math.hypot(x - px, y - py) < 8) return; if (onlyLook(homeOf(s))) { press(null); stuck = true; return } moved = true; press(null); closeLook(); pointer.x = x; pointer.y = y; carried = { id, r, dx, dy, small, from: performance.now() }; carrying = true; risen = false; from0 = view; hide(id) }
      pointer.x = x; pointer.y = y; redraw()
    },
    drop(x, y, t) {
      if (!moved) return offerMore()
      const circle = onRow(x, y), v = circle ? null : hand.away(x, y, t, screen.W, screen.H), [px, py] = circle || v ? [x, y] : inPane(x, y), wx = cam.wx(px), wy = cam.wy(py), to = painter.spaceAt(view.base, wx, wy), k = under(to, wx, wy), at = moved && inHandNow(), b = v || circle ? null : borderOf(wx, wy)
      stop(); refresh()
      const s = findSpace(root, id)
      if (!s || !at) return
      if (circle) return dropOnRow(s, circle, at)
      if (b) return dropBeside(s, b, at)
      if (!v) return dropSpace(s, to, k, at.X, at.Y, at.R)
      const color = colorOf(s), { seed, wear, out } = s, f = (at.R / s.R) * cam.k, o = body(out, s), rx = o.rx * f, ry = o.ry * f
      deleteSpace(s); flyAway(cam.sx(at.X), cam.sy(at.Y), v, (x, y) => wear.space(ctx, seed, color, { x, y, r: Math.min(rx, ry), rx, ry, open: 0 }, out))
    },
    cancel() { press(null); stop() },
  }
}
/** Among the tiles, on that border. */
function dropBeside(s: Space, b: Border, at: Frame): void {
  const { p } = b, l = [...p.spaces].sort(byOrder), i = l.findIndex((k) => k.id === s.id)
  // already there
  if (i >= 0 && l[i - 1]?.id === b.between[0]?.id && l[i + 1]?.id === b.between[1]?.id) return glideBack(s, at.X, at.Y, at.R)
  tiles.join([s.id], b, setting())
  if (p.id === s.parent!.id) { revise(homeOf(s), s.id, { order: b.order }); return fromHand(s, at) }
  void moveSpace(s, p, { ...freeSpot(p, 0, 0, p.parent ? 0.22 : 150), order: b.order })
}
/** It glides from the hand to its place, instead of appearing there. */
function fromHand(s: Space, at: Frame): void { stale = true; refresh(); const k = findSpace(root, s.id); if (k?.tile && !calm()) { tiles.from(k, at); stale = true } redraw() }
/** Down in `to`, or into `k` when it was let go over a closed one. */
/** On a circle it goes in, between two of them it is kept at hand too. Where it is on the map does not change, unless it goes in. */
function dropOnRow(s: Space, t: Target, at: Frame): void {
  glideBack(s, at.X, at.Y, at.R)
  if (t.on === undefined) return pinAll([s], t.at)
  void pinnedSpace(t.on).then((k) => { const now = findSpace(root, s.id); if (k && now && !pathOf(k).some((q) => q.id === s.id) && k.id !== now.parent!.id) { returning = null; hide(); dropSpace(now, k, k, at.X, at.Y, at.R) } })
}
function dropSpace(s: Space, to: Space, k: Space | undefined, X: number, Y: number, R: number): void {
  const no = whyNot(s, k ?? to)
  if (no) { cannot(no); return glideBack(s, X, Y, R) }
  if (k) return void moveSpace(s, k, { ...freeSpot(k, 0, 0, 0.22), ...(tiled(k) && { order: last(k)[0]! }) }).then((ok) => { if (ok) sayInto(k) })
  if (tiled(to)) { if (to.id === s.parent!.id) return glideBack(s, X, Y, R); return void moveSpace(s, to, { ...freeSpot(to, 0, 0, to.parent ? 0.22 : 150), order: last(to)[0]! }) }
  const r = to.id === s.parent!.id ? s.r : to.parent ? clamp(R / to.R, 0.1, 0.34) : clamp(R, 40, 400)
  let x = (X - to.X) / to.R, y = (Y - to.Y) / to.R
  // inside another space it does not stick out of the edge
  if (to.parent) { const d = Math.hypot(x, y), max = 1 - r * 0.8; if (d > max) { x *= max / d; y *= max / d } }
  void moveSpace(s, to, { x, y, r })
}
/** Where the position of a space is written: on my map when it is one of its own, otherwise with everything else. */
const homeOf = (s: Space): string => (s.parent!.parent ? s.doc : MAP)
const quoted = (s: Space): string => words.quote(s.name || words.unnamed)
/** Why that space cannot go there: who sees it would change. `null` when it can. */
function whyNot(s: Space, to: Space): string | null {
  const top = !s.parent!.parent
  if (to.id === s.parent!.id || (!top && to.parent && to.doc === s.doc)) return null
  if (s.people < 2 && !store.sealed(s.doc)) return null
  return top ? words.sharedStays(quoted(s), false) : words.sharedStaysInside(quoted(s), quoted(pathOf(s)[0]!))
}
/** What cannot be put there returns by itself to where it was. */
let returning: { readonly id: string; readonly x: number; readonly y: number; readonly r: number; readonly from: number } | null = null
const RETURN = 380
function glideBack(s: Space, x: number, y: number, r: number): void {
  // in the pane it was taken from: that is where its place is
  const o = many && from0 && views.includes(from0) ? from0 : view
  if (o !== view) { const X = cam.sx(x), Y = cam.sy(y), px = r * cam.k; return turnTo(o), glideBack(findSpace(root, s.id) ?? s, cam.wx(X), cam.wy(Y), px / cam.k) }
  if (!calm()) { returning = { id: s.id, x, y, r, from: performance.now() }; hide(s.id) }
  redraw()
}
function drawReturn(): void {
  const { id, x, y, r, from } = returning!, s = findSpace(root, id), q = Math.min(1, (performance.now() - from) / RETURN), e = 1 - (1 - q) ** 3
  if (!s || q === 1 || carrying) { returning = null; if (!carrying) hide(); stale = true; return redraw() }
  const at = { X: s.X, Y: s.Y, R: s.R }
  put(s, x + (at.X - x) * e, y + (at.Y - y) * e, r + (at.R - r) * e)
  painter.carried(s)
  put(s, at.X, at.Y, at.R)
}
async function moveSpace(s: Space, to: Space, where: Place & { readonly order?: number }, done: Done = undoable): Promise<boolean> {
  const { x, y, r } = s, doc = homeOf(s), was = store.object(doc, s.id), size = was?.['size'], stays = to.id === s.parent!.id
  // elsewhere the order it had means nothing; how big it is as a tile goes with it
  const at = { ...where, ...(!stays && where.order === undefined && was?.['order'] != null && { order: null }), ...(!stays && typeof size === 'number' && { size }) }
  if (onlyLook(doc) || (to.parent && onlyLook(to.doc))) return false
  if (stays) { revise(doc, s.id, { ...at }, { x, y, r, order: was?.['order'] ?? null }, done); return true }
  if (s.parent!.parent && to.parent && to.doc === s.doc) { revise(doc, s.id, { ...at, parent: to.id }, undefined, done); return true }
  const no = whyNot(s, to)
  if (no) { cannot(no); return false }
  try {
    const top = !to.parent, big: string[] = [], id = await transplant(store, s.doc, s.id, top ? null : to, at, big), now = top ? MAP : to.doc
    store.remove(doc, s.id)
    done(() => { store.remove(now, id); bringBack(s.id, doc, s.name); for (const w of big) keepWith(store, w, s.doc) })
    return true
  } catch (e) { console.error(e); notMoved(e); return false }
}

/* ---------- what is chosen, and what can be done with it: the same way for everything ---------- */

/** A thing wherever it is: in a space, on the map or in the dump. */
function whole(id: string): { o: Obj; doc: string } | undefined {
  const f = findThing(root, id)
  if (f) return { o: f.t.o, doc: f.t.doc }
  const o = store.object(MAP, id)
  return o?.['parent'] === DUMP ? { o, doc: MAP } : undefined
}
/** True while doing what was asked for with a button: that can be undone, a move in a game cannot. */
let choosing = false
function act(f: () => void): void { press(null); choosing = true; try { asOne(f) } finally { choosing = false } redraw() }

/** Shows around that thing or space what can be done with it, or takes everything away. */
function press(id: string | null): void {
  pressed = id
  pressing(id); paintPen()
}
function pressing(id: string | null): void {
  const s = id ? findSpace(root, id) : undefined, f = id && !s ? whole(id) : undefined, circle = s || f ? undefined : pinned.find((p) => keyOf(p.id) === id), pane = many && id === PANE
  offerMore(); row.press(circle?.id ?? null)
  if (circle || pane) { hush(); closeLook(); closeMenu(); painter.choose(null); $('shape').hidden = true; still = performance.now() + 260; if (circle) showAround(nameOf(circle), circleActions(circle)); else showAround(aboutPane(view).name || words.myMap, paneActions(view)); placeActions(); return redraw() }
  if (!s && !f) { pressed = null; painter.choose(null); hideAround(); markDump(); redraw(); return }
  hush(); closeLook(); closeMenu(); painter.choose(id, calm()); still = performance.now() + 260; redraw()
  const turns = !!f && !!painter.contentOf(f.o).turns, b = $('shape')
  b.hidden = (!s && !findThing(root, id!)) || store.sealed(s ? homeOf(s) : f!.doc)
  b.querySelector('svg')?.remove(); b.insertAdjacentHTML('beforeend', `<svg viewBox="0 0 24 24" aria-hidden="true">${turns ? icons.turn : icons.resize}</svg>`)
  b.title = turns ? words.resizeAndTurn : words.resize; b.setAttribute('aria-label', b.title)
  if (s) showAround(s.name || words.unnamed, spaceActions(s)); else showAround(painter.contentOf(f!.o).describe(f!.o), thingActions(f!.o, f!.doc))
  markDump()
  placeActions() // now, not at the next frame: a quick finger may already be on its way
  if (f && !shown) { shown = true; say(words.howToThrow) }
}
/** Until then buttons are coming out. */
let still = 0, shown = false
/** Shared, or only looked at: it goes off my map, and nobody loses it. */
const onlyOff = (s: Space): boolean => !s.parent!.parent && (s.people > 1 || store.sealed(s.doc))
function spaceActions(s: Space): Action[] {
  const locked = store.sealed(s.doc), leave = onlyOff(s)
  return [
    { label: words.open, icon: icons.open, act: () => act(() => enter(s)) },
    pinAction(s.id),
    { label: words.edit, icon: icons.editSpace, act: () => act(() => openLook(s.id)) },
    ...(shareable(s) ? [{ label: words.share, icon: icons.share, act: () => act(() => share(s)) }] : []),
    ...(locked && !leave ? [] : [{ label: leave ? words.takeOff : words.remove, icon: leave ? icons.takeOff : icons.remove, danger: !leave, byKey: true, act: () => act(() => deleteSpace(s)), ...(leave && { full: words.takeOffMyMap }) }]),
  ]
}
/** Who can only look does not find what would change it. */
const choices = (o: Obj, doc: string): Choice[] => painter.choicesOf(o).filter((c) => !c.changes || !store.sealed(doc))
function thingActions(o: Obj, doc: string): Action[] {
  const dumped = o['parent'] === DUMP, own = choices(o, doc).filter((c) => !dumped || !c.onMap)
  const list: Action[] = own.map((c) => ({ label: c.label, icon: icons[c.icon], act: () => act(() => c.act?.()), ...(c.href && { href: c.href }) }))
  if (dumped) list.unshift({ label: words.pickUp, icon: icons.move, act: () => act(() => { closeDump(); take(o, doc) }) })
  if (store.sealed(doc)) return list
  if (buttonOn(o, doc)) list.unshift({ label: words.showPhotos, icon: icons.photo, act: () => act(() => showPhotos(doc)) })
  if (!dumped && !own.some((c) => c.icon === 'color')) list.push({ label: words.edit, icon: icons.color, act: () => act(() => openLook(o.id)) })
  if (!dumped && turned(o)) list.push({ label: words.straighten, icon: icons.straight, act: () => { act(() => revise(doc, o.id, { rot: 0 })); refresh(); press(o.id) } })
  list.push({ label: words.remove, icon: icons.remove, danger: true, byKey: true, act: () => act(() => deleteThing(o, doc)) })
  return list
}
/** Two taps: the first of its choices, without looking for it. */
function main(c: Choice): void { if (c.href) window.open(c.href, '_blank', 'noopener,noreferrer'); act(() => c.act?.()) }
/** Where it is on screen. */
function boxOf(id: string): Box | undefined {
  const pin = pinned.find((p) => keyOf(p.id) === id), at = pin && row.grown(pin.id)
  if (id === PANE) { const b = titles.box(view); return b && { x: b.x + b.width / 2, y: b.y + b.height / 2, w: b.width, h: b.height } }
  // with its name, which is over it: the choices go over both, nearly in a line
  if (at) return { x: at.x, y: at.y - 20, w: 280, h: 2 * at.r + 40 }
  const s = findSpace(root, id), f = s ? undefined : findThing(root, id)
  if (s?.tile) return { x: cam.sx(s.X), y: cam.sy(s.Y), w: 2 * s.tile.hw * cam.k, h: 2 * s.tile.hh * cam.k }
  if (s) { const d = 2 * s.R * cam.k; return { x: cam.sx(s.X), y: cam.sy(s.Y), w: d, h: d, edge: (a) => s.out.edge(s.seed, a) } }
  if (!f) { const b = dumpButton(id)?.getBoundingClientRect(); return b && { x: b.x + b.width / 2, y: b.y + b.height / 2, w: b.width, h: b.height } }
  const { X, Y, R } = f.s.table, w = f.t.w * R * cam.k, h = painter.ratio(f.t.o) * w, a = turned(f.t.o), c = Math.abs(Math.cos(a)), d = Math.abs(Math.sin(a))
  return { x: cam.sx(X + f.t.x * R), y: cam.sy(Y + f.t.y * R), w: w * c + h * d, h: w * d + h * c }
}
function placeActions(): void { const b = boxOf(pressed!); if (b) placeAround(b, screen.W, screen.H) }

/* ---------- the handle: everything can be made bigger, pictures and drawings can be turned too ---------- */

let sizing: { readonly id: string; readonly r: number; /** For a tile, one of its three sizes. */ readonly size?: number } | null = null
/** Nearly straight becomes straight: by hand nobody gets there exactly. */
const settle = (a: number): number => { const q = Math.round(a / (Math.PI / 2)) * (Math.PI / 2), b = Math.abs(a - q) < 0.07 ? q : a; return Math.atan2(Math.sin(b), Math.cos(b)) }
function reshape(id: string): Twist | null {
  const s = findSpace(root, id), f = s ? undefined : findThing(root, id)
  if (s) return store.sealed(homeOf(s)) ? null : resizeSpace(s)
  if (!f || store.sealed(f.t.doc)) return null
  const { s: p, t } = f, turns = painter.contentOf(t.o).turns, rot = turned(t.o), f0 = p.table.R * cam.k, big = p.parent ? 1.8 : 1200, small = Math.min(t.w, 36 / f0)
  hideAround()
  return {
    move(scale, angle) { painter.shape = { id, w: clamp(t.w * scale, small, Math.max(big, t.w)), ...(turns && { rot: settle(rot + angle) }) }; redraw() },
    end() {
      const n = painter.shape
      painter.shape = null
      if (n) revise(t.doc, id, { w: n.w, ...(n.rot !== undefined && { rot: n.rot }) }, { w: t.w, rot })
      refresh(); press(findThing(root, id) ? id : null)
    },
  }
}
/** The next size comes when the finger is past half of the way, and does not come and go when it stops right there. */
function resizeTile(s: Space): Twist {
  const { id, r, size } = s
  let now = Math.log2(size)
  hideAround()
  return {
    move(scale) { const want = Math.log2(size * scale * scale); if (Math.abs(want - now) > 0.6) { now = clamp(Math.round(want), 0, 2); sizing = { id, r, size: 2 ** now }; stale = true; redraw() } },
    end() {
      const n = sizing
      sizing = null; stale = true
      if (n && n.size !== size) revise(homeOf(s), id, { size: n.size! })
      refresh(); press(findSpace(root, id) ? id : null)
    },
  }
}
function resizeSpace(s: Space): Twist {
  if (s.tile) return resizeTile(s)
  const { id, x, y, r } = s, p = s.parent!, f0 = p.R * cam.k, px = r * f0
  // it stays inside its parent, and closed: opening under the finger it would be another thing
  const big = Math.max(px, Math.min(cam.full * 0.44, p.parent ? ((1 - Math.hypot(x, y)) / 0.8) * f0 : Infinity)), small = Math.min(px, 28)
  hideAround()
  return {
    move(scale) { sizing = { id, r: clamp(px * scale, small, big) / f0 }; stale = true; redraw() },
    end() {
      const n = sizing
      sizing = null; stale = true
      if (n) revise(homeOf(s), id, { r: n.r }, { r })
      refresh(); press(findSpace(root, id) ? id : null)
    },
  }
}
{
  const b = $('shape')
  let twist: Twist | null = null, c = { x: 0, y: 0 }, from = { d: 1, a: 0 }
  const polar = (e: PointerEvent) => ({ d: Math.max(8, Math.hypot(e.clientX - c.x, e.clientY - c.y)), a: Math.atan2(e.clientY - c.y, e.clientX - c.x) })
  b.onpointerdown = (e) => {
    const box = pressed ? boxOf(pressed) : undefined
    if (!box || !(twist = reshape(pressed!))) return
    b.setPointerCapture(e.pointerId); b.hidden = false // it holds the finger until the end
    c = box; from = polar(e)
  }
  b.onpointermove = (e) => { if (twist) { const p = polar(e); twist.move(p.d / from.d, p.a - from.a); b.style.translate = `${e.clientX - 23}px ${e.clientY - 23}px` } }
  b.onpointerup = b.onpointercancel = () => { twist?.end(); twist = null }
}
/** The game one is playing: taps are moves. Any other touch ends it. */
let playing: string | null = null
function play(id: string | null): void { if (id !== playing) { playing = id; painter.age++; redraw() } }
/** Too small to touch its parts: it gets closer first. */
function nearEnough(s: Space, t: Thing): boolean {
  const { X, Y, R } = s.table, w = t.w * R * cam.k, least = painter.contentOf(t.o).comfort
  if (!least || w >= least * 0.75) return true
  cam.go({ x: X + t.x * R, y: Y + t.y * R, k: (cam.k * Math.min(360, cam.W * 0.84)) / w }); redraw()
  return false
}
/** Until it fills the screen. */
function closer(s: Space, t: Thing): void {
  const { X, Y, R } = s.table, w = t.w * R, h = painter.ratio(t.o) * w
  cam.go({ x: X + t.x * R, y: Y + t.y * R, k: Math.min((cam.W * 0.92) / w, ((cam.H - (view.pane ? 20 : 180)) * 0.96) / h) })
}
/* ---------- photos that have to be asked for: some storages open them to a person apart from the space they are in ---------- */

const asks = (doc: string): boolean => !store.sealed(doc) && !!store.far?.photos?.hidden(doc)
/** In its place there is the button. */
const buttonOn = (o: Obj, doc: string, v = 0): boolean => { const p = painter.contentOf(o).picture?.(o); return !!p && v < p.to && asks(doc) && images.missing(doc, p.ref) }
let asked = false, asking = ''
/** Straight from the tap: its window would not open later. Once for each space. */
function showPhotos(doc: string, then?: () => void): void {
  if (asked || !store.far?.photos) return
  asked = true
  store.far.photos.ask(doc).then((yes) => { if (!yes) return; store.opened(doc); images.retry(); painter.age++; redraw(); then?.() }).catch(farFailed).finally(() => { asked = false })
}
const noPhotos = (doc: string, then?: () => void): void => cannot(words.picturesMissing, false, words.showPhotos, () => showPhotos(doc, then))
/** Which spaces ask is known when the storage has been looked at. */
function seeAsked(): void { const now = [...store.ids()].filter(asks).join(); if (now !== asking) { asking = now; painter.age++; redraw() } }

/** Downloaded and never opened here: a page made by somebody else would run as if it were ours. */
async function saveFile(o: Obj, doc: string): Promise<void> {
  if (asks(doc)) return showPhotos(doc, () => void saveFile(o, doc))
  const b = await store.getFile(doc, String(o['ref']), false).catch(() => null)
  if (!b) return failed(words.cannotOpenFile)
  const a = document.createElement('a'), u = URL.createObjectURL(b)
  a.href = u; a.download = String(o['name'] ?? 'file'); a.click(); setTimeout(() => URL.revokeObjectURL(u), 10_000)
}
/**
 * On the whole screen, in the closed room of src/readers: whatever is inside a file reaches nothing of ours.
 * One added before there were covers gets it now, from whoever may change it: quietly, with nothing to undo.
 */
async function openFile(o: Obj, doc: string): Promise<void> {
  if (asks(doc)) return showPhotos(doc, () => void openFile(o, doc))
  const name = String(o['name'] ?? '')
  try { await (await import('./ui/viewer.ts')).view({ name, file: store.getFile(doc, String(o['ref']), false), show: async (into, file, onEscape) => { await show(into, file, name, onEscape); if (!o['cover'] && !store.sealed(doc)) void giveCover(doc, o.id, { ref: o['ref']!, name }, file) }, save: () => void saveFile(o, doc) }) } catch { failed(words.needsNetwork) }
}
function bringBack(id: string, doc: string, name: string): void {
  store.remove(doc, id, false)
  if (doc === MAP && store.loaded(id) && !store.sealed(id)) store.change(id, id, { name: store.object(id, id)?.['name'] ?? name }) // another tab may have cleaned it up meanwhile
}
function deleteSpace(s: Space): void {
  const off = onlyOff(s), doc = homeOf(s), inside = pathOf(current()).some((k) => k.id === s.id), known = heads.get(s.id)
  if (inside) enter(s.parent!)
  need(s.id) // if it comes back, it has to come back whole
  store.remove(doc, s.id)
  say(off ? words.takenOffMyMap : words.spaceDeleted)
  undoable(() => {
    // until it has been read again, its name is the one it had
    if (known && !heads.has(s.id)) heads.set(s.id, known)
    bringBack(s.id, doc, s.name)
    refresh()
    const k = findSpace(root, s.id)
    if (inside && k) enter(k)
  })
}

/** The free spot nearest to a point, all in the coordinates of `p`. What is about to leave does not count. As tiles too, so that in another look nothing is over anything else. */
function freeSpot(p: Space, x: number, y: number, r: number, leaving: ReadonlySet<string> = new Set()): { x: number; y: number; r: number } {
  const x0 = x, y0 = y
  const busy = () => p.spaces.some((k) => !leaving.has(k.id) && Math.hypot(k.x - x, k.y - y) < (k.r + r) * 1.06) || p.things.some((t) => !leaving.has(t.o.id) && Math.hypot(t.x - x, t.y - y) < r + t.w * 0.6)
  for (let i = 1; i < 1500 && busy(); i++) { const a = i * 0.6, q = r * 0.19 * Math.sqrt(i); x = x0 + Math.cos(a) * q; y = y0 + Math.sin(a) * q }
  return { x, y, r }
}

/** How big a new one is in `p`. */
const freshSize = (p: Space): number => (p.parent ? 0.22 : Math.min((0.3 * cam.full) / cam.k, 150))
/** Born empty, without a name, and you are already inside. */
function newSpace(at0: Point | null = null): void {
  refresh()
  const { x, y } = at0 ?? cam, p = painter.spaceAt(view.base, x, y), one = unit(p), b = at0 && borderAt(x, y, new Set())
  const at = tiled(p) ? { ...freeSpot(p, 0, 0, p.parent ? 0.22 : 150), order: b?.order ?? last(p)[0]! } : freeSpot(p, (x - p.X) / one, (y - p.Y) / one, freshSize(p)), id = newId()
  if (b) tiles.join([id], b, setting())
  born(p, at, id)
  const s = findSpace(root, id)!
  enter(s)
  undoable(() => unborn(id, p))
}
/** It goes away again, and who is in it goes back out: otherwise one is left looking at nothing. */
function unborn(id: string, p: Space): void {
  if (pathOf(current()).some((k) => k.id === id)) enter(findSpace(root, p.id) ?? root)
  store.remove(p.parent ? p.doc : MAP, id)
}
/** An empty space in `p`, in a colour nobody there has. */
function born(p: Space, at: Place & { readonly order?: number }, id = newId()): string {
  const used = [colorOf(p), ...p.spaces.map(colorOf)], free = P.crayons.filter((c) => !used.includes(c)), choice = free.length ? free : P.crayons
  const base = { type: 'space', name: '', color: choice[Math.floor(Math.random() * choice.length)]! }
  if (p.parent) change(p.doc, id, { ...base, ...at, parent: p.id })
  else { change(id, id, base); change(MAP, id, { type: 'place', ...at }) }
  refresh()
  return id
}

/* ---------- several together: chosen one by one or with a frame, then moved, put in a new space or deleted ---------- */

/** In the order they were chosen. `null` while nobody is choosing. */
let picked: Set<string> | null = null
const pickable = (id: string): boolean => { const s = findSpace(root, id), f = s ? undefined : findThing(root, id); return s ? !store.sealed(homeOf(s)) : !!f && !store.sealed(f.t.doc) }
const allOff = (ids: Iterable<string>): boolean => { const l = [...ids]; return !!l.length && l.every((id) => { const s = findSpace(root, id); return !!s && onlyOff(s) }) }
/** It looks like what it does: with only spaces of others too, none of them is deleted. */
function paintManyDelete(off: boolean): void {
  const b = $('manyDelete')
  if (b.classList.contains('danger') !== off) return
  b.classList.toggle('danger', !off); b.querySelector('svg')!.innerHTML = off ? icons.takeOff : icons.remove; b.querySelector('span')!.textContent = off ? words.takeOff : words.remove
  if (off) b.setAttribute('aria-label', words.takeOffMyMap); else b.removeAttribute('aria-label')
}
function showMany(): void {
  painter.many = picked ?? new Set()
  const on = !!picked && !held
  $('many').hidden = !on; document.body.classList.toggle('picking', on); showPins()
  if (picked) { $('manyCount').textContent = words.chosen(picked.size); paintManyDelete(allOff(picked)); for (const b of $('manyActions').children as HTMLCollectionOf<HTMLButtonElement>) b.disabled = !picked.size }
  paintPen(); redraw()
}
function startPicking(...ids: readonly string[]): void {
  press(null); closeMenu(); closeLook(); hush()
  if (!picked) { picked = new Set(); if (!told2) { told2 = true; say(words.howToChoose, undefined, undefined, { up: true }) } }
  for (const id of ids) if (pickable(id)) picked.add(id)
  showMany()
}
let told2 = false
function stopPicking(): void { if (picked) { picked = null; showMany() } }
/** Tapped again, it is not chosen any more. */
function togglePick(id: string): void {
  if (!pickable(id)) return void cannot(words.onlyLook)
  if (picked?.has(id)) { picked.delete(id); showMany() } else { startPicking(id); painter.choose(id, calm()); redraw() }
}
interface Several extends Held { readonly s: Space | undefined; readonly from: Space; readonly at: { readonly x: number; readonly y: number; readonly w: number; readonly h: number } }
/** What is really there: who goes with its space is not counted twice. From the lowest to the highest, so they stay one over the other as they were. */
function several(ids: Iterable<string>): Several[] {
  refresh()
  const set = new Set(ids), out: Several[] = []
  for (const id of set) {
    const s = findSpace(root, id), f = s ? undefined : findThing(root, id), from = s?.parent ?? f?.s
    if (!from || !pickable(id) || pathOf(from).some((k) => set.has(k.id))) continue
    if (s) out.push({ s, from, o: { id, type: 'space' }, doc: homeOf(s), parent: from.id, at: { x: s.x, y: s.y, w: 2 * s.r, h: 2 * s.r } })
    else out.push({ s, from, o: f!.t.o, doc: f!.t.doc, parent: from.id, at: { x: f!.t.x, y: f!.t.y, w: f!.t.w, h: f!.t.w * painter.ratio(f!.t.o, f!.t.wear) } })
  }
  return out.sort((a, b) => Number(a.o['z'] ?? 0) - Number(b.o['z'] ?? 0))
}
/** Those that stay, and why: one line for all. */
function sayWhoStays(all: readonly Several[], to: Space | null): boolean {
  const stay = all.flatMap((a) => (a.s && (to ? whyNot(a.s, to) : a.s.people > 1 || store.sealed(a.s.doc)) ? [a.s] : []))
  if (!stay.length) return false
  cannot(stay.length === 1 && to ? whyNot(stay[0]!, to)! : words.sharedStays(new Intl.ListFormat(language.id).format(stay.map(quoted)), stay.length > 1))
  return true
}
/** Into `to`, around that point of it. A single undo brings everything back. */
async function moveMany(them: readonly Several[], to: Space, x: number, y: number, width: number, max = Infinity, done: Done = undoable, places?: readonly number[]): Promise<void> {
  const all = them.filter((a) => !a.s || !whyNot(a.s, to))
  if (!all.length) return
  const from = all[0]!.from, kept = all.every((a) => a.from.id === from.id), stay = kept && from.id === to.id
  const spots = arrange(all.map((a) => a.at), kept, stay ? all.reduce((t, a) => t + a.at.w, 0) / all.length : width, stay ? Infinity : max), backs: (() => void)[] = [], z = Date.now()
  if (to.parent && !stay) { const far = Math.max(...spots.map((p) => Math.hypot(p.x, p.y) + p.w / 2)), room = Math.max(0, 0.92 - far), d = Math.hypot(x, y); if (d > room) { x *= room / d; y *= room / d } }
  // among the tiles they go one after the other, as they were; the numbers for the other looks change only when they go into another space
  const row = tiled(to) ? all.flatMap((a) => a.s ?? []).sort(byOrder) : [], order = places ?? last(to, row.length)
  for (const [i, a] of all.entries()) {
    const p = spots[i]!, at = { x: x + p.x, y: y + p.y }
    if (a.s && tiled(to)) {
      const { x, y, r } = a.s, stays = a.from.id === to.id, n = { order: order[row.indexOf(a.s)]! }
      if (stays && !places) continue
      refresh()
      await moveSpace(a.s, to, stays ? { x, y, r, ...n } : { ...freeSpot(findSpace(root, to.id) ?? to, 0, 0, to.parent ? clamp(p.w / 2, 0.06, 0.34) : 150), ...n }, (b) => backs.push(b))
      continue
    }
    if (a.s) await moveSpace(a.s, to, { ...at, r: stay ? a.s.r : to.parent ? clamp(p.w / 2, 0.06, 0.34) : clamp(p.w / 2, 40, 400) }, (b) => backs.push(b))
    else await moveTo(a, to.doc, { ...at, parent: to.id, z: z + i, ...(!stay && { w: p.w }) }, (b) => backs.push(b))
  }
  if (backs.length) done(() => { for (const b of backs.reverse()) b() })
  redraw()
}
function dropMany(sx: number, sy: number, circle: Target | null): void {
  const all = several(held!.many!), x = cam.wx(sx), y = cam.wy(sy), s = painter.spaceAt(view.base, x, y), k = under(s, x, y), dump = onDump(sx, sy), b = borderOf(x, y)
  letGo()
  if (!all.length) return stopPicking()
  if (circle) {
    if (circle.on === undefined) { stopPicking(); return pinAll(all.flatMap((a) => a.s ?? []), circle.at, all.some((a) => !a.s)) }
    return void pinnedSpace(circle.on).then((k) => { if (!k || onlyLook(k.doc)) return; const go = all.filter((a) => a.from.id !== k.id && !pathOf(k).some((q) => q.id === a.s?.id)); stopPicking(); const some = sayWhoStays(go, k); void moveMany(go, k, 0, 0, 0.3, 0.72); if (!some && go.length) sayInto(k) })
  }
  if (dump) {
    const things = all.filter((a) => !a.s), backs: (() => void)[] = [], z = Date.now()
    if (!things.length) return
    stopPicking(); say(words.intoDump)
    return void Promise.all(things.map((a, i) => moveTo(a, MAP, { parent: DUMP, z: z + i }, (b) => backs.push(b)))).then(() => undoable(() => backs.forEach((b) => b())))
  }
  const to = b?.p ?? k ?? s
  if (onlyLook(to.doc)) return
  stopPicking()
  const some = sayWhoStays(all, to)
  const T = s.table, here = s.spaces[0]?.tile && !(s.things.length && tiles.onTable(s, x, y)) ? beside(s, 0.3 * (s.parent ? 1 : cam.full)) : { x: (x - T.X) / T.R, y: (y - T.Y) / T.R }
  const wide = all.reduce((t, a) => t + Number(spot(s, x, y, a.s ? 220 : widthOf(a.o))['w']), 0) / all.length
  if (b) {
    const go = all.flatMap((a) => (a.s && !whyNot(a.s, b.p) ? [a.s] : [])).sort(byOrder)
    tiles.join(go.map((s) => s.id), b, setting())
    void moveMany(all, s, here.x, here.y, wide, s.parent ? 0.8 : Infinity, undoable, orders(...b.between, go.length))
  } else if (k) { void moveMany(all, k, 0, 0, 0.3, 0.72); if (!some) sayInto(k) }
  else void moveMany(all, s, here.x, here.y, wide, s.parent ? 0.8 : Infinity)
}
function deleteMany(ids: readonly string[]): void {
  const all = several(ids), off = allOff(all.map((a) => a.o.id))
  stopPicking()
  if (!all.length) return
  asOne(() => { for (const a of all) if (a.s) deleteSpace(a.s); else deleteThing(a.o, a.doc) })
  say(off ? words.takenOffMyMap : words.deletedMany(all.length))
}
/** A new space where they were, with all of them inside. One stays outside, to go on tidying up. */
async function spaceFrom(ids: readonly string[]): Promise<void> {
  let all = several(ids), p = current()
  while (p.parent && pathOf(p).some((k) => ids.includes(k.id))) p = p.parent
  if (onlyLook(p.doc)) return
  // a shared one cannot go into another: who sees it would change
  const go = all.filter((a) => !a.s || (a.s.people < 2 && !store.sealed(a.s.doc)))
  const were = all
  if (!go.length) return void sayWhoStays(all, null)
  all = go; stopPicking()
  const near = all.filter((a) => a.from.id === p.id), mid = (k: 'x' | 'y') => near.reduce((t, a) => t + a.at[k], 0) / near.length
  const one = unit(p), X = near.length ? mid('x') : tiled(p) ? 0 : (cam.x - p.X) / one, Y = near.length ? mid('y') : tiled(p) ? 0 : (cam.y - p.Y) / one
  // the new tile takes the place of the first of those that go into it
  const first = near.flatMap((a) => a.s ?? []).sort(byOrder)[0]
  const id = born(p, { ...freeSpot(p, X, Y, freshSize(p), new Set(all.map((a) => a.s?.id ?? a.o.id))), ...(tiled(p) && { order: first?.order ?? last(p)[0]! }) }), backs: (() => void)[] = []
  await moveMany(all, findSpace(root, id)!, 0, 0, 0.36, 0.72, (b) => backs.push(b))
  undoable(() => { for (const b of backs) b(); unborn(id, p) })
  refresh(); if (!held && !picked) press(id)
  sayWhoStays(were, null)
}
/** What the hand shows: one thing, or a few of them one over the other and how many they are. */
function handful(): (x: number, y: number) => void {
  const { o, many } = held!
  if (!many) return (x, y) => painter.thing(o, x, y, HELD)
  const few = several(many).slice(-3), n = several(many).length
  return (x, y) => {
    few.forEach((a, i) => {
      const d = (i - (few.length - 1) / 2) * 16, w = HELD * 0.86
      if (a.s) a.s.wear.space(ctx, a.s.seed, colorOf(a.s), { x: x + d, y: y + d, r: w / 2, open: 0 }, a.s.out); else painter.thing(a.o, x + d, y + d, w)
    })
    const bx = x + HELD * 0.52, by = y - HELD * 0.52
    ctx.fillStyle = P.chosen; ctx.beginPath(); ctx.arc(bx, by, 17, 0, 7); ctx.fill()
    ctx.fillStyle = P.ink; ctx.font = `600 16px ${theme.textFont},system-ui,sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(n), bx, by + 1); ctx.textAlign = 'start'; ctx.textBaseline = 'alphabetic'
  }
}
let drawing: { of: Held; show: (x: number, y: number) => void } | null = null
function drawHand(x: number, y: number): void { if (drawing?.of !== held) drawing = { of: held!, show: handful() }; drawing!.show(x, y) }
/** The one under the finger is chosen too; once it moves, all of them are in the hand. */
function holdMany(id: string, px: number, py: number): Grip {
  startPicking(id)
  if (!picked!.has(id)) { cannot(words.onlyLook); return idle }
  let g: Grip | null = null
  const first = (): Several | undefined => several(picked ?? []).at(-1)
  return {
    move(x, y, t) { if (!g) { const f = first(); if (!f || Math.hypot(x - px, y - py) < 8) return; g = lift(f.o, f.doc, x, y, [...picked!]) } g.move(x, y, t) },
    drop(x, y, t) { g?.drop(x, y, t) },
    cancel() { g?.cancel() },
  }
}
/** A frame around what is wanted, in the space where it begins. */
let frameOf: { x0: number; y0: number; x1: number; y1: number } | null = null
function lasso(px: number, py: number): Grip {
  return {
    move(x, y) { if (frameOf || Math.hypot(x - px, y - py) > 8) { frameOf = { x0: Math.min(px, x), y0: Math.min(py, y), x1: Math.max(px, x), y1: Math.max(py, y) }; redraw() } },
    drop() {
      const f = frameOf
      frameOf = null; redraw()
      if (!f) return
      const s = painter.spaceAt(view.base, cam.wx(px), cam.wy(py)), within = (X: number, Y: number) => { const x = cam.sx(X), y = cam.sy(Y); return x > f.x0 && x < f.x1 && y > f.y0 && y < f.y1 }
      const ids = [...s.things.filter((t) => within(s.table.X + t.x * s.table.R, s.table.Y + t.y * s.table.R)).map((t) => t.o.id), ...s.spaces.filter((k) => within(k.X, k.Y)).map((k) => k.id)]
      if (ids.length) startPicking(...ids)
    },
    cancel() { frameOf = null; redraw() },
  }
}
$('pickMore').onclick = () => { const id = pressed; if (id) startPicking(id) }
$('manyStop').onclick = stopPicking
$('manyEdit').onclick = () => openLook(null)
$('manyMove').onclick = () => { const l = several(picked!), f = l.at(-1); if (f) take(f.o, f.doc, l.map((a) => a.o.id)) }
$('manySpace').onclick = () => void spaceFrom([...picked!])
$('manyDelete').onclick = () => deleteMany([...picked!])
/** Shift, or Cmd: a mouse adds to the choice. */
let more = false
canvas.addEventListener('pointerdown', (e) => { more = e.pointerType === 'mouse' && (e.shiftKey || e.metaKey) }, true)

/* ---------- the spaces kept at hand: a row of circles at the bottom, and each circle is its space, only nearer ---------- */

const POSES = 'spaces.poses', opening = new Opening(), poses = readPoses(demo ? null : localStorage.getItem(POSES))
/** What the bottom of the screen asks for. */
let below = 0, high = false, bare = false, counted = -1, inRow = ''
/** Circles still waiting for a picture. */
const lacking = new Set<string>()
const nameOf = (p: Pin): string => (findSpace(root, p.id)?.name ?? heads.get(p.id)?.name) || words.unnamed
/** One inside another, not read: it is made of what it was the last time. */
function lone(id: string, doc: string, h: Head): Space | undefined {
  const s = aside(store, P.crayons, id, doc, h); if (s) wear(s, wornBy(s, s.plain) ?? theme, wornBy, theme)
  return s
}
const row = pinRow({
  place() { const many = $('many'); return { W: screen.W, H: screen.H, base: screen.H - below - (!many.hidden && high ? many.offsetHeight + 32 : high ? 82 : 8) } },
  draw(id, c, size) { lacking.delete(id); const p = pinned.find((p) => p.id === id), h = heads.get(id), s = findSpace(root, id) ?? (p && h && lone(id, p.doc, h)); if (s) new Painter(c, still0, { ...env, me: env.me, theme: s.wear, image: (_, ref, w) => { const b = images.get(s.doc, ref, w * 2, false); if (!b) lacking.add(id); return b } }, contentOf).round(s, size) },
  tap(id, x, y) { if (held) dropAt(x, y); else go(id) },
  press(id) { press(id && keyOf(id)) },
  order(id, at) { const l = pinned.filter((p) => p.id !== id); pinAt(id, between(l, at)[0]!) },
  unpin,
  thrown(id, x, y, v, picture) { unpin(id); flyAway(x, y, v, (x, y) => ctx.drawImage(picture, x - 29, y - 29, 58, 58)) },
  zoom: (f, x, y) => zoomAt(f, x, y),
  together: () => { if (many) alone(); else void together() },
  over(id, x, y) { where0 = openingAt(id, x, y).r; redraw() },
  away() { if (where0) { where0 = null; redraw() } },
  beside: (id, x, y) => void openBeside(id, x, y),
})
const still0 = new Camera()
/** On a narrow screen the row is over the buttons, otherwise between them. */
function measure(): void {
  const dock = $('dock').getBoundingClientRect(), n = Math.max(pinned.length, 1) + 1, was = [bars.bottom, high].join()
  if (dock.width) high = screen.W / 2 + (n * 58) / 2 > dock.left - 14
  bars.bottom = 88 + below + (high && pinned.length ? 50 : 0)
  counted = pinned.length
  document.documentElement.style.setProperty('--high', pinned.length ? high ? '44px' : '30px' : '0px'); document.documentElement.style.setProperty('--low', !high && pinned.length ? '56px' : '0px')
  if ([bars.bottom, high].join() !== was) { stale = true; if (many && !first) layOut(); redraw() }
}
function showPins(): void {
  painter.pinned = new Set(pinned.map((p) => p.id))
  const path = here ? pathOf(here).map((s) => s.id) : [], mine = [...pinned].sort((a, b) => path.indexOf(b.id) - path.indexOf(a.id))[0]
  const list = pinned.map((p) => { const s = findSpace(root, p.id), h = heads.get(p.id); return { id: p.id, name: nameOf(p), look: [theme.id, s?.wear.id, s ? `${store.rev(s.doc)} ${colorOf(s)} ${s.shut} ${s.ready}` : JSON.stringify(h), lacking.has(p.id) ? images.arrived : ''].join('|'), here: p === mine && path.includes(p.id), chosen: !!picked?.has(p.id) } }), now = JSON.stringify([list, screen.W, screen.H, high, $('many').hidden, many])
  if (now !== inRow) { inRow = now; row.show(list, many) }
}
/** The space of a circle. One inside another may have to be read first. */
async function pinnedSpace(id: string): Promise<Space | undefined> {
  refresh()
  const s = findSpace(root, id), p = pinned.find((p) => p.id === id)
  if (s || !p) return s
  try { await store.load(p.doc) } catch (e) { console.error(p.doc, e); failed(words.cannotOpen(nameOf(p))) }
  refresh()
  return findSpace(root, id)
}
/** What would happen to what is in the hand at that point of the row. */
function onRow(x: number, y: number): Target | null {
  if (!held && !carried || onDump(x, y)) return row.carry(null)
  const ids = held ? held.many ?? [held.o.id] : [carried!.id], spaces = ids.filter((id) => findSpace(root, id))
  return row.carry({ space: !!spaces.length, room: pinned.length < MOST || spaces.some((id) => pinned.some((p) => p.id === id)) }, x, y)
}
/** Stopping on a circle opens it, as it does on a closed space. */
function overCircle(id: string | undefined, t: number): void {
  const p = pinned.find((p) => p.id === id), k = p && findSpace(root, p.id)
  if (p && !k) need(p.doc)
  // nor into itself, nor where one already is
  if (!k || pathOf(current()).includes(k) || pathOf(k).some((q) => q.id === carried?.id || (held?.many ?? []).includes(q.id))) { over = null; return }
  if (many) { over = null; const v = views.find((v) => v.place === k.id); if (v && v !== view) turnTo(v); return }
  if (refused(k, t, true)) return
  if (over?.id !== k.id) over = { id: k.id, t }
  else if (t - over.t > 500) { over = null; go(k.id) }
}

/** Where I am in the nearest of those at hand, for the next time. */
function remember(s: Space): void {
  // all of a place, in a pane, is that place seen from its door
  const whole = cam.resting, path = pathOf(s), p = path.findLast((k) => pinned.some((p) => p.id === k.id)), k = whole ? 1 : (cam.k * s.R) / cam.full, x = whole ? 0 : (cam.x - s.X) / s.R, y = whole ? 0 : (cam.y - s.Y) / s.R, was = p && poses.get(p.id)
  if (p && !(was?.in === s.id && was.x === x && was.y === y && was.k === k)) poses.set(p.id, { in: s.id, x, y, k })
}
function savePoses(): void { drawn(POSES, () => JSON.stringify(Object.fromEntries([...poses].filter(([id]) => pinned.some((p) => p.id === id))))) } // otherwise one goes in from the door
/** The view is at once where it was going. */
function arrive(): boolean { if (!opening.on) return false; cam.jump({ ...cam.aim }); opening.stop(); redraw(); return true }
/** Where I was stays still underneath; where I go opens over it, out of its circle, as deep as I left it. */
function go(id: string): void {
  press(null); closeMenu(); closeLook(); closeInvite()
  if (many) return void openBeside(id)
  void pinnedSpace(id).then((s) => {
    if (!s) return
    if (!opening.on && pathOf(current()).includes(s)) { enter(s); return }
    const at = row.circle(id), q = poses.get(id), room = q && findSpace(root, q.in), deep = room && pathOf(room).includes(s) ? room : s, to = deep === room ? { x: deep.X + q!.x * deep.R, y: deep.Y + q!.y * deep.R, k: (q!.k * cam.full) / deep.R } : cam.on(s)
    if (!s.ready) { unreadable.delete(s.id); need(s.id) }
    if (!at) return enter(s)
    // what is in the hand is not left behind in the picture
    const k = (at.r * 1.5) / s.R
    bare = true; paint(); bare = false; opening.start(canvas, at, to.k / k, calm()); cam.fly({ x: s.X - (at.x - cam.W / 2) / k, y: s.Y - (at.y - cam.H / 2) / k, k }, to)
    redraw()
  })
}

function pinAt(id: string, order: number | null): void { const s = findSpace(root, id), doc = s?.doc ?? pinned.find((p) => p.id === id)?.doc; if (doc) revise(MAP, keyOf(id), { type: 'pin', doc, order }) }
/** `rest`: with them there were things, which go back where they were. */
function pinAll(spaces: readonly Space[], at = pinned.length, rest = false): void {
  const ids = new Set(spaces.map((s) => s.id)), fresh = spaces.filter((s) => !pinned.some((p) => p.id === s.id)), room = MOST - pinned.length, full = fresh.length > room, go = spaces.filter((s) => !fresh.includes(s) || fresh.indexOf(s) < room)
  const others = pinned.filter((p) => !ids.has(p.id)), before = pinned.slice(0, at).filter((p) => !ids.has(p.id)).length, first = !pinned.length, order = between(others, before, go.length)
  asOne(() => go.forEach((s, i) => pinAt(s.id, order[i]!)))
  if (full) return cannot(words.pinsFull)
  if (rest) return cannot(words.onlySpacesPinned)
  if (fresh.length) say(first && fresh.length === 1 ? words.pinnedFirst(quoted(fresh[0]!)) : words.pinnedNow)
}
function unpin(id: string): void { pinAt(id, null); say(words.unpinned) }
/** The same word, and the same thing, wherever it is. */
const pinAction = (id: string): Action => { const on = pinned.some((p) => p.id === id); return { label: on ? words.unpin : words.pin, icon: on ? icons.pinned : icons.pin, act: () => act(() => { const s = findSpace(root, id); if (on) unpin(id); else if (s) pinAll([s]) }) } }
const circleActions = (p: Pin): Action[] => [
  { label: words.open, icon: icons.open, act: () => go(p.id) },
  { label: words.together, icon: icons.many, act: () => { press(null); void openBeside(p.id) } },
  { label: words.edit, icon: icons.editSpace, act: () => { press(null); void pinnedSpace(p.id).then((s) => { if (s) openLook(s.id, keyOf(p.id)) }) } },
  pinAction(p.id),
]
$('pin').onclick = () => { const s = current(); if (s.parent) pinAction(s.id).act() }

/* ---------- together: several places on the screen, and each pane is the map, only smaller ---------- */

/** What is chosen when it is the title of the pane in use. */
const PANE = '·pane'
/** The one that has been given more room. The one in use gets it when the gesture is over: nothing moves under a finger. */
let grown: View | null = null, titled = false, told3 = false, sheltered = ''
/** While one has all of the room, the others step aside. */
let gone = { from: 0, to: 0 }
const goneNow = (): number => gone.from + (gone.to - gone.from) * view.progress
/** Where a circle being carried would open; and the pane something was picked up from. */
let where0: Rect | null = null, from0: View | null = null
const ROUND = 20
const paneAt = (x: number, y: number): View | undefined => views.find((v) => v.cam.has(x, y))
/** A point let go outside of every pane counts for the one in use. */
const inPane = (x: number, y: number): [number, number] => { const { L, T, W, H } = cam; return many ? [clamp(x, L + 1, L + W - 1), clamp(y, T + 1, T + H - 1)] : [x, y] }
const pathIds = (s: Space): string[] => pathOf(s).map((k) => k.id)
/** What a pane is about: its place, or the space of the map it is in. */
const aboutPane = (v: View): Space => within(v, () => (view.base.parent ? view.base : pathOf(current())[0] ?? root))

/** All of the screen that is for them: under the top edge, over the circles and the buttons. */
const room = (): Rect => { const y = bars.top - 56; return { x: 4, y, w: screen.W - 8, h: screen.H - bars.bottom - y - 4 } }
const corner = (): { x: number; y: number } => ({ x: $('corner').getBoundingClientRect().left - 8, y: bars.top - 4 })
const shares = (n: number, f: number): Rect[] => frames(n, f, room(), corner())
/** The one in use takes what the keyboard and the sheet one writes on, or the panel of the looks, leaves: it must not be under them. */
function shelterBox(own: Rect): Rect | null {
  const a = room(), look = panel(), low = editing && onSheet.highest !== null ? Math.max(corner().y + 110, onSheet.highest - 8) : look.hidden ? null : look.getBoundingClientRect().top - 8
  if (low === null) return null
  const b = look.getBoundingClientRect()
  if (!editing && (own.y + own.h <= b.top || own.x >= b.right || own.x + own.w <= b.left)) return null
  const y = corner().y
  return { x: a.x, y, w: a.w, h: low - y }
}
/** Something has come over the panes, or has gone: `all`, and once it is over everything in it is seen again. */
function shelter(all = false): void {
  if (!many) return
  const b = shelterBox(shares(views.length, views.indexOf(view))[views.indexOf(view)]!), now = b ? Object.values(b).map(Math.round).join() : ''
  if (now !== sheltered) layOut(false, all ? new Map([[view, { goal: 'all' as const }]]) : undefined); else if (all && cam.whole) { cam.go(cam.whole); redraw() }
}

/** Each goes to its place. `goals`: those that are not to show all they have, or what they had. */
function layOut(now = false, goals = new Map<View, { goal?: Goal; from?: Rect }>()): void {
  const l = shares(views.length, views.indexOf(view)), quick = now || calm(), was = goneNow()
  grown = view; sheltered = ''
  views.forEach((v, i) => {
    const box = v === view ? shelterBox(l[i]!) : null, g = goals.get(v)
    if (box) sheltered = Object.values(box).map(Math.round).join()
    within(v, () => {
      refresh()
      v.resize(inner(box ?? l[i]!), { goal: g?.goal ?? (cam.resting ? 'all' : 'stay'), bars: { top: 0, bottom: 0 }, round: ROUND, now: quick, ...(g?.from && { from: g.from }) }, current())
      if (quick) { refresh(); v.step(performance.now()) }
    })
  })
  gone = { from: was, to: sheltered ? 1 : 0 }
  use(view); redraw()
}
/** A new one, about that space or about the whole map. Where one was in it is what it shows first. */
function newView(place: string | null): { v: View; goal: Goal } {
  const v = new View(), q = place && poses.get(place)
  v.tiles.load(tiles.save()); v.place = place; v.pane = true
  v.appear({ x: 0, y: 0, w: screen.W, h: screen.H }, ROUND)
  within(v, refresh)
  const inside = q && findSpace(v.root, q.in)
  return { v, goal: inside && q.in !== place && pathIds(inside).includes(place) ? { on: q.in } : 'all' }
}
const circleBox = (id: string | null): Rect => { const c = id === null ? row.all : row.circle(id) ?? row.all; return c ? { x: c.x - c.r, y: c.y - c.r, w: 2 * c.r, h: 2 * c.r } : { x: screen.W / 2 - 24, y: screen.H / 2, w: 48, h: 48 } }
/** The one of those at hand that I am in, the nearest. */
const pinAround = (): string | null => pathIds(current()).findLast((id) => pinned.some((p) => p.id === id)) ?? null
/** Everything that was open over the map is not any more. */
function clearWay(): void { arrive(); if (held) letGo(); press(null); closeMenu(); closeLook(); closeInvite(); if (strokes) endDrawing(); if (shaping) stopShaping(); (document.activeElement as HTMLElement | null)?.blur() }
/** The whole screen becomes a pane: of the space at hand I am in, or of the map. */
function share1(place: string | null): void { many = true; view.pane = true; view.place = place; here = null; if (!told3) { told3 = true; say(words.togetherHow) } }
/** Those at hand and where I am, side by side. */
async function together(): Promise<void> {
  clearWay()
  await Promise.all(pinned.map((p) => pinnedSpace(p.id)))
  if (many) return
  if (views.length > 1) { views = [view]; view.place = null }
  const mine = pinAround(), old = view, list: (string | null)[] = [...(mine ? [] : [null]), ...pinned.filter((p) => findSpace(root, p.id)).map((p) => p.id)].slice(0, PANES), goals = new Map<View, { goal: Goal; from?: Rect }>()
  if (mine && !list.includes(mine)) list[list.length - 1] = mine
  if (list.length < 2) list.push(null)
  views = list.map((id) => { if (id === mine) return old; const { v, goal } = newView(id); goals.set(v, { goal, from: circleBox(id) }); return v })
  share1(mine); goals.set(old, { goal: here0(old) })
  layOut(false, goals)
}
/** It shows all of the space I was in. */
const here0 = (v: View): Goal => within(v, () => { const s = current(); return s === view.base ? 'all' : { on: s.id } })
/** Where it would open if it were let go there: among the others, or in place of one when they are all there already. */
function openingAt(id: string, x: number, y: number): { readonly i: number; readonly r: Rect; readonly instead?: boolean; readonly have?: boolean } {
  const n = many ? views.length : 1, f = many ? views.indexOf(view) : 0, have = many ? views.findIndex((v) => v.place === id) : -1, on = (l: readonly Rect[]): number => l.findIndex((r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h)
  if (have >= 0) return { i: have, r: shares(n, f)[have]!, have: true }
  if (n >= PANES) { const l = shares(n, f), i = Math.max(0, on(l)); return { i, r: l[i]!, instead: true } }
  for (let i = 0; i <= n; i++) { const l = shares(n + 1, i <= f ? f + 1 : f); if (on(l) === i) return { i, r: l[i]! } }
  return { i: n, r: shares(n + 1, f)[n]! }
}
async function openBeside(id: string, x?: number, y?: number): Promise<void> {
  clearWay()
  if (!(await pinnedSpace(id))) return
  if (!many && views.length > 1) { views = [view]; view.place = null }
  const mine = many ? null : pinAround(), full = views.length >= PANES, at = x === undefined || y === undefined ? (many && views.some((v) => v.place === id) ? { i: views.findIndex((v) => v.place === id), have: true } : full ? { i: views.indexOf(view), instead: true } : { i: views.length }) : openingAt(id, x, y)
  if ('have' in at && at.have) return turnTo(views[at.i]!)
  // where I am already: the map comes next to it
  const same = !many && mine === id, { v, goal } = newView(same ? null : id), goals = new Map<View, { goal: Goal; from?: Rect }>([[v, { goal, from: same ? circleBox(null) : circleBox(id) }]])
  if (!many) { goals.set(view, { goal: here0(view) }); share1(mine) }
  if ('instead' in at && at.instead) { const old = views[at.i]!; views = views.with(at.i, v); if (old === view) use(v) } else views = views.toSpliced(at.i, 0, v)
  layOut(false, goals)
}
/** It grows over the others, which stay where they are until it has covered them. */
function alone(v = view): void {
  clearWay(); if (v !== view) use(v)
  refresh()
  const s = current(), rest = cam.resting; many = false; grown = null; sheltered = ''; gone = { from: 0, to: 0 }; view.pane = false; cam.whole = null; here = null; where0 = null
  view.resize({ x: 0, y: 0, w: screen.W, h: screen.H }, { goal: rest ? 'all' : { on: s.id }, bars, round: 0, now: calm() }, s)
  if (calm()) { refresh(); view.step(performance.now()) }
  use(view); inRow = ''; redraw()
}
function closePane(v: View): void {
  if (views.length <= 2) return alone(views.find((k) => k !== v)!)
  press(null); const i = views.indexOf(v)
  views = views.toSpliced(i, 1); if (v === view) use(views[Math.min(i, views.length - 1)]!)
  layOut()
}
/** I work here now. It is outlined at once, and it grows when a second tap can no longer be coming. */
function turnTo(v: View): void { if (v !== view) { use(v); painted = '' } if (grown !== view) growSoon(); redraw() }
let growing = 0, lifted = 0
/** Something is open, or in the hand: until it is over nobody moves. */
const engaged = (): boolean => !!fingers.size || carrying || !!held || !!pressed || !!editing || !!strokes || !!shaping || typing() || !$('menu').hidden || !panel().hidden
const fingers = new Set<number>()
function growSoon(): void {
  clearTimeout(growing)
  growing = window.setTimeout(() => {
    if (!many || grown === view) return
    if (engaged() || performance.now() - lifted < 380 || returning || !cam.still) growSoon(); else layOut()
  }, 120)
}
addEventListener('pointerdown', (e) => fingers.add(e.pointerId), true)
for (const k of ['pointerup', 'pointercancel'] as const) addEventListener(k, (e) => { fingers.delete(e.pointerId); lifted = performance.now(); if (many || home) redraw() }, true)
/** The pane where that space is shown, which becomes the one in use, and the space as it is there. When it is nowhere, the one in use takes the screen. */
function paneFor(s: Space): Space | null {
  const path = [root.id, ...pathIds(s)], l = views.filter((v) => path.includes(v.base.id)).sort((a, b) => path.indexOf(b.base.id) - path.indexOf(a.base.id)), v = l[0]
  if (!v) { alone(); view.place = null; return findSpace(root, s.id) ?? null }
  if (v === view || v.base.id === view.base.id) return s
  const was = pathIds(current()).includes(s.id)
  turnTo(v); if (!was) say(words.alreadyOpen)
  return v.base.id === s.id ? null : findSpace(root, s.id) ?? null
}
/** A space that is gone takes its pane with it. */
function tend(): void {
  const left = views.filter((v) => !v.place || findSpace(v.root, v.place))
  if (left.length === views.length) return
  if (!left.length) { view.place = null; left.push(view) }
  if (!left.includes(view)) use(left[Math.min(views.indexOf(view), left.length - 1)]!)
  views = left; if (views.length < 2) alone(); else layOut()
}
function resizeMany(): void {
  insets(); measure(); canvas.width = screen.W * D; canvas.height = screen.H * D
  if (many) layOut(true); else { view.resize({ x: 0, y: 0, w: screen.W, h: screen.H }, { goal: 'stay', bars, round: 0, now: true }, current()); refresh(); view.step(performance.now()) }
  dirty = false; paint()
}

function drawView(): void {
  const { x, y, w, h } = view.box
  ctx.globalAlpha = 1; ctx.fillStyle = theme.tint(sheet()); ctx.fillRect(x, y, w, h)
  if (x || y) ctx.translate(x, y)
  theme.ground(ctx, w, h, { x: cam.sx(0) - x, y: cam.sy(0) - y, r: 190 * cam.k })
  if (x || y) ctx.translate(-x, -y)
  view.draw(painter)
}
function drawPanes(): void {
  const used = view, away = many ? goneNow() : 0, floor = (a: number): void => { ctx.globalAlpha = a; for (const f of [theme.tint(sheet()), P.ink + '12']) { ctx.fillStyle = f; ctx.fillRect(0, 0, screen.W, screen.H) } }
  floor(1)
  for (const v of [...views].sort((a, b) => Number(a === view) - Number(b === view))) if (v === used || away < 1) within(v, () => {
    const { x, y, w, h } = v.box
    if (v === used && away) floor(away)
    ctx.save(); ctx.beginPath(); ctx.roundRect(x, y, w, h, Math.min(v.moving && w < 90 ? w / 2 : v.round, w / 2, h / 2)); ctx.clip()
    drawView(); ctx.restore()
  })
  if (many) { const { x, y, w, h } = view.box; ctx.globalAlpha = 1; ctx.lineWidth = 4; ctx.strokeStyle = P.chosen; ctx.beginPath(); ctx.roundRect(x - 1, y - 1, w + 2, h + 2, view.round + 1); ctx.stroke() }
}
/** Where something will be when it is let go. */
function drawPlace(r: Rect): void {
  ctx.save(); ctx.globalAlpha = 1; ctx.fillStyle = '#ffffffa6'; ctx.strokeStyle = P.chosen; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.setLineDash([10, 9])
  ctx.beginPath(); ctx.roundRect(r.x + 6, r.y + 6, r.w - 12, r.h - 12, 22); ctx.fill(); ctx.stroke(); ctx.restore()
}

/** The title in the hand. */
let moved: { readonly v: View; readonly x: number; readonly y: number } | null = null
const titles = paneTitles<View>({
  tap(v) { closeMenu(); closeLook(); press(null); turnTo(v) },
  twice: (v) => alone(v),
  out(v) { closeMenu(); closeLook(); press(null); turnTo(v); refresh(); const s = current(); if (s.parent && s !== view.base) goIn(s.parent) },
  hold(v) { if (v !== view) turnTo(v); press(PANE) },
  lift(v, x, y, dx, dy) {
    const hand = new Throw(), stop = (): void => { moved = where0 = null; redraw() }, target = (x: number, y: number): View | undefined => { const i = shares(views.length, views.indexOf(view)).findIndex((r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h); return views[i] === v ? undefined : views[i] }
    press(null); moved = { v, x: x - dx, y: y - dy }
    return {
      move(x, y, t) { hand.move(x, y, t); moved = { v, x: x - dx, y: y - dy }; where0 = target(x, y)?.box ?? null; redraw() },
      drop(x, y, t) {
        const fast = hand.away(x, y, t, screen.W, screen.H), o = target(x, y)
        stop()
        if (fast) return closePane(v)
        if (!o) return
        const a = views.indexOf(v), b = views.indexOf(o); views = views.with(a, o).with(b, v); if (v !== view) use(v); layOut()
      },
      cancel: stop,
    }
  },
})
function showTitles(): void {
  $('panes').hidden = !many; titled = many
  if (!many) return titles.show([])
  const edge = corner(), used = view
  titles.show(views.map((v) => within(v, () => {
    const about = aboutPane(v), s = current(), b = v.box, hand = moved?.v === v ? moved : null, x = hand?.x ?? b.x, y = hand?.y ?? b.y - TITLE, far = v.end
    return [v, {
      name: about.parent ? about.name || words.unnamed : words.myMap, deeper: s !== about ? s.name || words.unnamed : '', out: !!s.parent && s !== v.base, on: v === used, chosen: pressed === PANE && v === used,
      x, y, w: Math.min(b.w, y < edge.y - 8 ? edge.x - x : Infinity), shown: sheltered && v !== used ? 0 : v.moving && b.w < far.w * 0.5 && b.h < far.h * 0.6 ? 0 : 1,
    }] as const
  })))
}
const paneActions = (v: View): Action[] => {
  const s = aboutPane(v)
  return [{ label: words.alone, icon: icons.one, act: () => alone(v) }, ...(s.parent ? [pinAction(s.id)] : []), { label: words.closePane, icon: icons.close, act: () => closePane(v) }]
}

/* ---------- gestures ---------- */

const PEN = 7
interface Line { color: string; points: [number, number][] }
/** `on` is what was tapped: two taps are one gesture only when they are on the same thing. */
let strokes: Line[] | null = null, penColor = P.crayons[0]!, lastTap: { x: number; y: number; t: number; on: string | null } = { x: 0, y: 0, t: -1e9, on: null }, busy = false
/** Is the tile one is in, or the whole map, as big as the screen? Closer than that, one is looking at a detail. */
const filling = (): boolean => { const s = current(); if (!fills(s)) return false; return (s.R * cam.k) / cam.full < 1.15 }
/** Among the tiles the view always stops on a whole one: the same, or the one the finger was pushing towards. */
function settleOn(dx: number, dy: number): void {
  if (many && !fills() && !carrying) return redraw()
  if (!fills() || typing() || strokes || shaping || carrying || pressed) return
  const s = current(), g = s.tile, d = Math.hypot(dx, dy)
  if (filling()) {
    const next = !g || s === view.base || d < 60 ? undefined : s.parent!.spaces.filter((k) => k !== s && ((k.X - s.X) * -dx + (k.Y - s.Y) * -dy) / (Math.hypot(k.X - s.X, k.Y - s.Y) * d) > 0.6).sort((a, b) => Math.hypot(a.X - s.X, a.Y - s.Y) - Math.hypot(b.X - s.X, b.Y - s.Y))[0]
    return goIn(next ?? s)
  }
  // closer, but not across two of them
  { const w = g?.hw ?? cam.W / 2, h = g?.hh ?? cam.H / 2, x = Math.max(0, w - cam.W / 2 / cam.k), y = Math.max(0, h - cam.H / 2 / cam.k); const to = { x: clamp(cam.x, s.X - x, s.X + x), y: clamp(cam.y, s.Y - y, s.Y + y), k: cam.k }; if (!cam.still || Math.hypot(to.x - cam.x, to.y - cam.y) * cam.k > 0.5) cam.go(to); redraw() }
}
const zoomAt = (f: number, x: number, y: number): void => { home = null; grownPanel = false; arrive(); closeMenu(); if (many && !fingers.size) { const v = paneAt(x, y); if (!v) return; if (v !== view) { press(null); turnTo(v) } } cam.zoom(f, x, y); push() }
const idle: Grip = { move() {}, drop() {}, cancel() {} }

gestures(canvas, {
  touch(x, y, mouse) {
    if (typing()) (document.activeElement as HTMLElement).blur()
    if (many && !strokes && !shaping) { const v = paneAt(x, y); if (v && v !== view) { if (pressed) press(null); if (!$('look').hidden) closeLook(); turnTo(v) } }
    if (!arrive()) cam.stop()
    // this tap takes something away: it is not the first of two
    busy = !!pressed || !$('menu').hidden || !panel().hidden
    // a second finger may be coming: what is chosen stays chosen while it is being touched
    const h = painter.hit(view.base, cam.wx(x), cam.wy(y)), at = pressed && h
    if (more && pressed && !dumpOpen) startPicking(pressed)
    if (!at || (at.t?.o.id ?? at.s.id) !== pressed) press(null)
    closeMenu(); closeInvite(); pointer = { x, y, mouse }
    // between one pane and the other there is nothing
    if (many && !strokes && !shaping && !held && !paneAt(x, y)) return idle
    if (shaping) {
      const line = (shaping = [[x, y]])
      return { move(x, y) { line.push([x, y]); redraw() }, drop: endShaping, cancel() { if (shaping) shaping = []; redraw() } }
    }
    if (!strokes) return more && !h && !held ? lasso(x, y) : null
    const list = strokes, line: Line = { color: penColor, points: [[cam.wx(x), cam.wy(y)]] }
    list.push(line); redraw()
    return { move(x, y) { line.points.push([cam.wx(x), cam.wy(y)]); redraw() }, drop() {}, cancel() { list.splice(list.indexOf(line), 1); redraw() } }
  },
  hold(x, y) {
    if (held) return null
    const h = painter.hit(view.base, cam.wx(x), cam.wy(y))
    if (picked) return h ? holdMany(h.t?.o.id ?? h.s.id, x, y) : lasso(x, y)
    if (h) return h.t ? holdThing(h.s, h.t, x, y) : holdSpace(h.s, x, y)
    return holdEmpty({ x, y })
  },
  mouseDrag(x, y) {
    const h = held ? null : painter.hit(view.base, cam.wx(x), cam.wy(y))
    // where one can only look, dragging moves the map
    if (h && store.sealed(h.t ? h.t.doc : homeOf(h.s))) return null
    if (h && (picked || more)) return holdMany(h.t?.o.id ?? h.s.id, x, y)
    return !h ? null : h.t ? lift(h.t.o, h.t.doc, x, y) : holdSpace(h.s, x, y, false)
  },
  menu(x, y) {
    if (held || strokes || shaping) return
    if (many) { const v = paneAt(x, y); if (!v) return; if (v !== view) { press(null); turnTo(v) } }
    const h = painter.hit(view.base, cam.wx(x), cam.wy(y))
    if (picked) return h ? togglePick(h.t?.o.id ?? h.s.id) : stopPicking()
    if (h) press(h.t?.o.id ?? h.s.id); else openMenu({ x, y })
  },
  hover(x, y) { pointer = { x, y, mouse: true }; if (held) redraw() },
  pan(dx, dy) { closeMenu(); home = null; grownPanel = false; const f = filling() && !current().parent ? 0.3 : 1; cam.pan(dx * f, dy * f); push() },
  twist() { return pressed ? reshape(pressed) : null },
  glide(x, y) { if (fills()) return; cam.glide(x, y); redraw() },
  rest(dx, dy) { pushed = -Infinity; if (painter.moving) redraw(); settleOn(dx, dy) },
  zoom: zoomAt,
  tap(x, y, at) {
    if (held) return dropAt(x, y)
    const h = painter.hit(view.base, cam.wx(x), cam.wy(y)), on = h ? (h.t?.o.id ?? h.s.id) : null
    if (!on && lines.on) { lastTap = { x, y, t: -1e9, on }; return lines.close() }
    if (!on && !$('look').hidden && !strokes) { lastTap = { x, y, t: -1e9, on }; return finishLook() }
    if (picked || (more && on)) { lastTap = { x, y, t: -1e9, on: null }; if (on) togglePick(on); else if (!more) stopPicking(); return }
    const twice = on === lastTap.on && at - lastTap.t < 380 && Math.hypot(x - lastTap.x, y - lastTap.y) < 24
    lastTap = { x, y, t: twice || (!h && busy) ? -1e9 : at, on }
    if (on !== playing) play(null)
    if (!h) { if (twice) onEmpty('twice', { x, y }); return }
    if (!h.t) return enter(h.s)
    if (buttonOn(h.t.o, h.t.doc, h.v)) return showPhotos(h.t.doc)
    const { t, s } = h, c = painter.contentOf(t.o), used = c.tap && (!c.waits || playing === on)
    if (used) {
      if (!nearEnough(s, t)) return
      const use = (o: Obj): boolean => { try { return c.tap!(o, h.u!, h.v!, env) } catch (e) { painter.onBroken(o, e); return false } }
      // the page has just been opened: a mark is of somebody, and in a moment it is known who. What was touched stays the same, even if the map has moved
      if (!sure) return void begun.then(() => { const now = findThing(root, t.o.id); if (now && use(now.t.o)) redraw() })
      if (use(t.o)) return redraw()
    }
    const [first] = choices(t.o, t.doc)
    if (twice && first && !used) return main(first)
    press(t.o.id)
  },
})

/* ---------- writing: with a mouse over the note itself, with a finger on a sheet above the keyboard ---------- */

/** `forget`: it has just been created, so undoing takes it away, and leaving it empty is as if nothing had happened. */
let editing: { id: string; doc: string; before: Obj; forget: (() => void) | undefined; all: boolean } | null = null
/** What the words are for: they get there while they are written, and `end` is when one has finished. */
let writing: { put(text: string): void; end(text: string): void } | null = null
/** What is being coloured may be under the panel, which has just opened or grown. */
let grownPanel = false
/** Where the map was before making room for the sheet, or for that panel. */
let home: { x: number; y: number; k: number } | null = null
const inline = $<HTMLTextAreaElement>('inline'), byFinger = (): boolean => matchMedia('(pointer: coarse)').matches
const onSheet = writer($('writer'), inline, $('wrote'), () => { if (editing && many) shelter(); redraw() })
inline.oninput = () => { writing?.put(inline.value); onSheet.fit() }
inline.onblur = () => { const w = writing, text = inline.value; writing = null; onSheet.close(); inline.setAttribute('aria-label', words.noteText); inline.enterKeyHint = ''; inline.removeAttribute('maxlength'); w?.end(text) }

function edit(id: string, forget?: () => void): void {
  refresh()
  const o = whole(id)
  if (!o || !findThing(root, id)) return
  press(null); editing = { id, doc: o.doc, before: o.o, forget, all: many && cam.resting }
  writing = { put(text) { store.change(o.doc, id, { text }) }, end: written }
  inline.value = String(o.o['text'] ?? '')
  if (byFinger()) {
    const { t } = findThing(root, id)!
    home = many ? null : home ?? { ...cam.aim }; painter.choose(id, calm())
    onSheet.open({ paper: noteColor(t.o, t.wear), ink: t.wear.css['--map-ink']!, font: t.wear.css['--map-text']! }); shelter()
    return redraw()
  }
  hide(id); shelter()
  // in a pane that is changing size the tiles are at once as they will be: that is where one is going to write
  if (view.moving) { tiles.settle(); view.stale = true }
  refresh()
  const { s, t } = findThing(root, id)!, box = view.end, w = Math.min(260, box.w * 0.62), { X, Y, R } = s.table, k = w / (t.w * R)
  onSheet.inPlace()
  placeEditor(); inline.focus({ preventScroll: true })
  cam.go({ x: X + t.x * R, y: Y + t.y * R + (box.h * 0.2) / k, k }); redraw()
}
/** While writing on the sheet or choosing the look of something from outside, and just after: it must not be under what one is using. The map moves as little as it takes, never nearer or farther, and goes back when it is over. */
function keepInSight(): void {
  if (editing && onSheet.top === null) return placeEditor()
  if (fingers.size) return
  // what one has touched to finish may have sent it elsewhere
  if (!editing && panel().hidden) { const h = home, on = cam.still && !view.moving && !many; home = null; grownPanel = false; if (h && on && Math.hypot(h.x - cam.x, h.y - cam.y) * cam.k > 1) { cam.go(h); redraw() } return }
  if (!cam.still || view.moving || (!editing && !grownPanel)) return
  grownPanel = false
  const boxes = (editing ? [editing.id] : lines.on ? [lines.on.id] : coloring || picked?.size ? aimed() : []).flatMap((id) => {
    const f = findThing(root, id), k = f ? undefined : findSpace(root, id)
    if (!f && !k) return []
    const { X, Y, R } = f ? f.s.table : k!, w = (f ? f.t.w * R : 2 * (k!.tile?.hw ?? R)) * cam.k, h = (f ? f.t.w * R * painter.ratio(f.t.o, f.t.wear) : 2 * (k!.tile?.hh ?? R)) * cam.k
    const x = cam.sx(f ? X + f.t.x * R : X), y = cam.sy(f ? Y + f.t.y * R : Y)
    return [{ x0: x - w / 2, x1: x + w / 2, y0: y - h / 2, y1: y + h / 2 }]
  }), air = 36, side = (k: 'x0' | 'x1' | 'y0' | 'y1', f: (...n: number[]) => number): number => f(...boxes.map((b) => b[k]))
  if (!boxes.length) return
  const x = side('x0', Math.min) - air / 2, y = side('y0', Math.min) - air / 2, w = side('x1', Math.max) + air / 2 - x, h = side('y1', Math.max) + air / 2 - y
  const { L, T, W, H } = cam, p = panel().getBoundingClientRect()
  // the panel of the looks may be only on one side
  if (!editing && (y + h <= p.top || x + w <= p.left || x >= p.right)) return
  const low = Math.min(T + H, editing ? onSheet.top! : p.top)
  let top = T + (view.pane ? 0 : bars.top)
  // on a low screen there is not enough left under the title: the room between it and the buttons is free too
  if (!editing && !view.pane && h > low - top && x > $('chip').getBoundingClientRect().right && x + w < corner().x) top = T + bars.top - 76
  // when there is no room for all of it: of what is being written the end, of anything else the beginning
  const dy = h > low - top ? (editing ? low - h : top) - y : clamp(y, top, low - h) - y, dx = editing ? clamp(x, Math.min(L, L + W - w), Math.max(L, L + W - w)) - x : 0
  const to = { x: cam.x - dx / cam.k, y: cam.y - dy / cam.k, k: cam.k }, held = view.pane ? cam.held(to) : to
  if (Math.hypot(held.x - cam.x, held.y - cam.y) * cam.k > 1) { if (!many) home ??= { ...cam.aim }; cam.go(held); redraw() }
}
function placeEditor(): void {
  const f = findThing(root, editing!.id)
  if (!f) return
  const { s, t } = f, { X, Y, R } = s.table, w = t.w * R * cam.k, h = painter.ratio(t.o, t.wear) * w, x = cam.sx(X + t.x * R), y = cam.sy(Y + t.y * R), k = w / 250
  ctx.fillStyle = noteColor(t.o, t.wear); ctx.beginPath(); ctx.roundRect(x - w / 2, y - h / 2, w, h, w * t.wear.card.round); ctx.fill()
  for (const v of ['--map-ink', '--map-text']) inline.style.setProperty(v, t.wear.css[v]!)
  inline.style.width = 250 * (NOTE.width + 0.03) + 'px'; inline.style.height = (h / k) - 250 * 0.08 + 'px'
  inline.style.transform = `translate(${x - w / 2 + w * NOTE.x}px,${y - h / 2 + w * NOTE.y}px) scale(${k})`
}
function written(value: string): void {
  if (!editing) return
  const { id, doc, before, forget, all } = editing, text = value.trim()
  editing = null; if (home) cam.stop(); hide(); painter.choose(pressed); shelter(all)
  if (!text && forget) { forget(); store.remove(doc, id) }
  else if (!text) { store.change(doc, id, { text: before['text'] ?? '' }); deleteThing(before, doc) } // emptied by mistake, it comes back with its words
  else {
    const fields = isUrl(text) ? fromText(text) : { text: value }
    // every letter is already there: written again it would only leave again, and what is done next would wait for it
    if (isUrl(text) || store.object(doc, id)?.['text'] !== value) store.change(doc, id, fields); else store.done(doc)
    if (!forget) undoFields(doc, id, before, fields)
    void postcard(doc, id, fields)
  }
  redraw()
}

/** What is written on a day or in a list: `ui/lines.ts`. */
const lines = linesSheet($('lines'), {
  // several letters may come before the next frame
  thing(id) { refresh(); return whole(id)?.o }, beside: env.beside, mine: env.mine, face: env.face,
  people(id) { const s = findThing(root, id)?.s, me = env.mine(id)[0]; return !s || s.people < 2 ? [] : [me, ...[...s.who.keys()].filter((k) => k !== me)] },
  together(all) { asOne(() => { for (const [id, fields] of all) { const f = whole(id); if (f) revise(f.doc, id, fields) } }) },
  sealed(id) { const f = whole(id); return !f || store.sealed(f.doc) },
  put(id, fields) { const f = whole(id); if (f) store.change(f.doc, id, fields) },
  revise(id, fields) { const f = whole(id); if (f) revise(f.doc, id, fields) },
  written(id, fields, before) { const f = whole(id); if (!f) return; if (Object.keys(fields).some((k) => !alike(f.o[k], fields[k]))) store.change(f.doc, id, fields); else store.done(f.doc); undoFields(f.doc, id, before, fields) },
  full: () => cannot(words.noMoreLines),
  known(f) { if (sure) f(); else void begun.then(f) },
  moved() { painter.age++; if (lines.on) grownPanel = true; shelter(); redraw() },
})
/** The panel that is open at the bottom, or beside the map. */
const panel = (): HTMLElement => (lines.on ? $('lines') : $('look'))
function openLines(id: string, day: string, now: boolean): void { closeMenu(); closeLook(); hush(); play(null); press(null); lines.open(id, day, now) }

/* ---------- what to do and what is coming, from every space: `map/outside.ts` and `ui/agenda.ts` ---------- */

const OUTSIDE = 'spaces.outside', kept = new Kept(), readOnce = new Set<string>()
if (!demo) try { kept.load(localStorage.getItem(OUTSIDE) ?? '{}') } catch { /* only a shortcut: it comes from the spaces */ }
let gathering = 0, reading = 0, gathered: Promise<void> | null = null, caughtUp = false
/** Only when nothing moves and nobody is touching: the map comes first. The closed ones wait longer, because whoever has just opened the app is about to do something. */
function gatherSoon(): void {
  clearTimeout(gathering); clearTimeout(reading)
  gathering = window.setTimeout(() => { if (!scheduled && !fingers.size) void gather() }, caughtUp ? 80 : 0)
  reading = window.setTimeout(() => { if (!scheduled && !fingers.size && !document.hidden) void readNext() }, 2000)
}
/** One that has never been asked is read once. When it has been, the map is drawn again: then it is asked, and the next one has its turn. */
async function readNext(): Promise<void> {
  const s = root.spaces.find((s) => !s.ready && !kept.has(s.doc) && !readOnce.has(s.doc) && !unreadable.has(s.doc))
  if (!s) return
  readOnce.add(s.doc); await store.load(s.doc).catch((e) => console.error(s.doc, e)); await gather(); await readNext()
}
/** Asks each document that is in memory what it has to say, if it has changed. */
function gather(): Promise<void> { return (gathered ??= gatherAll().catch((e) => console.error(e)).finally(() => { gathered = null; caughtUp = true })) }
async function gatherAll(): Promise<void> {
  refresh()
  const places = [root, ...root.spaces]; let news = kept.only(new Set(places.map((s) => s.doc)))
  for (const s of places) {
    if (!s.ready) continue
    const from = [store.rev(s.doc), s.people, known(), self(s.doc), env.me].join(' ')
    if (kept.from(s.doc) === from) continue
    const l = await collect(s === root ? [root] : insideOf(s), async (type) => (contents.has(type) ? contents.ready(type) ?? await contents.get(type) : undefined), (c, o) => c.outside!(o, env), dayOfDate())
    if (kept.set(s.doc, l, from)) news = true
  }
  if (news) drawn(OUTSIDE, () => kept.save())
  agenda.paint()
}
function rows(): Row[] {
  return [root, ...root.spaces].flatMap((s) => {
    const l = kept.of(s.doc), me = [self(s.doc), env.me], locked = store.sealed(s.doc), alone = s.people < 2, places = new Map<string, { readonly name?: string; readonly color?: string }>()
    // how it is called and which colour it has now, when it is known better than the last time
    const now = (id: string) => { let p = places.get(id); if (!p) { const k = findSpace(root, id); places.set(id, p = !k || !(k.ready || k === s) ? {} : k === root ? { name: words.myMap, color: P.sheets[0]! } : { ...(k.name && { name: k.name }), color: colorOf(k) }) } return p }
    return l.map((n) => ({ ...n, ...now(n.in), doc: s.doc, locked, ...forMe(n.it, me, alone, locked) }))
  })
}
const agenda = agendaPanel($<HTMLButtonElement>('agenda'), $('agendaList'), {
  rows, face: env.face, go: (r) => void goTo(r),
  opened() { closeMenu(); closeLook(); closeInvite(); hush(); play(null); press(null); void (async () => { for (const d of new Set(rows().map((r) => r.doc))) await store.load(d).catch((e) => console.error(d, e)); await gather() })() },
  async settle(r) {
    try { await store.load(r.doc) } catch { return failed(words.cannotOpen(r.name)) }
    if (!sure) await begun
    refresh()
    const f = whole(r.card), v = f && contents.ready(f.o.type)?.settle?.(f.o, r.it.id, env)
    if (!v) return
    revise(f.doc, r.card, v)
    // the round that may be going on has already passed by here
    await gathered; await gather()
  },
})
/** The card one is on the way to: what has opened for it does not close because one changes place. */
let goingTo: string | null = null
async function goTo(r: Row): Promise<void> {
  const next = (): Promise<unknown> => new Promise(requestAnimationFrame)
  goingTo = r.card
  try { await flyTo(r); while (!cam.still) await next(); await next() } finally { if (goingTo === r.card) goingTo = null }
}
/** Straight to that thing, wherever it is, near enough to read it; and for a moment it can be told from the others. */
async function flyTo(r: Row): Promise<void> {
  arrive(); home = null
  try { await store.load(r.doc) } catch { return failed(words.cannotOpen(r.name)) }
  refresh()
  let f = findThing(root, r.card)
  if (!f) { const s = findSpace(root, r.in); return s && enter(s) }
  const c = await contents.get(f.t.o.type).catch(() => null), reveal = (): void => { const o = whole(r.card)?.o; if (o) c?.reveal?.(o, r.it.id, env); painter.age++; refresh() }
  if (many) {
    // first its pane grows, then one goes there: while it grows the map in it stands still
    paneFor(f.s); refresh()
    reveal(); if (many && grown !== view) layOut()
    while (view.moving) { await new Promise(requestAnimationFrame); if (fingers.size) return }
  } else reveal()
  refresh(); f = findThing(root, r.card); if (!f) return
  const { s, t } = f, { X, Y, R } = s.table, w = t.w * R, ratio = painter.ratio(t.o, t.wear), near = (a: Rect): number => Math.min(Math.min(440, a.w * 0.86) / w, a.h / (ratio * w))
  // in the part of the screen that is left: if a sheet has opened, over it or beside it, wherever the card is bigger
  const b = lines.on && !view.pane ? $('lines').getBoundingClientRect() : null, { W, H } = cam, high = bars.top + 8
  const [a] = (view.pane ? [{ x: 0, y: 10, w: W, h: H - 20 }] : !b ? [{ x: 0, y: 105, w: W, h: H - 210 }] : [{ x: 0, y: high, w: W, h: b.top - high - 10 }, { x: 0, y: high, w: b.left - 10, h: H - high - 10 }]).sort((p, q) => near(q) - near(p)), k0 = near(a!)
  // never from so far that the space is still closed; that of a pane never is
  const k = s.parent && !(view.pane && s === view.base) ? Math.max(k0, cam.on(s).k) : k0
  cam.go({ x: X + t.x * R - (a!.x + a!.w / 2 - W / 2) / k, y: Y + t.y * R - (a!.y + a!.h / 2 - H / 2) / k, k }); redraw()
  flash(t.o.id)
}
let lit = 0
function flash(id: string): void {
  const n = ++lit, free = (): boolean => n === lit && !pressed && !!$('look').hidden
  setTimeout(() => { if (!free()) return; painter.choose(id, calm()); redraw(); setTimeout(() => { if (free()) { painter.choose(null); redraw() } }, 1800) }, calm() ? 0 : 600)
}

/** A field for the name of a space: it is written while typing, and undone all at once. */
function naming(f: HTMLInputElement, which: () => Space | null | undefined): void {
  let was: { doc: string; id: string; name: string } | null = null
  f.onfocus = () => { const s = which(); was = s?.parent ? { doc: s.doc, id: s.id, name: s.name } : null; f.select() }
  f.oninput = () => { f.size = Math.max((f.value || words.unnamed).length, 4); if (was) store.change(was.doc, was.id, { name: f.value }) }
  f.onblur = () => { const w = was; was = null; if (w) undoFields(w.doc, w.id, { name: w.name }, { name: f.value }) }
  f.onkeydown = (e) => { if (e.key === 'Enter' || e.key === 'Escape') { e.stopPropagation(); f.blur() } }
  // with a finger it is written on the sheet, like everything else on the map: the field does not take the focus, or the keyboard would come twice
  f.onmousedown = (e) => { if (byFinger() && !f.readOnly) e.preventDefault() }
  f.onclick = () => {
    const s = byFinger() && !f.readOnly && document.activeElement !== f && which()
    if (!s || !s.parent) return
    const { doc, id, name } = s, css = getComputedStyle(f), one = (text: string): string => text.replace(/\s*\n\s*/g, ' ').slice(0, f.maxLength)
    press(null); closeMenu(); f.parentElement!.classList.add('writing')
    writing = {
      put(text) { if (/\n/.test(text)) inline.value = one(text); store.change(doc, id, { name: one(text) }); redraw() },
      end(text) { f.parentElement!.classList.remove('writing'); undoFields(doc, id, { name }, { name: one(text) }); redraw() },
    }
    inline.value = name; inline.maxLength = f.maxLength; inline.enterKeyHint = 'done'; inline.setAttribute('aria-label', f.getAttribute('aria-label')!)
    onSheet.open({ paper: '#ffffff', ink: css.color, font: css.fontFamily }); inline.select()
  }
}
inline.onkeydown = (e) => { if (writing && !editing && e.key === 'Enter') { e.preventDefault(); inline.blur() } }
naming($<HTMLInputElement>('name'), () => here)
$('exit').onclick = () => { const s = current(); if (s.parent && s !== view.base) enter(s.parent) }

/* ---------- adding ---------- */

const isUrl = (s: string): boolean => /^https?:\/\/\S+$/i.test(s.trim())
/** The colours of a note: the same crayons as the spaces, and white. */
const PAPERS = [...P.crayons, '#ffffff'], anyPaper = (): string => PAPERS[Math.floor(Math.random() * PAPERS.length)]!
/** What was copied or written, as something to put on the map. One word that happens to be a link is still a word. */
function fromText(s: string, html = ''): Record<string, Json> {
  const l = copied(s, html)
  if (l && (isUrl(s) || l.title?.includes(' '))) return { type: 'link', text: l.title ?? l.url.replace(/^https?:\/\/(www\.)?/i, '').slice(0, 60), url: l.url }
  return { type: 'note', text: s.trim().slice(0, 2000), color: anyPaper() }
}
/**
 * The card of a link is already there: if its site tells something, it becomes a postcard. Only who pastes asks, once.
 * `fields` are those just written: they grow with what arrives, so that undoing takes away that too.
 */
async function postcard(doc: string, id: string, fields: Record<string, Json>): Promise<void> {
  const url = fields['url']
  if (fields['type'] !== 'link' || typeof url !== 'string') return
  const p = await preview(url), there = () => { const o = store.object(doc, id); return o?.type === 'link' && o['url'] === url } // meanwhile it may have been undone, or taken elsewhere
  if (!p || !there()) return
  const more: Record<string, Json> = { text: p.title }
  if (p.picture && !asks(doc)) try { const { blob, aspect } = await shrink(p.picture, 640); more['ref'] = await store.putFile(doc, blob); more['aspect'] = aspect } catch { /* the title is worth showing by itself */ }
  if (!there()) return
  Object.assign(fields, more); store.change(doc, id, more); redraw()
  if (dumpOpen) paintDump()
}
/** Files whose cover has been asked for since the app was opened: once is enough, even if it did not work. */
const covered = new Set<Json | undefined>()
/** The card of a file is already there: its cover comes when it is ready. Made once, by who adds it. `fields` grow with it, so that undoing takes away that too. */
async function giveCover(doc: string, id: string, fields: Record<string, Json>, file: Blob): Promise<void> {
  if (covered.has(fields['ref']) || asks(doc)) return
  covered.add(fields['ref'])
  const there = () => { const o = store.object(doc, id); return !!o && o['ref'] === fields['ref'] && !o['cover'] } // meanwhile it may have been undone, taken elsewhere, or covered by somebody else
  const p = await cover(file, String(fields['name']))
  if (!p) covered.delete(fields['ref']) // what reads it may not have arrived: the next time it is opened
  if (!p || !there()) return
  try {
    const { blob, aspect } = await shrink(p, 640), more = { cover: await store.putFile(doc, blob), aspect }
    if (!there()) return
    Object.assign(fields, more); store.change(doc, id, more); redraw()
    if (dumpOpen) paintDump()
  } catch { /* it keeps its icon */ }
}
const little = (): number => (Math.random() - 0.5) * 0.08

interface Added { readonly id: string; readonly doc: string; readonly forget: () => void }
interface Where { readonly doc: string; readonly at: Record<string, Json> }
/** In the middle of what I see, or at the point `p` of the map. */
function where(fields: Record<string, Json>, p: Point | null, scatter: boolean): Where {
  if (dumpOpen) return { doc: MAP, at: { parent: DUMP, z: Date.now() } }
  refresh()
  const { x, y } = p ?? cam, s = painter.spaceAt(view.base, x, y), j = () => (scatter ? ((Math.random() - 0.5) * 70) / cam.k : 0)
  // its id comes later: a big file has a place before it has a card
  const o = { ...fields, id: '', type: String(fields['type']) } as Obj, at = spot(s, x + j(), y + j(), widthOf(o), o)
  // a card one adds from the menu does not cover what is there
  if (!p && !scatter && !s.spaces[0]?.tile && contents.has(o.type) && contents.ready(o.type)?.create) return { doc: s.doc, at: roomFor(s, at, o) }
  // among the tiles the middle of the screen may be on a border: nobody has chosen it, so it goes where there is room
  return { doc: s.doc, at: { ...at, ...((!p || scatter) && s.spaces[0]?.tile && beside(s, Number(at['w']))) } }
}
function putAt(fields: Record<string, Json>, { doc, at }: Where): Added {
  const id = newId()
  change(doc, id, { ...fields, ...at })
  if (dumpOpen && at['parent'] === DUMP) { page.add(id); paintDump() }
  return { id, doc, forget: undoable(() => store.remove(doc, id)) }
}
const add = (fields: Record<string, Json>, p: Point | null = null, scatter = false): Added => putAt(fields, where(fields, p, scatter))
function addText(s: string, html: string, p: Point | null, scatter: boolean): void { const f = fromText(s, html), a = add(f, p, scatter); void postcard(a.doc, a.id, f) }
/**
 * Something a link has brought (`content/arriving.ts`). It waits in its bar, while one goes to where it has to be, and nothing is written before the tap: whoever writes a link does not write in the spaces of who opens it.
 * It leaves the address at once: loading the page again does not bring it back.
 */
function offer(): void {
  const o = arriving(location.hash)
  if (!o) return
  history.replaceState(null, '', location.pathname + location.search)
  const bar = $('arriving'), close = (): void => { bar.hidden = true; document.body.classList.remove('arriving') }
  bar.querySelector('span')!.textContent = String(o['title'] || o['text'] || words.todo)
  $('arrivingNo').onclick = close
  $('arrivingYes').onclick = () => { if (!blocked(null)) { close(); void putArrived(o) } }
  bar.hidden = false; document.body.classList.add('arriving')
}
async function putArrived(o: Record<string, Json>): Promise<void> {
  await contents.get(String(o['type'])); add(o['type'] === 'note' ? { ...o, color: anyPaper() } : o); redraw()
}
/** Many arrive at once, and the photos are asked for once. */
let batch: { readonly t: number; readonly l: (() => void)[] } = { t: -Infinity, l: [] }
/** The document one adds to. */
const docAt = (p: Point | null): string => { if (dumpOpen) return MAP; refresh(); const { x, y } = p ?? cam; return painter.spaceAt(view.base, x, y).doc }
async function addFile(f: Blob, name: string, p: Point | null = null): Promise<void> {
  if (blocked(p)) return
  const doc = docAt(p), at = p ?? { x: cam.x, y: cam.y }
  // a big one does not go among the photos: only its cover would, and it is not worth stopping for
  if (asks(doc) && f.size <= 10e6) {
    if (performance.now() - batch.t > 1000) batch = { t: performance.now(), l: [] }
    const { l } = batch; l.push(() => void addFile(f, name, at))
    return noPhotos(doc, () => { for (const add of l.splice(0)) add() })
  }
  try {
    if ((f.type.startsWith('image/') && f.type !== 'image/svg+xml') || kindOf(name) === 'photo') {
      const { blob, aspect } = await shrink(f).catch(async () => { say(words.photoComing, undefined, undefined, { stay: true }); return shrink(await photo(f, name).finally(hush)) })
      add({ type: 'photo', ref: await store.putFile(doc, blob), aspect, name, rot: little() }, at, !p)
    } else if (f.size > 10e6) await addBig(f, name, at, !p)
    else { const fields: Record<string, Json> = { type: 'file', ref: await store.putFile(doc, f), name }, a = add(fields, at, !p); void giveCover(a.doc, a.id, fields, f) }
  } catch (e) { failed(e instanceof Away ? words.needsNetwork : words.cannotOpenFile) }
}
/** The big files on their way, by name. */
const leaving = new Set<string>()
/** Too big for a device: it goes to the far storage by itself, and its card comes when it has arrived, so there is never one that leads to nothing. */
async function addBig(f: Blob, name: string, p: Point, scatter: boolean): Promise<void> {
  const large = far?.large, there = storages.list().find((s) => s.id === far?.id)?.name?.() ?? ''
  if (!large) return cannot(words.fileTooBig)
  if (!store.far?.signedIn()) return cannot(words.bigGoesTo(there), true, words.connectTo(there), () => { far!.signIn().then(connected).then(() => addBig(f, name, p, scatter)).catch(farFailed) })
  let to = where({ type: 'file' }, p, scatter)
  // of a video a moment is enough; anything else would be read whole
  const seen = kindOf(name) === 'video' || f.size < 50e6 ? cover(f, name) : null
  leaving.add(name)
  try {
    const { send } = await import('./ui/sending.ts'), way = await send(large, to.doc, f, name)
    if (!way) return
    if (to.at['parent'] !== DUMP && !findSpace(root, String(to.at['parent']))) to = { doc: MAP, at: { parent: DUMP, z: Date.now() } } // the space is gone meanwhile
    const pic = await seen?.then((c) => c && shrink(c, 640)).catch(() => null)
    putAt({ type: 'file', name, big: way, ...(pic && !asks(to.doc) && { cover: await store.putFile(to.doc, pic.blob), aspect: pic.aspect }) }, to); keepWith(store, way, to.doc)
  } catch (e) { farFailed(e) } finally { leaving.delete(name) }
}
async function paste(p: Point | null = null): Promise<void> {
  closeMenu()
  if (blocked(p)) return
  try {
    for (const c of await navigator.clipboard.read()) {
      const im = c.types.find((t) => t.startsWith('image/'))
      if (im) return await addFile(await c.getType(im), words.photo, p)
      const read = async (t: string) => (c.types.includes(t) ? (await c.getType(t)).text() : ''), s = await read('text/plain')
      if (s.trim()) return addText(s, await read('text/html').catch(() => ''), p, !p)
    }
    say(words.clipboardEmpty)
  } catch { cannot(words.clipboardRefused) }
}
$('paste').onclick = () => void paste()
addEventListener('paste', (e) => {
  if (typing() || !e.clipboardData || !$('settings').hidden) return
  const files = [...e.clipboardData.files], s = e.clipboardData.getData('text'), html = e.clipboardData.getData('text/html')
  const p = dumpOpen ? null : underMouse()
  if (blocked(p)) return
  if (files.length) files.forEach((f, i) => void addFile(f, f.name, p && { x: p.x + (i * 24) / cam.k, y: p.y + (i * 24) / cam.k })); else if (s.trim()) addText(s, html, p, true)
})
/** With a keyboard, things go where the mouse is. `null` when it is not over the map, or there is none. */
let mouse: Point | null = null
canvas.addEventListener('pointermove', (e) => { mouse = e.pointerType === 'mouse' ? { x: e.clientX, y: e.clientY } : null })
canvas.addEventListener('pointerleave', () => { mouse = null })
const underMouse = (): Point | null => mouse && pointAt(mouse.x, mouse.y)
/** That point of the map, in the pane that is there. */
function pointAt(x: number, y: number): Point | null { if (many) { const v = paneAt(x, y); if (!v) return null; if (v !== view) turnTo(v) } return { x: cam.wx(x), y: cam.wy(y) } }
/** The first letter is enough to start. It is not caught: the field takes the focus before it arrives, so accents and other alphabets work too. */
const startsWriting = (e: KeyboardEvent): boolean => !e.repeat && !e.metaKey && (!(e.ctrlKey || e.altKey) || e.getModifierState('AltGraph') || /mac/i.test(navigator.platform) && !e.ctrlKey) && (e.key === 'Dead' || e.key === 'Process' || ([...e.key].length === 1 && !/[\s+=-]/.test(e.key)))
addEventListener('dragover', (e) => e.preventDefault())
addEventListener('drop', (e) => { e.preventDefault(); for (const f of e.dataTransfer?.files ?? []) void addFile(f, f.name, dumpOpen ? null : pointAt(e.clientX, e.clientY)) })
const picker = $<HTMLInputElement>('file')
let pickedAt: Point | null = null
picker.onchange = () => { for (const f of picker.files ?? []) void addFile(f, f.name, pickedAt); picker.value = ''; pickedAt = null }
const choosePhotos = (p: Point | null): void => { const doc = docAt(p); if (asks(doc)) return showPhotos(doc); pickedAt = p; picker.click() }

/* ---------- what can be put on the map: from the +, or from two taps right there ---------- */

function write(p: Point | null): void { if (blocked(p)) return; const n = add({ type: 'note', text: '', color: anyPaper() }, p); edit(n.id, n.forget) }
interface Entry { readonly id: string; readonly label: string; readonly full?: string; readonly icon: string; /** Where, or `null` for the middle of the screen. */ add(p: Point | null): void }
/** What has just been added is in sight, also when there was room only further on. */
function bring(id: string): void {
  const f = findThing(root, id)
  if (!f) return
  const { X, Y, R } = f.s.table, x = X + f.t.x * R, y = Y + f.t.y * R, w = (f.t.w * R * cam.k) / 2, h = w * painter.ratio(f.t.o)
  if (cam.sx(x) - w < cam.L || cam.sx(x) + w > cam.L + cam.W || cam.sy(y) - h < cam.T || cam.sy(y) + h > cam.T + cam.H) cam.go({ x, y, k: cam.k })
}
function addContent(id: string, p: Point | null): void {
  const put = (c: Content): void => { const a = add({ type: id, ...c.create?.(env) }, p); if (dumpOpen) return; refresh(); if (!p) bring(a.id); if (c.written) openLines(a.id, '', true) }, c = contents.ready(id)
  // at once when it can be: the keyboard opens only inside the touch
  if (c) put(c); else contents.get(id).then(put, () => cannot(words.needsNetwork))
}
/** In rows of three. The last ones are the nearest to the thumb. */
const entries = (): Entry[] => [
  ...games.list().map((g) => ({ id: g.id, label: g.name?.() ?? g.id, icon: g.icon ?? icons.again, add: (p: Point | null) => { void games.get(g.id).then(redraw, () => {}); play(add({ type: 'game', game: g.id }, p).id) } })),
  ...contents.list().filter((c) => using.menu.includes(c.id)).map((c) => ({ id: c.id, label: c.name?.() ?? c.id, icon: c.icon ?? icons.add, add: (p: Point | null) => addContent(c.id, p) })),
  { id: 'paste', label: words.paste, icon: icons.paste, add: (p) => void paste(p) },
  { id: 'photo', label: words.photoOrFile, icon: icons.photo, add: choosePhotos },
  { id: 'draw', label: words.draw, icon: icons.draw, add: startDrawing },
  { id: 'space', label: words.space, full: words.newSpace, icon: icons.space, add: newSpace },
  { id: 'note', label: words.write, icon: icons.edit, add: write },
]
/** Around that point of the screen, or over the + when there is none. */
function openMenu(at: Point | null): void {
  if (blocked(at && { x: cam.wx(at.x), y: cam.wy(at.y) })) return
  press(null); closeLook(); hush()
  for (const id of using.menu) contents.get(id).catch(() => { /* asked again when it is chosen */ })
  const p = at && { x: cam.wx(at.x), y: cam.wy(at.y) }, b = $('plus').getBoundingClientRect(), plus = { x: b.x + b.width / 2, y: b.y + b.height / 2 }
  // from the + there is no "paste": it is right beside it, and does the same
  showMenu(entries().filter((e) => at || e.id !== 'paste').map((e) => ({ label: e.id === 'photo' && asks(docAt(p)) ? words.showPhotos : e.label, icon: e.icon, ...(e.full && { full: e.full }), act: () => { closeMenu(); e.add(p); redraw() } })), at ?? { x: plus.x, y: screen.H }, at ?? plus, screen.W, screen.H)
  $('plus').setAttribute('aria-expanded', String(!at)); still = performance.now() + 260; redraw()
}
function closeMenu(): void { $('menu').hidden = true; $('plus').setAttribute('aria-expanded', 'false') }
/**
 * What each gesture on an empty spot does: open the menu (`ask`), or add one of the entries at once.
 * Only what the person has chosen is written down. The other gesture, if never chosen, does what this one no longer does; chosen the same on purpose, they stay the same.
 */
function gestureOf(g: Gesture): string {
  const me = store.object(MAP, 'me'), pick = (k: string) => { const v = me?.[k]; return v === 'ask' || entries().some((e) => e.id === v) ? (v as string) : undefined }
  const [first, second] = g === 'twice' ? ['ask', 'space'] : ['space', 'ask']
  return pick(g) ?? (pick(g === 'twice' ? 'longPress' : 'twice') === first ? second! : first!)
}
function onEmpty(g: Gesture, at: Point): void {
  if (blocked({ x: cam.wx(at.x), y: cam.wy(at.y) })) return
  const id = gestureOf(g), e = entries().find((e) => e.id === id)
  if (e) { e.add({ x: cam.wx(at.x), y: cam.wy(at.y) }); redraw() } else openMenu(at)
}
/** A space and the menu come while still holding; the rest when letting go, because the browser gives keyboard, files and clipboard only then. */
function holdEmpty(at: Point): Grip {
  const id = gestureOf('longPress')
  if (id === 'space') { onEmpty('longPress', at); return idle }
  if (id !== 'ask') return { move() {}, drop: () => onEmpty('longPress', at), cancel() {} }
  onEmpty('longPress', at); slid = at
  // like the +: without lifting the finger one can slide onto an entry
  return { move: (x, y) => light(entryAt(x, y)), drop(x, y) { light(null); entryAt(x, y)?.click() }, cancel: closeMenu }
}

/* the + is tapped, or held and slid onto an entry: a single gesture */
let sliding = false, slid = { x: 0, y: 0 }
const entryAt = (x: number, y: number): HTMLElement | null => (Math.hypot(x - slid.x, y - slid.y) < 12 ? null : (document.elementFromPoint(x, y)?.closest<HTMLElement>('#menu button') ?? null))
const light = (b: Element | null): void => { for (const k of $('menu').children) k.classList.toggle('on', k === b) }
$('plus').onpointerdown = (e) => { try { (e.target as Element).releasePointerCapture(e.pointerId) } catch { /* it was not captured */ } sliding = !!$('menu').hidden; slid = { x: e.clientX, y: e.clientY }; if (held) letGo(); if (sliding) openMenu(null); else closeMenu() }
$('plus').onclick = (e) => { if (e.detail === 0) { if ($('menu').hidden) openMenu(null); else closeMenu() } }
addEventListener('pointermove', (e) => { if (sliding) light(entryAt(e.clientX, e.clientY)) })
addEventListener('pointerup', (e) => { if (!sliding) return; sliding = false; light(null); entryAt(e.clientX, e.clientY)?.click() })
addEventListener('pointercancel', () => { sliding = false })

/* ---------- colour: one for everybody and, if you like, one only for you ---------- */

/** Only for me, or for everybody in there. */
let onlyMe = false
/** "Edit everything": the whole map, and not what is chosen. */
let everything = false
/** What is being changed when it is not the place one is in, nor the several that are chosen: a space, or a card. */
let coloring: string | null = null
/** What was chosen when the panel was opened: it is chosen again when it closes. */
let before: string | null = null
/** It was opened for the several that are chosen. */
let bunch = false
const text = (label: string, act: () => void, pressed?: boolean, cls = ''): HTMLButtonElement => button(label, () => { act(); redraw(); if (!$('look').hidden) paintLook() }, 'text ' + cls, pressed)
/** What is only mine about a space or a card: on my map, where nobody else reads it. */
const mine = (id: string, fields: Record<string, Json>): void => revise(MAP, `mine_${id}`, { type: 'mine', ...fields })

/** What the pencil changes: what is chosen or, with nothing chosen, the place one is in. Nothing, on the map: then it is the map. */
interface Part extends Dressed { readonly id: string; readonly people: number; /** `null` in the dump. */ readonly around: Space | null; readonly s?: Space; readonly o?: Obj; readonly t?: Thing }
function part(id: string): Part | undefined {
  const s = findSpace(root, id), f = s ? undefined : findThing(root, id), d = s || f ? undefined : whole(id)
  if (s?.parent) return { id, doc: s.doc, dress: s.dress, own: s.own, worn: s.worn, people: s.people, around: s.parent, s }
  if (f) return { id, doc: f.t.doc, dress: f.t.dress, own: f.t.own, worn: f.t.worn, people: f.s.people, around: f.s, o: f.t.o, t: f.t }
  return d && { id, doc: d.doc, dress: null, own: null, worn: null, people: 1, around: null, o: d.o }
}
const aimed = (): string[] => (coloring ? [coloring] : picked?.size ? several(picked).map((a) => a.o.id) : current().parent ? [current().id] : [])
const parts = (): Part[] => aimed().flatMap((id) => part(id) ?? [])
/** Who cannot change it for the others can still do it for oneself, if it is a space. */
const locked = (p: Part): boolean => store.sealed(p.doc)
/** Those around it, and itself, where the looks given by others are not for me. */
const plains = (s: Space): Space[] => pathOf(s).filter((k) => k.plain)
/** Something of it is as only I see it. */
const mineAlone = (p: Part): boolean => !!p.s && (!!p.s.mine || !!p.own || p.s.shut || (plains(p.s).length > 0 && (theirs(p, p.people) || lentIn(p.s))))
const withOthers = (l: readonly Part[]): boolean => l.length > 0 && l.every((p) => p.s && (p.people > 1 || locked(p)))
function aimAt(id: string | null, back: string | null = null): void {
  coloring = id; before = back; everything = false; bunch = !id && !!picked?.size
  const l = parts(); onlyMe = withOthers(l) && l.some((p) => locked(p) || mineAlone(p))
}
/** What the button in the corner would change now, or is changing: its drawing and its name say it. */
let drawnPen = ''
function paintPen(): void {
  if (!root) return
  const open = !$('look').hidden, pin = open ? undefined : pinned.find((p) => keyOf(p.id) === pressed), one = open || !pressed || pin ? undefined : editable(pressed)
  const l = open || !one ? (pin ? [] : parts()) : [one], [p] = l, s = p?.s
  const icon = pin || (s && l.length === 1) ? icons.editSpace : l.length > 1 ? icons.editMany : p ? icons.color : icons.editMap
  const name = pin ? words.editNamed(nameOf(pin)) : l.length > 1 ? words.editMany(l.length) : s ? words.editNamed(s.name || words.unnamed) : p ? words.editCard : words.editMap
  if (drawnPen === name + icon) return
  drawnPen = name + icon
  const b = $('crayon'); b.querySelector('svg')!.innerHTML = icon; b.title = name; b.setAttribute('aria-label', name)
}
/** A thing that has something the pencil can change. In the dump only a note has: there is nothing around to look different from. */
function editable(id: string): Part | undefined {
  const p = part(id)
  return p && (p.s || (!locked(p) && (p.around || p.o?.type === 'note'))) ? p : undefined
}
let painted = ''
function paintLook(): void {
  refresh(); paintPen()
  const l = parts(), [first] = l, what = $('what'), colors = $('colors'), options = $('options'), keep = colors.scrollLeft
  if (!strokes && ((coloring && !first) || (bunch && !picked?.size))) return closeLook()
  // where a space around gives the look, changing the whole map would change nothing in sight
  const dump = !!first && !first.around, choice = !!first && !dump && l.every((p) => !giver(p.around))
  if (!choice) everything = false
  const map = !first || everything, notes = !map && l.every((p) => p.o?.type === 'note'), spaces = map ? [] : l.flatMap((p) => p.s ?? []), all = spaces.length === l.length
  // buttons replaced under a finger lose the tap: they change only when what they show does
  const now = JSON.stringify([l.map((p) => [p.o ?? [p.id, p.s!.name, colorOf(p.s!), p.s!.mine, p.s!.shut, p.s!.plain], p.dress, p.own, p.worn, p.people, p.o && painter.wearOf(p.o).id, p.o && picturesOf(p.o)]), choice, everything, onlyMe, !!strokes, penColor, sheet(), theme.id, first?.around && lookOf(first.around), look.changing, own()])
  if (now === painted && $('look').querySelector('button')) return
  painted = now
  const tap = (act: () => void) => () => { act(); paintLook(); redraw() }
  what.hidden = !!strokes || !choice
  what.replaceChildren(...(what.hidden ? [] : [false, true].map((v) => {
    const b = text('', () => { everything = v; look.changing = false }, everything === v), label = v ? words.editEverything : words.editChosen
    b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${v ? icons.editMap : l.length > 1 ? icons.editMany : first!.s ? icons.editSpace : icons.color}</svg>`; b.append(label); b.setAttribute('aria-label', label)
    return b
  })))
  if (strokes || dump) $('looks').replaceChildren(); else look.paint($('looks'))
  colors.hidden = !strokes && (look.changing || everything || (!!first && !notes && !all))
  const same = <T>(v: readonly T[]): T | undefined => (v.every((c) => c === v[0]) ? v[0] : undefined)
  if (strokes) colors.replaceChildren(...[...P.crayons, '#a5a0b8'].map((c, i) => crayonButton(words.crayon(i + 1), theme.tint(c), penColor === c, tap(() => { penColor = c }))))
  else if (notes) { const on = same(l.map((p) => p.o!['color'])); colors.replaceChildren(...PAPERS.map((c, i) => crayonButton(words.color(i + 1), painter.wearOf(first!.o!).tint(c), on === c, tap(() => asOne(() => { for (const p of l) revise(p.doc, p.id, { color: c }) }))))) }
  else if (!first) colors.replaceChildren(...P.sheets.map((c, i) => sheetButton(words.sheet(i + 1), theme.tint(c), sheet() === c, tap(() => revise(MAP, 'sheet', { type: 'sheet', color: c })))))
  else if (!colors.hidden) { const on = same(spaces.map(colorOf)); colors.replaceChildren(...P.crayons.map((c, i) => crayonButton(words.color(i + 1), spaces[0]!.wear.tint(c), on === c, tap(() => asOne(() => { for (const s of spaces) paintSpace(s, c) }))))) }
  const others = !map && withOthers(l)
  options.replaceChildren(...(strokes ? [text(words.undoStroke, () => strokes?.pop()), text(words.done, endDrawing, undefined, 'hot last')] : [
    ...(others && !l.some(locked) ? [text(words.forEverybody, () => { asOne(() => l.forEach(forAll)); onlyMe = false }, !onlyMe)] : []),
    ...(others ? [text(words.onlyForMe, () => { onlyMe = true }, onlyMe)] : []),
    text(words.done, finishLook, undefined, 'hot last'),
  ]))
  colors.scrollLeft = keep
  // the panel can be tall: what undoes the last choice stays in sight, just above it
  const panel = $('look').getBoundingClientRect(); $('undo').style.setProperty('--over', panel.left < 90 ? `${panel.height + 28}px` : '14px')
  shelter()
  if ((coloring || picked) && panel.height !== tall) { grownPanel = true; redraw() }
  tall = panel.height
}
/** Who can only look, going back to the colour it was given, has none of one's own. */
function paintSpace(s: Space, c: string): void {
  if (onlyMe || store.sealed(s.doc)) return mine(s.id, { color: store.sealed(s.doc) && c === s.color ? null : c })
  revise(s.doc, s.id, { color: c }, { color: s.color }); if (s.mine) mine(s.id, { color: null })
}
/** Nothing of it is only mine any more: I see what the others see. */
function forAll(p: Part): void {
  if (p.s?.mine || p.own || p.s?.shut) mine(p.id, { color: null, theme: null, closed: null })
  if (p.s && mineAlone(p)) for (const k of plains(p.s)) mine(k.id, { plain: null })
}
/** How tall the panel was. */
let tall = 0
const own = (): Recipe | null => { const o = store.object(MAP, 'me')?.['ownTheme']; return o ? looks.read(o) : null }
const wearing = (): Recipe => looks.read(store.object(MAP, 'me')?.['theme'] ?? usual)
/** The look of one of those being changed. "Only the name", chosen for that space before it was a part of its look, still counts. */
const lookOn = (p: Part): Recipe => { const r = p.worn ? looks.read(p.worn) : p.around ? lookOf(p.around) : wearing(); return p.s?.shut ? { ...r, closed: 'name' } : r }
const follows = (p: Part): boolean => !p.worn && !p.s?.shut
/** Gives it that look, or that of what is around it. Hidden only for me, the ones others have given to what is in there are hidden too. */
function dressUp(p: Part, r: Recipe | null): void {
  if (p.s && (onlyMe || locked(p))) return mine(p.id, { theme: r ? (r as unknown as Json) : 'around', plain: true, closed: null })
  if (r || p.dress) revise(p.doc, p.id, { theme: r && ({ ...r, by: env.me } as unknown as Json) })
  if (p.own || p.s?.shut) mine(p.id, { theme: null, closed: null })
}
/** It leaves its own look, so that the one of the whole map shows. What others have chosen is not taken away from them: it is hidden, only for me. */
function undress(p: Part): void {
  if (follows(p)) return
  if (p.dress && (onlyMe || locked(p) || theirs(p, p.people))) return mine(p.id, { theme: 'around', closed: null, ...(p.s && { plain: true }) })
  if (p.dress) revise(p.doc, p.id, { theme: null })
  if (p.own || p.s?.shut) mine(p.id, { theme: null, closed: null })
}
/** One that the person has made is also kept aside, to find it again after trying others. */
function wearLook(r: Recipe, made: boolean, change?: Partial<Recipe>): void {
  const theme = r as unknown as Json, l = parts(), map = !l.length || everything, { radii, colors } = r
  asOne(() => {
    if (map) { revise(MAP, 'me', { theme }); l.forEach(undress) }
    else for (const p of l) dressUp(p, change && l.length > 1 ? { ...lookOn(p), ...(radii && { radii }), ...(colors && { colors }), ...change } : r)
    if (made) revise(MAP, 'me', { ownTheme: theme })
  })
  redraw()
}
/** Changes when a picture arrives, for a card that has one. */
const picturesOf = (o: Obj): number => (o['ref'] || o['cover'] ? images.arrived : 0)
/** The one that gives its look to `s`, from the inside out: nobody when it is the look of the map. */
const giver = (s: Space | null): Space | null => { for (let k = s; k?.parent; k = k.parent) if (k.worn) return k; return null }
/** The look of a place, as something in it sees it. */
const lookOf = (s: Space): Recipe => { const g = giver(s); return g ? looks.read(g.worn) : wearing() }
/** Somebody else has given a look of its own to a card, or to a space, that is in there. */
const lentIn = (s: Space): boolean => s.things.some((t) => theirs(t, s.people)) || s.spaces.some((k) => theirs(k, k.people) || lentIn(k))
const look = lookMenu({
  looks, own,
  ready: themes.list().map((t) => ({ name: t.name!, recipe: themes.ready(t.id)! })),
  now: () => { const [p] = parts(); return p && !everything ? lookOn(p) : wearing() },
  apart() {
    const l = parts(), [p] = l
    if (!p?.around || everything) return null
    // one of each kind: what does not show on one may show on another
    const cards = [...new Map(l.flatMap((p) => (p.t ? [[p.t.o.type, p.t] as const] : []))).values()].slice(0, 3)
    return {
      around: lookOf(p.around), follows: l.every(follows), mixed: l.some((q) => follows(q) !== follows(p) || looks.of(lookOn(q)) !== looks.of(lookOn(p))),
      follow() { asOne(() => { for (const p of l) if (onlyMe || !follows(p) || p.dress) dressUp(p, null) }); redraw() },
      ...(cards.length && { card: { key: JSON.stringify(cards.map((t) => [t.o, picturesOf(t.o)])), many: cards.length, draw: (c, r, size, i) => portraitOf(cards[i]!, c, r, size) } }),
    }
  },
  given() {
    const l = parts(), [p] = l, s = p?.s
    if (!s || l.length > 1) return null
    const name = s.name || words.unnamed, { by: _, ...r } = (s.dress ?? {}) as Record<string, Json>, recipe = s.dress ? looks.read(r) : lookOf(s.parent!)
    if (everything) return theirs(s, s.people) ? { name, recipe, on: false, take: () => { const theme = recipe as unknown as Json; asOne(() => revise(MAP, 'me', { theme, ownTheme: theme })) } } : null
    // who can only look has no "for everybody" to go back to what everybody sees
    return locked(p) && (s.dress || lentIn(s)) ? { name, recipe, on: !s.own && !s.shut && !plains(s).length, take: () => asOne(() => { mine(s.id, { theme: null, closed: null }); for (const k of plains(s)) mine(k.id, { plain: null }) }) } : null
  },
  put: wearLook,
  repaint: () => paintLook(),
  photo: () => $('photo').click(),
  draw() { shapeFor = { coloring, before, everything, onlyMe }; closeLook(); shaping = []; canvas.classList.add('pen'); $('dock').hidden = true; $('shapeDock').hidden = false; say(words.drawShape, undefined, undefined, { up: true, stay: true }) },
})
/** The card itself, in another look: from close, its first corner, because in a small square it is there that one sees how it ends, its paper and its letters. */
function portraitOf({ o, doc }: Thing, c: CanvasRenderingContext2D, r: Recipe, size: number): void {
  const t = looks.of(r), p = new Painter(c, still0, { ...env, me: env.me, theme: t, image: (_, ref, w) => images.get(doc, ref, w * 2, false) }, contentOf), flat = { ...o, rot: 0 }, w = size * 1.7, m = size * 0.14
  p.thing(flat, m + w / 2, m + (w * p.ratio(flat, t)) / 2, w, false, t)
}
/** The line being drawn on the screen, to become the shape of the spaces. */
let shaping: [number, number][] | null = null
/** What it is for: the panel comes back as it was. */
let shapeFor: { readonly coloring: string | null; readonly before: string | null; readonly everything: boolean; readonly onlyMe: boolean } | null = null
function stopShaping(): void { shaping = null; canvas.classList.remove('pen'); $('dock').hidden = false; $('shapeDock').hidden = true; hush(); redraw() }
/** Without drawing it: nothing has changed, and what was chosen is chosen again. */
function leaveShaping(): void { stopShaping(); if (shapeFor?.before) press(shapeFor.before) }
$('shapeDone').onclick = leaveShaping
function endShaping(): void {
  const radii = looks.shapeOf(shaping ?? []); stopShaping()
  const f = shapeFor!; openLook(f.coloring, f.before); ({ everything, onlyMe } = f); look.changing = true; paintLook()
  if (radii) look.make({ shape: 'mine', radii }); else cannot(words.shapeTooSmall)
}
$<HTMLInputElement>('photo').onchange = async (e) => {
  const from = e.target as HTMLInputElement, f = from.files?.[0]; from.value = ''
  if (!f) return
  try {
    const picture = await createImageBitmap(f), colors = looks.colorsOf(picture)
    picture.close(); look.make({ palette: 'photo', colors })
  } catch { failed(words.cannotOpenFile) }
}
function closeLook(): void {
  lines.close()
  if ($('look').hidden || strokes) return
  $('look').hidden = true; coloring = before = null; everything = look.changing = false
  painter.choose(pressed); markDump(); paintPen(); redraw(); $('dock').hidden = false; $('crayon').setAttribute('aria-expanded', 'false'); shelter()
}
/** Finished with the pencil: what was chosen is chosen again, as it was. */
function finishLook(): void { const b = before; closeLook(); if (b) press(b) }
$('crayon').onclick = () => {
  if (strokes) return endDrawing()
  if (shaping) return leaveShaping()
  if (held) letGo()
  if (!$('look').hidden) return finishLook()
  const id = pressed, pin = pinned.find((p) => keyOf(p.id) === id)
  if (pin) return void pinnedSpace(pin.id).then((s) => { if (s) openLook(s.id, id) })
  openLook(id && editable(id) ? id : null, id)
}
/** The panel of the pencil, the same from the corner and from around a thing. `back`: what will be chosen again. */
function openLook(id: string | null, back = id): void {
  closeMenu(); hush(); play(null); press(null); look.changing = false; painted = ''; tall = 0; $('looks').replaceChildren(); $('look').hidden = false; aimAt(id, back); painter.choose(id, calm()); markDump()
  $('dock').hidden = true; $('crayon').setAttribute('aria-expanded', 'true'); paintLook()
}

/* ---------- drawing ---------- */

function startDrawing(): void { closeLook(); strokes = []; canvas.classList.add('pen'); $('dock').hidden = true; $('look').hidden = false; paintLook() }
function endDrawing(): void {
  const lines = strokes!.filter((l) => l.points.length > 1)
  strokes = null; canvas.classList.remove('pen'); $('look').hidden = true; $('dock').hidden = false; shelter(); redraw()
  if (!lines.length) return
  const p = lines.flatMap((l) => l.points), xs = p.map((a) => a[0]), ys = p.map((a) => a[1]), low = (v: number[]) => v.reduce((a, b) => Math.min(a, b)), high = (v: number[]) => v.reduce((a, b) => Math.max(a, b))
  const x0 = low(xs), y0 = low(ys), W = high(xs) - x0, H = high(ys) - y0, w = Math.max(W, H * 0.25, 8 / cam.k), cx = x0 + W / 2, s = painter.spaceAt(view.base, cx, y0 + H / 2), T = s.table
  if (onlyLook(s.doc)) return
  const short = (v: number) => Math.round(v * 1000) / 1000
  const id = newId()
  change(s.doc, id, {
    type: 'drawing', parent: s.id, x: (cx - T.X) / T.R, y: (y0 + H / 2 - T.Y) / T.R, w: w / T.R, z: Date.now(), thick: PEN / (w * cam.k), aspect: Math.max(H / w, 0.05),
    strokes: lines.map((l): Stroke => [l.color, ...l.points.flatMap(([x, y]) => [short((x - cx) / w + 0.5), short((y - y0) / w)])]),
  })
  undoable(() => store.remove(s.doc, id))
}

/* ---------- dump ---------- */

let dumpOpen = false, showAll = false, dumpRev = -1
const page = new Set<string>(), dumpText = $<HTMLTextAreaElement>('dumpText')
const dumped = (): Obj[] => { const d = store.doc(MAP); return d ? Object.keys(d.objects).map((id) => read(d, id)).filter((o) => o?.['parent'] === DUMP).sort((a, b) => Number(b!['z'] ?? 0) - Number(a!['z'] ?? 0)) as Obj[] : [] }
function paintDump(): void {
  const list = dumped()
  dumpRev = store.rev(MAP)
  dumpText.hidden = $('dumpDock').hidden = showAll
  $('dumpAll').textContent = showAll ? words.newPage : words.seeAll(list.length)
  // the sheets stay the same ones: replaced under a finger, they would lose it
  const shown = list.filter((o) => showAll || page.has(o.id)).map((o) => {
    const b = dumpButton(o.id) ?? newDumpButton(o.id), k = b.querySelector('canvas')!
    k.width = k.height = 260
    const p = new Painter(k.getContext('2d')!, cam, { ...env, me: env.me, image: (_id, ref, w) => images.get(MAP, ref, w) }, contentOf); p.wearOf = painter.wearOf
    const h = p.ratio(o)
    p.thing(o, 130, 130, Math.min(236, 236 / h))
    b.setAttribute('aria-label', contentOf(o).describe(o))
    return b
  }), now = [...$('grid').children]
  if (shown.length !== now.length || shown.some((b, i) => b !== now[i])) $('grid').replaceChildren(...shown)
  markDump()
}
function newDumpButton(id: string): HTMLElement {
  const b = button('', () => press(id))
  b.dataset['id'] = id; b.append(document.createElement('canvas'))
  pick(b, () => press(id), (x, y) => liftFromDump(whole(id)!.o, x, y))
  return b
}
const dumpButton = (id: string): HTMLElement | undefined => ([...$('grid').children] as HTMLElement[]).find((b) => b.dataset['id'] === id)
/** In the dump too, what is chosen stands out. */
function markDump(): void { for (const b of $('grid').children as HTMLCollectionOf<HTMLElement>) b.classList.toggle('chosen', b.dataset['id'] === (pressed ?? coloring)) }
/** The page fades and the map is there, with the thing in the hand. The page goes away only at the end: it is what holds the finger. */
function liftFromDump(o: Obj, x: number, y: number): Grip {
  press(null); saveDump(); dumpOpen = false; $('dump').classList.add('away')
  const g = lift(o, MAP, x, y), gone = () => { $('dump').hidden = true; $('dump').classList.remove('away') }
  return { move: g.move, drop(x, y, t) { gone(); g.drop(x, y, t) }, cancel() { gone(); g.cancel() } }
}
function saveDump(): void { const v = dumpText.value; if (!v.trim()) return; dumpText.value = ''; const id = newId(), f = fromText(v); change(MAP, id, { ...f, parent: DUMP, z: Date.now() }); undoable(() => store.remove(MAP, id)); void postcard(MAP, id, f); page.add(id); if (dumpOpen) paintDump() }
function closeDump(): void { press(null); closeLook(); saveDump(); dumpOpen = false; $('dump').hidden = true; redraw() }
dumpText.onblur = saveDump
$('toDump').onclick = () => { if (held) return letGo(); stopPicking(); closeMenu(); closeLook(); hush(); press(null); dumpOpen = true; page.clear(); showAll = false; $('dump').hidden = false; paintDump() }
$('dumpClose').onclick = closeDump
$('dump').onpointerdown = (e) => { if (!(e.target as Element).closest('#grid button')) { if ($('look').hidden) press(null); else finishLook() } }
$('dump').onscroll = () => { if (pressed) placeActions() }
$('dumpAll').onclick = () => { press(null); saveDump(); showAll = !showAll; page.clear(); paintDump() }
$('dumpPaste').onclick = () => void paste()
$('dumpFile').onclick = () => choosePhotos(null)

/* ---------- profile and settings ---------- */

const settings: SettingsHost = {
  crayons: P.crayons, demo,
  profile() { const m = store.object(MAP, 'me'); return { name: String(m?.['name'] ?? ''), color: String(m?.['color'] ?? '#ffffff') } },
  setProfile(p) { change(MAP, 'me', p); void introduce() },
  far: () => (far ? { name: storages.list().find((s) => s.id === far!.id)?.name?.() ?? far.id, connected: !!store.far?.signedIn(), connect, ...(stranger ? { stranger: { ...(stranger.known && { back: connect }), drop: () => leave(true, true) } } : remembered() && { signOut: demo ? stopPractice : leave }) } : null),
  sync() {
    if (!far || stranger || !remembered()) return null
    if (!store.far?.signedIn()) return { state: comingBack ? 'busy' : 'stopped' }
    const { busy, at, error } = store.syncState
    // the state of before stays while a round that finds nothing new goes by, or it would blink every 15 seconds
    if (!navigator.onLine) return { state: 'offline' }
    if (error !== null) return { state: 'failed', why: error instanceof Error ? error.message : String(error) }
    return at === null || (busy && store.pending) ? { state: 'busy' } : { state: 'done', at }
  },
  async about() {
    const there = store.far?.signedIn() ? store.far : undefined
    if (demo && !there) return {}
    // the example lives in memory: the browser's number would be about my real map
    const near = demo ? store.near.sizes!().then((s) => [...s.values()].reduce((a, b) => a + b, 0)) : navigator.storage?.estimate?.().then((e) => e.usage, () => undefined)
    const [here, used, account] = await Promise.all([near, there?.used?.().catch(() => undefined), there?.account?.().catch(() => undefined)])
    return { ...(here !== undefined && { here }), ...(used !== undefined && { far: used }), ...(account?.email && { email: account.email }) }
  },
  spaces() {
    refresh()
    const on = !!store.far?.signedIn(), state = (id: string) => on ? { state: store.aligned(id) ? 'done' as const : 'waiting' as const } : demo || remembered() ? {} : { state: 'here' as const }
    // who is in is told by the far storage: when it was connected and is not now, nobody knows
    const others = (s: Space) => on || demo || !remembered() ? { others: store.people(s.id).filter((p) => !p.me).map((p) => s.who.get(p.id)?.name ?? p.name) } : {}
    return [{ id: MAP, name: words.yourMap, color: settings.profile().color, ...state(MAP), map: true }, ...root.spaces.map((s) => ({ id: s.id, name: s.name || words.unnamed, color: theme.tint(colorOf(s)), ...(watch.link(s.id) ? { about: watch.closed.has(s.id) ? words.lookedClosed : words.lookedAt, closed: watch.closed.has(s.id) } : { ...others(s), ...state(s.id), open: store.isOpen(s.id) }) }))]
  },
  get find() { return far?.sharing?.find && findShared },
  async sizes() { return await (store.far?.signedIn() ? store.far : store.near).sizes?.() ?? new Map() },
  languages: languages.list().map((l) => ({ id: l.id, name: l.name?.() ?? l.id })),
  gesture(g) { const on = gestureOf(g); return [{ id: 'ask', name: words.askMe }, ...entries().map((e) => ({ id: e.id, name: e.full ?? e.label }))].map((c) => ({ ...c, on: c.id === on })) },
  setGesture(g, id) { change(MAP, 'me', { [g]: id }) },
  setLanguage(id) { void languages.get(id).then(changeLanguage) },
  exportAll() {
    void exportAll(store).then((b) => { const a = document.createElement('a'), u = URL.createObjectURL(b); a.href = u; a.download = `spaces-${new Date().toISOString().slice(0, 10)}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(u), 10_000) })
  },
  importAll(f) { importAll(store, f).then(() => { closeSettings(); if (many) alone(); cam.enter(current().parent ?? root); redraw(); say(words.copyRestored) }, (e: Error) => failed(e.message)) },
}
/** Everything already on screen is said again; the rest reads its words when it shows them. */
function changeLanguage(l: Language): void {
  speak(l)
  try { localStorage.setItem(LANGUAGE, l.id) } catch { /* it lasts until the page is closed */ }
  hush(); fillPage(); closeMenu(); listed = painted = drawnPen = ''; stale = true
  if (here) showHere(true)
  if (!$('settings').hidden) openSettings(settings)
  redraw()
}
function closeSettings(): void { (document.activeElement as HTMLElement | null)?.blur(); $('settings').hidden = true }
$('me').onclick = () => { ready(); closeMenu(); closeInvite(); press(null); hush(); openSettings(settings); if (store.pending) void store.flush() } // who opens them wants to see that everything is safe
$('settingsClose').onclick = closeSettings
/** In shared spaces the others see my name and my colour. */
async function introduce(): Promise<void> {
  const { name, color } = settings.profile()
  if (!name) return
  for (const id of store.ids()) {
    const me = store.people(id).find((p) => p.me)
    if (!me || id === MAP || store.sealed(id) || store.people(id).length < 2) continue
    const d = await store.load(id).catch(() => undefined), old = d && read(d, `person_${me.id}`)
    if (d && (old?.['name'] !== name || old['color'] !== color)) store.change(id, `person_${me.id}`, { type: 'person', name, color })
  }
}

/* ---------- the far storage: optional, asked for only when it is needed ---------- */

let far: StorageProvider | null = null
const watch = new Watch(store, MAP, () => far?.sharing)
store.onSealed = () => cannot(words.onlyLook)
store.belongs = (doc, way) => belongs(store, doc, way)
/** When I came into somebody's space having a copy of my own: it is on my map, so all my devices know it. */
const APART = 'apart_'
store.since = (id) => { const at = id === MAP ? undefined : store.object(MAP, APART + id)?.['at']; return typeof at === 'string' ? at : undefined }
/** It is written here that we are connected: if it goes away, somebody has signed out. */
let noted = false
/** The other tabs of this app, in this browser. */
let others: ReturnType<typeof tabs> | null = null
const remembered = (): boolean => { if (demo) return !!store.far; try { return localStorage.getItem(FAR) === far?.id } catch { return false } }
const ready = (): void => { far?.prepare?.().catch(() => {}) }
const farFailed = (e: unknown): void => { if (!(e instanceof NotYours)) failed(e instanceof Error ? e.message : String(e)); showFar() }
/** Sharing shows on a space of the map: what is inside follows it. */
function showFar(): void {
  const top = !!here?.parent && !here.parent.parent
  // in the example it comes with the practice storage: before, there is nobody to invite
  $('share').hidden = !here || !shareable(here)
  if (inviting && here?.parent && inviting.id !== here.id) closeInvite()
  // not before the first round: my spaces may be about to arrive, on a new device
  $('findShared').hidden = !far?.sharing?.find || !far.signedIn() || !firstRound
  offerGuide()
  $('cloud').hidden = !far || !!here?.parent || !remembered() || far.signedIn() || comingBack
}
/** The first round with the storage is over: an empty map is really empty. */
let firstRound = false
async function connected(): Promise<void> {
  // for another account nothing goes on. When nobody can tell who it is, it is asked again at every try, and until then nothing leaves
  try { await far!.door?.open() } catch (e) { if (e instanceof NotYours) throw e }
  if (!demo) try { localStorage.setItem(FAR, far!.id); noted = true } catch { /* it will be asked again next time */ }
  if (store.far !== far) store.connect(far)
  showFar(); if (!$('settings').hidden) openSettings(settings)
  await store.sync(); firstRound = true; showFar(); void watch.follow() // those only looked at come from their links: my map, just arrived, may have brought some
  await mended(); await takeName(); void introduce(); images.retry(); redraw()
}
/** The last round has read it. What has changed here since does not count. */
const seen = (id: string): boolean => store.syncState.error === null || store.aligned(id)
/** After the first round too: who had been mixed with another account is themselves again, before the others see them. */
async function mended(): Promise<void> {
  if (!account || !seen(MAP)) return
  const fix = await mend(store.doc(MAP), account)
  if (Object.keys(fix).length) { change(MAP, 'me', fix); avatar(settings) }
}
/** After the first round: my map, from another device, may already have the name I chose. */
async function takeName(): Promise<void> {
  if (settings.profile().name) return
  const name = (await far!.account?.().catch(() => undefined))?.name
  if (!name || settings.profile().name) return
  change(MAP, 'me', { name: [...name].slice(0, 30).join('') }); avatar(settings)
  if (!$('settings').hidden) openSettings(settings)
}
// signIn first, with nothing before it: a sign-in window opens only straight from the tap
function connect(): void { far!.signIn().then(connected).then(() => say(words.connected), farFailed) }
/** The storage may let me in again without a window. While it tries there is nothing to tap; if it never will, it says why. */
let comingBack = false
async function comeBack(): Promise<void> {
  if (!far?.resume || comingBack || far.signedIn() || !remembered()) return
  comingBack = true
  try { if (await far.resume()) void connected().catch(farFailed) } catch (e) { farFailed(e) } finally { comingBack = false; if (!far.signedIn()) ready(); showFar(); tellSync() }
}
/* whose the things here are, and going away */

const whose = new Whose(store, MAP)
/** Until then it is not known whose they are. */
let begun: Promise<void> = Promise.resolve(), sure = demo
/** Another account has found here what is not of theirs and is not certainly anywhere else. Until somebody chooses it stays out. `known`: the one of before can come back in. */
let stranger: { readonly known: boolean } | null = null
const keptInvite = (): string | null => { try { return sessionStorage.getItem(INVITE) } catch { return null } }
const keepInvite = (invite: string | null): void => { try { if (invite) sessionStorage.setItem(INVITE, invite); else sessionStorage.removeItem(INVITE) } catch { /* the link opens it again */ } }

/** Every account that comes in stops here, whatever the way, before the storage is asked anything. */
async function atTheDoor(id: string): Promise<void> {
  const who = `${far!.id}:${id}`, writing = typing()
  await begun
  if (store.over()) { void startAgain(); throw new NotYours() }
  if (await whose.lets(who)) { account = id; if (stranger) { stranger = null; keepInvite(null) } return }
  // what was of the other is on their storage: here it starts again, from the map of who comes in
  if (!await missing(null) && await clear(who)) throw new NotYours()
  stranger = { known: await whose.known() }
  store.connect(null); goAway()
  // the permission of who stays out does not stay on the device
  void Promise.resolve(far!.signOut?.()).catch((e) => console.error(e)).then(ready)
  showFar()
  const why = stranger.known ? words.notTheirs : words.notKnownWhose
  if (writing) cannot(why, true, words.profile, () => openSettings(settings)); else { hush(); openSettings(settings); $('leaving').scrollIntoView({ block: 'center' }) }
  throw new NotYours()
}

/** How long to ask before believing only what was known: one can always leave, also when the network does not answer. */
const LONG = 20_000
const inTime = <T>(p: Promise<T>): Promise<T> => Promise.race([p, new Promise<never>((_, no) => { setTimeout(() => no(new Error('')), LONG) })])
/**
 * What would be lost emptying this device now, in words. Empty when everything is over there. With `there`, the storage is asked;
 * without it, or when it does not answer, the notes say what had certainly arrived.
 */
async function missing(there: StorageProvider | null): Promise<string> {
  const name = settings.far()!.name, told = (e: unknown): string => (e instanceof Error ? e.message : '')
  const list = (why: readonly string[]): string => [words.lostIfOut, ...why.slice(0, 5), ...(why.length > 5 ? [words.andOthers(why.length - 5)] : [])].join('\n')
  putDown()
  const elsewhere = others ? await others.settle() : []
  if (!elsewhere) return words.otherTabBusy
  const going = [...leaving, ...elsewhere]
  if (going.length) return list(going.map(words.stillLeaving))
  const names = new Map(settings.spaces().map((s) => [s.id, s.name])), called = (id: string) => names.get(id) ?? words.unnamed
  const noted = async (e: unknown): Promise<ReadonlyMap<string, unknown>> => new Map((await store.unsent(await whose.where())).map((id) => [id, e]))
  const mine = there?.signedIn() && navigator.onLine ? await inTime(store.onlyHere()).catch(noted) : await noted(null)
  const seen = await inTime(watch.onlyHere()).catch((e: unknown): ReadonlyMap<string, unknown> => new Map([...store.ids()].filter((id) => watch.link(id)).map((id) => [id, e])))
  return mine.size || seen.size ? list([...[...mine].map(([id, e]) => words.onlyHereYet(called(id), name, told(e))), ...[...seen].map(([id, e]) => (e === null ? words.lastCopy(called(id)) : `${called(id)}: ${told(e)}`))]) : ''
}
/** Everything off this device, which from now on is of `label`; then the page is opened again. False, and nothing happens, when something has changed meanwhile. The storage loses nothing: nobody asks it to. */
async function clear(label: string, anyway = false): Promise<boolean> {
  const name = newId().slice(0, 8), was = (() => { try { return localStorage.getItem(DEVICE) } catch { return null } })()
  // not when another tab is doing the same: then the name is already the one it has given
  const stay = (): void => { try { if (was && localStorage.getItem(DEVICE) === name) localStorage.setItem(DEVICE, was) } catch { /* see below */ } store.reopen() }
  goAway(); store.close()
  // first the name of this device: from now on what the other tabs have in memory is of another one, and does not come back here
  try { localStorage.setItem(DEVICE, name) } catch { /* then nothing else was kept here either */ }
  try {
    if (!anyway && (leaving.size || (await store.unsent(await whose.where())).length)) { stay(); return false }
    await store.empty(half(label))
  } catch (e) { stay(); throw e }
  emptied = true
  wipe(label)
  // another tab may be holding what has to go, and waiting for the network: the next opening ends it
  await Promise.race([cleaned(label).catch((e) => console.error(e)), new Promise((ok) => { setTimeout(ok, 5_000) })])
  others?.left()
  location.replace(location.pathname)
  return true
}
/** The last part: also at the next opening, when the page was closed before. */
async function cleaned(label: string): Promise<void> {
  if (label === NOBODY) await far?.signOut?.().catch((e) => console.error(e))
  await near.label!.write(label, half(label))
}
/** Out of the account, and everything off this device. It comes back only when it has not done it, with what would be lost: `anyway` loses it. */
async function leave(anyway: boolean, invite = false): Promise<string> {
  try {
    const why = anyway ? '' : await missing(store.far)
    if (why) return why
    if (!invite) keepInvite(null)
    if (await clear(NOBODY, anyway)) return await new Promise<never>(() => {})
  } catch (e) { return e instanceof Error ? e.message : String(e) }
  return words.cannotCheck(settings.far()!.name)
}
async function stopPractice(): Promise<string> { goAway(); store.connect(null); showFar(); openSettings(settings); return '' }
$('cloud').onclick = connect
$('share').onclick = () => share(current())
/** A space of the map: what is inside follows it. */
const shareable = (s: Space): boolean => !!far?.sharing && !!s.parent && !s.parent.parent && !store.sealed(s.id) && !(demo && !store.far)
function share(s: Space): void {
  if (!far?.sharing) return
  if (!far.signedIn()) return void far.signIn().then(connected).then(() => say(words.connectedTapAgain), farFailed)
  if (inviting?.id === s.id) return closeInvite()
  closeMenu(); closeLook(); press(null); hush()
  inviting = { id: s.id, name: s.name || words.unnamed }
  $('inviteText').textContent = demo ? words.practiceOnly : words.inviteWhat(s.name || words.unnamed); $('inviteDrive').hidden = demo; $('inviteClose').hidden = !store.isOpen(s.id)
  $('invite').hidden = false; $('inviteEmail').focus()
}
let inviting: { readonly id: string; readonly name: string } | null = null
function closeInvite(): void { if (!inviting) return; inviting = null; $('inviteEmail').blur(); $<HTMLInputElement>('inviteEmail').value = ''; $('invite').hidden = true }
const sendLink = (name: string, link: string): void => {
  if (navigator.share && matchMedia('(pointer: coarse)').matches) navigator.share({ title: name, url: link }).catch(() => {})
  else navigator.clipboard.writeText(link).then(() => say(words.linkCopied), () => say(link, undefined, undefined, { stay: true }))
}
$('inviteLink').onclick = () => {
  const { id, name } = inviting!, b = $<HTMLButtonElement>('inviteLink')
  b.disabled = true
  far!.sharing!.open(id, name).then((link) => {
    store.setOpen(id, true); closeInvite()
    // after a long wait the browser may want a new tap before it copies
    navigator.clipboard.writeText(link).then(() => say(words.linkCopiedFor), () => say(words.linkReady, words.copyLink, () => sendLink(name, link), { stay: true }))
  }, (e: unknown) => { $('inviteText').textContent = e instanceof Error ? e.message : String(e) }).finally(() => { b.disabled = false })
}
$('inviteClose').onclick = () => {
  const { id } = inviting!, b = $<HTMLButtonElement>('inviteClose')
  b.disabled = true
  far!.sharing!.close(id).then(() => { store.setOpen(id, false); closeInvite(); say(words.linkClosedNow) }, (e: unknown) => { $('inviteText').textContent = e instanceof Error ? e.message : String(e) }).finally(() => { b.disabled = false })
}
// its page opens only straight from the tap
$('inviteDone').onclick = closeInvite
$('inviteDrive').onclick = () => {
  const { id, name } = inviting!
  closeInvite(); far!.sharing!.invite(id, name).then(({ link }) => say(words.shareFolder, words.copyLink, () => sendLink(name, link), { stay: true }), farFailed)
}
$('invite').onsubmit = (e) => {
  e.preventDefault()
  const to = inviting, email = $<HTMLInputElement>('inviteEmail').value.trim(), send = $<HTMLButtonElement>('inviteSend'), tell = (t: string) => { $('inviteText').textContent = t }
  if (!to || send.disabled) return
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return tell(words.addressWrong)
  send.disabled = true; send.textContent = words.inviteSending
  far!.sharing!.add(to.id, to.name, email, (link) => words.inviteMail(to.name, link)).then(({ link, mailed }) => {
    if (inviting === to) closeInvite()
    if (demo) say(words.practiceOnly)
    else if (mailed) say(words.invitedByMail(email), words.copyLink, () => sendLink(to.name, link))
    else say(words.invitedNoMail, words.copyLink, () => sendLink(to.name, link), { stay: true })
    void store.sync()
  }, (e: unknown) => { if (inviting === to) tell(e instanceof Error ? e.message : String(e)); else farFailed(e) }).finally(() => { send.disabled = false; send.textContent = words.inviteSend })
}
async function join(id: string): Promise<void> {
  // until now only looked at: from here on it is a space like the others, and it goes to the far storage too
  if (watch.link(id)) change(MAP, id, Watch.fields(null))
  await connected(); refresh(); keepInvite(null)
  const place = store.doc(MAP)?.objects[id]
  if (!place || place[DELETED]?.[0]) {
    store.trashed = new Set([...store.trashed].filter((k) => k !== id))
    const home = cam.home(root)
    change(MAP, id, { type: 'place', ...freeSpot(root, home.x, home.y, 150), [DELETED]: false })
    if (!store.has(id)) await store.sync()
  }
  refresh(); const s = findSpace(root, id); if (s) enter(s)
  if (asideOf === id) { asideOf = ''; say(words.keptMine) }
}
/** Of which space a copy has just been put aside, to be said on coming in. */
let asideOf = '', entering = false
/**
 * I come into somebody's space, and I already have one that says it is the same: from two accounts mixed on one device, or because I was in it before.
 * What only I have written goes in a space of mine, whole, and never into theirs without my knowing. If there is nothing like that, there is nothing to keep.
 */
async function coming(id: string, there: Doc, mine: boolean): Promise<void> {
  // mine as it is over there, and my map, which says what it is
  if (mine) { await (store.far === far ? store.sync() : connected()); if (!seen(MAP) || !store.has(id)) throw store.syncState.error ?? new Error(words.cannotOpenInvite) }
  await setAside(id, there)
}
async function setAside(id: string, there: Doc): Promise<void> {
  const own = store.sealed(id) ? undefined : await store.load(id)
  if (!own) return
  // from what is written, not from what is drawn: the space may have just come, and nobody has seen it yet. One that has been thrown away is not brought back
  const s = read(own, id), place = store.object(MAP, id), thrown = !!store.doc(MAP)?.objects[id]?.[DELETED]?.[0]
  if (s && !thrown && onlyIn(own, there)) {
    stale = true; refresh()
    const n = (k: string, or: number) => (typeof place?.[k] === 'number' ? place[k] : or), copy = await transplant(store, id, id, null, freeSpot(root, n('x', 0), n('y', 0), n('r', 150)), [], true)
    store.change(copy, copy, { name: words.myCopy(String(s['name'] || words.unnamed)) }); asideOf = id
    // not on the way in: then it is said there
    if (!entering) say(words.keptMine)
  }
  change(MAP, APART + id, { type: 'apart', at: store.clock.tick() })
  await store.save()
}
store.apart = setAside
/** Somebody sent the link of a space of theirs. It opens by itself: there is nothing to sign and nothing to choose. */
async function looked(link: string): Promise<void> {
  if (!far?.sharing) return cannot(words.cannotOpenInvite)
  const doc = await watch.first(link)
  if (!doc) return cannot(words.linkClosed, true)
  const { id } = doc, place = store.doc(MAP)?.objects[id], there = !!place && !place[DELETED]?.[0]
  // mine already, or one I was invited to: nothing to add
  if (!there || watch.link(id)) {
    store.trashed = new Set([...store.trashed].filter((k) => k !== id))
    refresh(); const home = cam.home(root)
    change(MAP, id, { type: 'place', ...(!there && freeSpot(root, home.x, home.y, 150)), ...Watch.fields(link), [DELETED]: false })
    await store.receive(doc)
  }
  stale = true; refresh(); const s = findSpace(root, id)
  if (s) { enter(s); say(watch.link(id) ? words.nowLooking : words.alreadyYours) }
}
/** `keep`: not for one that the storage has just given back, which is good only in this page. */
function invited(invite: string, keep = true): void {
  if (!far?.sharing) return cannot(words.cannotOpenInvite)
  ready(); say(words.invited, words.enter, () => comeIn(invite, keep), { stay: true })
}
const comeIn = (invite: string, keep = true): void => { if (keep) keepInvite(invite); entering = true; far!.sharing!.accept(invite).then((r) => join(r.id)).catch((e: Error & { final?: boolean }) => { if (e instanceof NotYours) return; keepInvite(null); if (e.final) { cannot(e.message, true); showFar() } else { farFailed(e); setTimeout(() => invited(invite, keep), 4000) } }).finally(() => { entering = false }) }
/** Invited, and with no link at hand. `find` first, with nothing before it: its window opens only straight from the tap. */
function findShared(): void {
  far!.sharing!.find!().then((invite) => { if (invite) { closeSettings(); hush(); comeIn(invite) } return !!invite }, (e) => { farFailed(e); return false })
    // who has signed in for this stays in, also without having chosen
    .then((coming) => { if (!coming && far!.signedIn() && !store.far?.signedIn()) void connected().catch(farFailed) })
}
$('findShared').onclick = findShared
/** How to begin, on a map with nothing on it. With a storage that was connected here it waits for the first round, as the button above: the spaces may be about to arrive. */
function offerGuide(): void { $('guideOpen').hidden = learning !== null || !firstRound && (() => { try { return !!localStorage.getItem(FAR) } catch { return false } })() }
/**
 * How it works, by doing: the app itself on a map to practise on, with one thing to do at a time (`ui/tutorial.ts`). It is a page of its own, as the example map is.
 * What was being written here is saved first; and who comes back finds the settings open, if that is where it was asked for.
 */
async function openGuide(): Promise<void> {
  closeMenu(); closeInvite(); press(null); hush(); putDown()
  await store.flush().catch(() => {})
  if (!$('settings').hidden) history.replaceState(null, '', '#settings')
  const asked = new URLSearchParams(location.search)
  asked.set('learn', '0'); asked.set('back', '')
  location.assign(`?${asked}`)
}
$('guideOpen').onclick = $('guideLink').onclick = () => void openGuide()
// who is practising is already there
$('guideLink').hidden = learning !== null
// back from there, to the settings one had open: at once when the page was kept as it was, otherwise now that it is loaded again
if (location.hash === '#settings') { history.replaceState(null, '', location.pathname + location.search); $('me').click() }
addEventListener('pageshow', (e) => { if (e.persisted && location.hash === '#settings') history.replaceState(null, '', location.pathname + location.search) })
/** As it is written now, or as it was the last time it was seen. */
const nameFor = (id: string): string | undefined => { const n = store.object(id, id)?.['name']; return typeof n === 'string' ? n : heads.get(id)?.name }
addEventListener('hashchange', offer); offer()
async function startFar(): Promise<void> {
  const hash = new URLSearchParams(location.hash.slice(1)), invite = hash.get('invite') ?? keptInvite(), link = hash.get('look')
  const known = ties(store, (id) => watch.link(id), nameFor)
  // who practises has no storage to connect, not even a pretend one
  if (demo && learning === null) { far = await storages.get('pretend'); far.ties?.use(known) }
  if (!demo && storages.has(using.far)) {
    far = await storages.get(using.far); far.ties?.use(known); far.door?.guard(atTheDoor); far.sharing?.coming?.(coming)
    // whoever was quicker, and has opened the profile already, finds it there too
    if (!$('settings').hidden) openSettings(settings)
    if (halfway !== null) await cleaned(halfway)
    const back = await far.finishRedirect?.().catch((e) => { if (!(e instanceof NotYours)) keepInvite(null); throw e })
    if (back) return 'id' in back ? join(back.id) : invited(back.invite, back.invite === invite)
    // the sign-in of a little while ago may still be good: then there is nothing to ask
    if (remembered()) { if (far.signedIn()) void connected().catch(farFailed); else if (far.resume) void comeBack(); else ready() }
    showFar()
  }
  if (link) { history.replaceState(null, '', location.pathname + location.search); await looked(link) }
  void watch.follow()
  if (invite) { history.replaceState(null, '', location.pathname + location.search); invited(invite) }
}
/** Only to see whether it is time: how often to really ask is for each storage to say. */
const TICK = 5_000
setInterval(() => { if (!document.hidden) void store.pulse($('settings').hidden ? (here && pathOf(here)[0]?.id) ?? MAP : null) }, TICK)
const POLL = 15_000
setInterval(() => { if (!document.hidden) void watch.follow((here && pathOf(here)[0]?.id) ?? MAP) }, POLL)
setInterval(() => { if (!document.hidden) { void comeBack(); if (store.far) { showFar(); tellSync() } } }, POLL)
function tellSync(): void {
  const open = !$('settings').hidden
  if (open) showSync(settings)
  if (!store.syncState.busy) { void showAbout(settings); if (open) void showSizes(settings) }
}
store.typing = () => writing !== null
store.onSync = () => { seeAsked(); showFar(); tellSync() }
store.onWrote = (id, object, fields) => { if (company?.id === id) company.passing?.wrote(object, fields) }
store.onSent = (id) => { if (company?.id === id) company.room?.news() }
for (const kind of ['online', 'offline']) addEventListener(kind, () => { tellSync(); if (navigator.onLine) void store.sync() })

/* ---------- who else is here, while we are in the same space ---------- */

/** The shared space I am in, seen from the map: what is inside belongs to the same people. */
interface Company { readonly id: string; readonly me: string; leave(): void; /** Where our hands are, if there is a server for them. */ room: Room | null; asked: boolean; /** What we do, told to each other at once. */ passing?: Passing }
let company: Company | null = null
function goAway(): void { company?.passing?.stop(); company?.leave(); company?.room?.leave(); company = null; showCompany([]); guests.clear() }
/** Who has written their name in a space and is not yet among its people has just come in: the storage is asked once who is there, without waiting for the round of everything. */
const newcomers = new Set<string>()
let greeted = ''
function greet(id: string, people: readonly { readonly id: string }[]): void {
  const now = `${id} ${store.rev(id)}`
  if (now === greeted || demo || !firstRound || !store.far?.signedIn()) return
  greeted = now
  const fresh = Object.keys(store.doc(id)?.objects ?? {}).filter((k) => k.startsWith('person_') && !newcomers.has(`${id} ${k}`) && k !== `person_${account}` && !people.some((p) => k === `person_${p.id}`))
  for (const k of fresh) newcomers.add(`${id} ${k}`)
  if (fresh.length) void store.sync()
}
/** Called in every frame: it does something only when I come in or go out. */
function meet(): void {
  const s = here && pathOf(here)[0], people = s ? store.people(s.id) : [], me = people.find((p) => p.me), id = s?.ready && me && people.length > 1 && !document.hidden ? s.id : null
  if (s?.ready) greet(s.id, people)
  if (id === (company?.id ?? null)) return reach()
  goAway()
  if (!id || !me || !(demo || store.far?.signedIn())) return
  const board = demo ? { read: async () => ({}), write: async () => {} } : store.far?.board?.(id)
  if (!board) return
  const c: Company = (company = { id, me: me.id, leave() {}, room: null, asked: false })
  live(demo ? people.find((p) => !p.me)!.id : undefined).then((l) => {
    if (company === c) c.leave = l.join({ board, me: me.id, onPeople(ids) { if (company === c) showCompany(ids) } })
  }).catch(() => { /* an extra: without it everything else works */ })
  reach()
}
/** The others' hands, where our server can carry them. With several panes there are none, as there is no name of who is here: nothing is sent, and nobody is asked. */
function reach(): void {
  const c = company, far = store.far
  if (!c) return
  if (many) { if (c.asked) { c.passing?.stop(); c.room?.leave(); c.room = null; c.asked = false; guests.clear() } return }
  if (c.asked || !hands || !far?.pass) return
  c.asked = true
  Promise.all([hands(), import('./core/passing.ts')]).then(([h, { passing }]) => {
    if (company !== c || !c.asked || c.room) return
    const p = c.passing = passing({ store, space: c.id, me: c.me, say: (sealed) => c.room?.change(sealed) })
    c.room = h.join({ pass: () => far.pass!(c.id), me: c.me, onHand(x) { if (company === c) guests.put(x) }, onGone: guests.drop, onNews() { if (company === c) void store.heard(c.id) }, onChange(sealed, person) { if (company === c) void p.came(sealed, person) },
      onListeners(some, changes) {
        if (!(some ? company === c : store.together === c.id)) return
        store.together = some ? c.id : null
        if (!some || !changes) p.stop()
        // first what is there: the key may have been made by somebody else a moment ago
        if (some) void store.meanwhile(c.id).then(() => { if (changes && company === c && store.together === c.id) p.start() })
      } })
  }).catch(() => { /* an extra too */ })
}
/** A hand is told against the innermost space it is in, where its things lie: each screen may have it elsewhere. Only what is in the shared space counts, whatever the others say. */
const guests = handsOver(canvas, (h) => {
  const top = company && findSpace(root, company.id), who = top?.who.get(h.person), s = h.place ? findSpace(root, h.place) : top
  if (!top || !who || !s || !pathOf(s).includes(top)) return null
  const { X, Y, R } = s.table
  return { x: cam.sx(X + h.x * R), y: cam.sy(Y + h.y * R), name: who.name, color: who.color }
})
for (const kind of ['pointermove', 'pointerdown'] as const) canvas.addEventListener(kind, (e) => {
  const top = e.isPrimary && company?.room && findSpace(root, company.id) // with two fingers it would jump from one to the other
  if (!top) return
  const x = cam.wx(e.clientX), y = cam.wy(e.clientY), k = painter.hit(view.base, x, y)?.s ?? painter.spaceAt(view.base, x, y), s = pathOf(k).includes(top) ? k : top, { X, Y, R } = s.table
  company!.room!.move((x - X) / R, (y - Y) / R, s === top ? undefined : s.id)
})
function showCompany(ids: readonly string[]): void {
  const known = company && findSpace(root, company.id)?.who, l = ids.flatMap((id) => known?.get(id) ?? []), box = $('here') // only the people of this space
  box.hidden = !l.length
  box.replaceChildren(...l.map((p) => { const dot = document.createElement('i'); dot.style.background = p.color; return dot }), l.length ? words.areHere(new Intl.ListFormat(language.id).format(l.map((p) => p.name)), l.length > 1) : '')
}

/* ---------- keyboard ---------- */

addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (agenda.open) return agenda.close(true)
    if (inviting) return closeInvite()
    if (writing) return inline.blur()
    if (!$('settings').hidden) return closeSettings()
    if (lines.on) return lines.escape()
    if (!$('look').hidden && !strokes) return finishLook()
    if (pressed) return press(null)
    if (dumpOpen) return closeDump()
    if (held) return letGo()
    if (picked) return stopPicking()
    if (playing) return play(null)
    if (strokes) return endDrawing()
    if (shaping) return leaveShaping()
    if (!$('menu').hidden) return closeMenu()
    if (many) return alone()
    return $('exit').click()
  }
  if (!$('settings').hidden || typing()) return
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); return undoLast() }
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'a' && !dumpOpen && !held && !strokes) { e.preventDefault(); const s = current(); return startPicking(...s.things.map((t) => t.o.id), ...s.spaces.map((k) => k.id)) }
  if (e.key === 'Delete' || e.key === 'Backspace') { if (picked) deleteMany([...picked]); else if (pressed) $('around').querySelector<HTMLElement>('[data-by-key]')?.click(); return }
  if (startsWriting(e) && lines.on) return lines.write()
  if (startsWriting(e) && !held && !strokes && !shaping) { if (dumpOpen) return dumpText.focus(); closeMenu(); closeLook(); return write(underMouse()) }
  if (dumpOpen) return
  const m = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, [number, number]>)[e.key]
  if (m) arrive()
  if (m) cam.go(cam.held({ x: cam.x + (m[0] * cam.W * 0.3) / cam.k, y: cam.y + (m[1] * cam.H * 0.3) / cam.k, k: cam.k }))
  if (e.key === '+' || e.key === '=') cam.zoom(1.3, cam.sx(cam.x), cam.sy(cam.y))
  if (e.key === '-') { cam.zoom(1 / 1.3, cam.sx(cam.x), cam.sy(cam.y)) }
  redraw()
})

/* ---------- start ---------- */

let lastError = ''
store.onError = (e) => { if (e instanceof NotYours) return; const m = e instanceof Error ? e.message : String(e); if (m !== lastError) { lastError = m; failed(m) } }
if (!demo) store.notes = (() => { try { return localStorage } catch { return null } })()
// only the map: what is inside the spaces can wait, and must not be able to stop it
await store.open(MAP).catch(store.onError)
if (unsaved) failed(words.cannotSave, true)
// what was drawn here is of what was here
if (!demo && !store.ids().size) try { for (const k of [HEADS, TILES, POSES, OUTSIDE]) localStorage.removeItem(k) } catch { /* there was nothing */ } finally { kept.only(new Set()) }
// not waited for here: the map would be drawn before it is ready. Whoever comes in waits for it, at the door
if (!demo) begun = whose.start((() => { try { return Object.keys(localStorage).some((k) => k === FAR || k.startsWith(`spaces.${using.far}.`)) } catch { return false } })()).then(async () => { account = await whose.account() }).catch(store.onError).finally(() => { sure = true })
// spaces deleted last time: the moment for undoing is over
{ const m = store.doc(MAP), gone = m ? Object.keys(m.objects).filter((id) => m.objects[id]!['type']?.[0] === 'place' && m.objects[id]![DELETED]?.[0]) : []; store.trashed = new Set(gone); for (const id of gone) if (store.has(id)) store.forget(id).catch(store.onError) }
/** Somebody has signed out in another tab, or has emptied this device. Read from the device: a tab that was asleep may have missed the word. */
const outdated = (): boolean => { try { const now = localStorage.getItem(DEVICE); return !demo && ((!!now && now !== device) || (noted && !remembered())) } catch { return false } }
/** Opened again, it knows only what is true now. What was being written stays, unless there is nothing left here to stay with. */
async function startAgain(): Promise<void> {
  if (emptied) return
  if (store.over()) try { for (const k of Object.keys(sessionStorage)) if (k.startsWith('spaces.')) sessionStorage.removeItem(k) } catch { /* nothing was kept */ }
  store.connect(null); putDown(); await store.save().catch(() => {}); location.reload()
}
const putDown = (): void => { if (typing()) (document.activeElement as HTMLElement).blur() }
if (!demo) store.over = () => { try { const now = localStorage.getItem(DEVICE); return !!now && now !== device } catch { return false } }
if (!demo && 'BroadcastChannel' in globalThis) {
  others = tabs({
    onSaved: (id) => { store.reload(id).catch(store.onError) }, onLeft: () => void startAgain(),
    settle: async () => { putDown(); await store.save(); if (store.unsaved) throw new Error('not saved'); return [...leaving] },
  })
  store.onSaved = others.saved
}
document.addEventListener('visibilitychange', () => { if (outdated()) return void startAgain(); meet(); void (document.hidden ? store.flush() : store.sync()); if (!document.hidden) { void watch.follow(); void comeBack(); /* it may be another day */ gatherSoon() } })
addEventListener('pagehide', () => { if (emptied) return; savePoses(); goAway(); void store.flush() })
addEventListener('resize', resize)
resize()
// what is known from the last time is there with the first frame
agenda.paint()
// the last one is for the pages of words: arriving when they open, it would move every line
document.fonts.load('600 20px "Playpen Sans"').then(() => Promise.all(['600 20px Figtree', '400 20px Figtree'].map((f) => document.fonts.load(f)))).then(() => { forgetWraps(); painter.forget(); redraw() }, () => {})
if (import.meta.env.PROD && 'serviceWorker' in navigator && !demo) {
  void navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready).then((r) => r.active?.postMessage('fill'))
}

offerGuide()
startFar().catch(farFailed)
void showAbout(settings)

/** Read only: what a test, or a curious person in the console, can know about the map. It is still moving as long as buttons and menus have not caught up with it, which they do at the next frame. */
const state = () => {
  refresh()
  const spaces = [], items = []
  for (const s of all(root)) {
    const path = pathOf(s).map((k) => k.name || words.unnamed).join(' / ')
    if (s.parent) spaces.push({ path, name: s.name || words.unnamed, look: s.wear.id, x: cam.sx(s.X), y: cam.sy(s.Y), r: s.R * cam.k, ...(s.tile && { w: 2 * s.tile.hw * cam.k, h: 2 * s.tile.hh * cam.k, size: s.size }), open: painter.openness(s), shows: painter.seen.get(s.id) ?? [], shut: s.shut, shared: s.people > 1, colAll: s.color, colMine: s.mine, seen: colorOf(s), seed: s.seed })
    for (const t of s.things) if (!inHand(t.o.id)) { const { X, Y, R } = s.table, w = t.w * R * cam.k; const p = painter.contentOf(t.o).picture?.(t.o); items.push({ id: t.o.id, in: path, type: t.o.type, ...(p && images.missing(t.doc, p.ref) && { lacks: asks(t.doc) ? 'asks' : 'lost' }), look: t.wear.id, text: painter.contentOf(t.o).describe(t.o), x: cam.sx(X + t.x * R), y: cam.sy(Y + t.y * R), w, h: painter.ratio(t.o) * w, o: t.o }) }
  }
  return { look: theme.id, here: pathOf(current()).map((k) => k.name || words.unnamed).join(' / '), zoom: cam.k, moving: !caughtUp || here !== current() || views.some((v) => !v.cam.still) || painter.moving || goingOn() || performance.now() < still || row.moving || (many && grown !== view && !engaged()), held: held ? held.many ? String(held.many.length) : contentOf(held.o).describe(held.o) : null, picked: [...picked ?? []], opening: opening.on, pins: pinned.map((p) => { const c = row.circle(p.id); return { id: p.id, name: nameOf(p), x: c?.x ?? 0, y: c?.y ?? 0, r: c?.r ?? 0 } }), said: row.names, border: carrying ? borderOf(cam.wx(pointer.x), cam.wy(pointer.y))?.p.name ?? null : null, dump: dumped().length, spaces, items, read: [...store.ids()].filter((id) => store.loaded(id)), pictures: images.size }
}
declare global { interface Window { spaces: { state: typeof state; at: typeof at; panes: () => object[]; many: () => object; flush: () => Promise<void>; /** Only with `?speed`. */ times: () => object } } }
/** Which space is touched there. */
const at = (x: number, y: number): string => { const X = cam.wx(x), Y = cam.wy(y), h = painter.hit(view.base, X, Y); return pathOf(h ? h.s : painter.spaceAt(view.base, X, Y)).map((s) => s.name || words.unnamed).join(' / ') }
/** The same, for each of the panes. */
const panes = () => { const used = view; return views.map((v) => within(v, () => ({ ...state(), place: v.place && (findSpace(v.root, v.place)?.name ?? ''), on: v === used, box: v.box, end: v.end, whole: cam.whole && { ...cam.whole } }))) }
window.spaces = { state, at, panes, many: () => ({ many, all: row.all, titles: views.map((v) => { const b = titles.box(v); return b && { x: b.x, y: b.y, w: b.width, h: b.height } }), place: where0 }), flush: () => store.flush(), times: () => times() }

// the things to do come over the map, and only look at it
if (learning !== null) void import('./ui/tutorial.ts').then(({ tutorial }) => tutorial({ state, enter() { refresh(); const s = root.spaces[0]; if (s) enter(s) }, crayons: () => P.crayons.map((c) => theme.tint(c)), storage: storages.has(using.far) ? storages.list().find((s) => s.id === using.far)?.name?.() ?? using.far : null }, learning))

// several copies can be open at once: while developing, each says which one it is
if (import.meta.env.DEV) { const v = document.createElement('div'); v.id = 'copy'; v.textContent = `${__VERSION__} dev`; document.body.append(v) }
