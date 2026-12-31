import { language, words } from '../core/words.ts'
import type { Release } from '../releases.ts'
import { $, button, crayonButton } from './dom.ts'

export type Gesture = 'twice' | 'longPress'
export type Sync = { readonly state: 'busy' | 'offline' | 'stopped' } | { readonly state: 'done'; readonly at: number } | { readonly state: 'failed'; readonly why: string }
export interface About { readonly here?: number; readonly far?: number; readonly email?: string }
/** One line of the list. What is not known is not said. */
export interface Mine { readonly id: string; readonly name: string; readonly color: string; readonly others?: readonly string[]; readonly state?: 'done' | 'waiting' | 'here'; /** Whoever has the link can look. */ readonly open?: boolean; /** Said instead of everything else. */ readonly about?: string; /** The personal map: always the first line, and not one of the spaces. */ readonly map?: boolean; /** Seen through a link that shows nothing any more. */ readonly closed?: boolean }
export interface SettingsHost {
  profile(): { name: string; color: string }
  setProfile(p: { name?: string; color?: string }): void
  readonly crayons: readonly string[]
  readonly demo: boolean
  /** Null when no far storage is configured. */
  far(): {
    name: string; connected: boolean; connect(): void
    /**
     * Only when it is connected, or was until its permission ended. Everything goes off this device too. It comes back only when it has not done it, with what would be lost;
     * `anyway` loses it.
     */
    signOut?(anyway: boolean): Promise<string>
    /** Another account wanted to come in, and here there is something not of theirs that is nowhere else. `back` lets in the one of before, when it is known that there is one. */
    readonly stranger?: { back?(): void; drop(): Promise<string> }
  } | null
  /** How it is going with the far storage. Null when none has ever been connected. */
  sync(): Sync | null
  /** Bytes used here and there, and the account that is connected, where they are known. */
  about(): Promise<About>
  /** Into a space of somebody else, without its link. Only where it can be done. */
  readonly find?: (() => void) | undefined
  /** My map and every space on it. */
  spaces(): readonly Mine[]
  /** Bytes of each one, over there when connected, otherwise here. */
  sizes(): Promise<ReadonlyMap<string, number>>
  readonly languages: readonly { readonly id: string; readonly name: string }[]
  setLanguage(id: string): void
  /** What a gesture on an empty spot can do, and which one it does. */
  gesture(g: Gesture): { readonly id: string; readonly name: string; readonly on: boolean }[]
  setGesture(g: Gesture, id: string): void
  /** Copies the address with which an agent comes in. Only when there is one, and there is something over there for it to see. */
  readonly agents?: (() => void) | undefined
  exportAll(): void
  importAll(f: File): void
}

interface InstallPrompt extends Event { prompt(): Promise<void> }
let install: InstallPrompt | null = null
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); install = e as InstallPrompt })
const installed = (): boolean => matchMedia('(display-mode: standalone)').matches
const iPhone = (): boolean => /iPhone|iPad/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)

const newsIn = (r: Release, id: string): readonly string[] => (id in r.notes ? r.notes[id as keyof Release['notes']] : r.notes.en)

/** Who I am and where my things are. One page, no sub-pages: everything is one tap away. */
export function openSettings(host: SettingsHost): void {
  const page = $('settings'), name = $<HTMLInputElement>('profileName'), me = host.profile()
  name.value = me.name
  name.oninput = () => { host.setProfile({ name: name.value.trim() }); avatar(host) }
  name.onkeydown = (e) => { if (e.key === 'Enter') name.blur() }
  const colors = () => $('profileColors').replaceChildren(...host.crayons.map((c, i) => crayonButton(words.myColor(i + 1), c, host.profile().color === c, () => { host.setProfile({ color: c }); colors(); avatar(host) })))
  colors()

  const far = host.far()
  $('dataText').textContent = host.demo ? words.exampleOnly : far?.connected ? words.savedAlsoOn(far.name) : words.savedHere
  showLeaving(host)
  startSpaces(host, !!page.hidden); showSync(host); void showAbout(host); void showSizes(host)
  const hint = $('connectHint'), missing = far && !far.connected && !far.stranger && !host.demo && !host.sync()
  hint.hidden = !missing; hint.textContent = missing ? words.connectHint(far.name) : ''
  const pick = document.createElement('input')
  pick.type = 'file'; pick.accept = 'application/json,.json'
  pick.onchange = () => { const f = pick.files?.[0]; if (f) host.importAll(f) }
  $('dataButtons').replaceChildren(
    ...(far && !far.connected && !far.stranger?.back ? [button(words.connectTo(far.name), () => far.connect(), 'hot')] : []),
    button(words.downloadCopy, () => host.exportAll()), button(words.restoreCopy, () => pick.click()),
    ...(host.agents ? [button(words.agentAddress, host.agents)] : []),
  )

  $('spacesButtons').replaceChildren(...(host.find ? [button(words.findShared, host.find)] : []))

  // each in its own language, always in sight: who needs it may not read the one in use
  $('languages').replaceChildren(...host.languages.map((l) => { const b = button(l.name, () => host.setLanguage(l.id), '', l.id === language.id); b.lang = l.id; return b }))
  // both at once: choosing for one may change the other
  const gestures = () => { for (const g of ['twice', 'longPress'] as const) $(g).replaceChildren(...host.gesture(g).map((c) => button(c.name, () => { host.setGesture(g, c.id); gestures() }, '', c.on))) }
  gestures()
  $('appText').textContent = installed() ? '' : iPhone() ? words.installOnPhone : ''
  $('appButtons').replaceChildren(...(install ? [button(words.install, () => { void install?.prompt(); install = null; openSettings(host) })] : []))
  const link = $<HTMLAnchorElement>('demoLink')
  link.href = host.demo ? './' : '?demo'; link.textContent = host.demo ? words.backToMyMap : words.exampleMap
  $('version').textContent = words.newIn(__VERSION__)
  // each page has both languages in it
  for (const id of ['privacy', 'terms']) $<HTMLAnchorElement>(id).href = `${id}.html#${language.id}`
  // read only by who opens this page, so the list of versions can grow without weighing on the map
  void import('../releases.ts').then(({ releases }) => $('news').replaceChildren(...newsIn(releases[0]!, language.id).map((n) => { const li = document.createElement('li'); li.textContent = n; return li })), () => {})
  page.hidden = false
}

/** Two taps by mistake, one right after the other, are one. */
const ON_PURPOSE = 600
let taking = false
/** The way out, next to whose account it is. One tap for what comes back, two for what does not. */
function showLeaving(host: SettingsHost): void {
  if (taking) return
  const far = host.far(), said = $('leavingText'), { stranger, signOut } = far ?? {}
  said.textContent = stranger ? (stranger.back ? words.notTheirs : words.notKnownWhose) : ''
  // what is wrong comes before what one can do about it; what stopped one from leaving, after the button one has tapped
  if (stranger) $('leaving').before(said); else $('leaving').after(said)
  if (stranger) {
    const drop = button(words.dropThem, () => { drop.textContent = words.dropThemAgain; onPurpose(drop, () => take(drop, () => stranger.drop())) }, 'danger')
    return $('leaving').replaceChildren(...(stranger.back ? [button(words.goBackIn, () => stranger.back!(), 'hot')] : []), drop)
  }
  /** Taps do nothing for a moment: the button has just changed under the finger. */
  function onPurpose(b: HTMLButtonElement, f: () => void): void { const since = performance.now(); b.classList.add('danger'); b.onclick = () => { if (performance.now() - since >= ON_PURPOSE) f() } }
  function take(b: HTMLButtonElement, f: () => Promise<string>): void {
    if (taking) return
    taking = true; b.setAttribute('aria-busy', 'true')
    void f().then((why) => {
      taking = false; b.removeAttribute('aria-busy')
      if (!why) return showLeaving(host)
      said.textContent = why
      if (b === out) { out.textContent = words.signOutAnyway; onPurpose(out, () => take(out, () => signOut!(true))) }
    })
  }
  const out = button(words.signOut, () => { out.textContent = words.takingAway(far!.name); take(out, () => signOut!(false)) })
  out.setAttribute('aria-describedby', 'account')
  $('leaving').replaceChildren(...(signOut ? [out] : []))
}

const inWords = (bytes: number): string => {
  const [n, unit] = bytes < 1e6 ? [Math.max(1, bytes / 1e3), 'kilobyte'] : bytes < 1e9 ? [bytes / 1e6, 'megabyte'] : [bytes / 1e9, 'gigabyte']
  return new Intl.NumberFormat(language.id, { style: 'unit', unit, maximumFractionDigits: n < 10 && unit !== 'kilobyte' ? 1 : 0 }).format(n)
}
/** The last known, so the page opens already whole: a line that arrives later would move the buttons from under the finger. */
let known: About = {}
function writeAbout(host: SettingsHost): void {
  const p = $('used'), a = $('account'), { here, far, email } = known, there = host.far()
  a.hidden = !there?.connected; a.textContent = email ? words.connectedAs(email) : '\u00a0'
  p.hidden = host.demo && !there?.connected
  // short lines, one for each place, so they never wrap; what cannot be known is not said, but keeps its place
  p.style.visibility = here === undefined ? 'hidden' : ''
  p.textContent = (here === undefined ? '\u00a0' : words.usedHere(inWords(here))) + (there?.connected ? `\n${far === undefined ? '\u00a0' : words.usedAlsoOn(inWords(far), there.name)}` : '')
}
/** Called also while the page is closed, whenever the number may have changed. */
export async function showAbout(host: SettingsHost): Promise<void> {
  writeAbout(host)
  known = await host.about().catch(() => ({}))
  writeAbout(host)
}

let sizes: ReadonlyMap<string, number> = new Map()
/** Already over there when the sizes were asked: only for these a missing size means something. */
let asked: ReadonlySet<string> = new Set()
/** Only while the page is open: here it means looking at every file. */
export async function showSizes(host: SettingsHost): Promise<void> {
  const there = new Set(host.spaces().filter((s) => s.state === 'done').map((s) => s.id))
  try { sizes = await host.sizes(); asked = there } catch { /* the last known stay */ }
  measured = true
  showSpaces(host)
}
const put = (e: Element, text: string): void => { if (e.textContent !== text) e.textContent = text }

/** More than this and they are folded, but for the first ones. One more than those: the line that opens them takes the room of a space. */
const MANY = 6, FIRST = 5
/** The order they are in, decided when the page opens; `measured` when their sizes were known by then. */
let order: readonly string[] = [], measured = false, ordered = false, unfolded = false
function startSpaces(host: SettingsHost, fresh: boolean): void {
  if (fresh) unfolded = false
  // called also while it is open, for example when a storage is connected: who has opened them all is reading
  if (!unfolded) { order = []; ordered = false }
  for (const l of $('yourSpaces').querySelectorAll('ul')) l.replaceChildren()
  $('allSpaces').onclick = () => { unfolded = !unfolded; showSpaces(host) }
}
/** What wants to be looked at comes first: not over there yet, then the last copy of somebody else's, then who takes the most room. */
const rank = (s: Mine): number => (s.state === 'waiting' ? 0 : s.closed ? 1 : 2)
function inOrder(all: readonly Mine[]): readonly Mine[] {
  const by = new Map(all.map((s) => [s.id, s])), news = all.some((s) => !order.includes(s.id))
  // it stays as it was when the page opened, or a line would go away while one reads it. Only the sizes, which come a moment later, and other spaces may change it, until it is opened
  if (!unfolded && (news || (measured && !ordered))) { order = [...all].sort((a, b) => rank(a) - rank(b) || (sizes.get(b.id) ?? 0) - (sizes.get(a.id) ?? 0)).map((s) => s.id); ordered = measured }
  return [...order.flatMap((id) => by.get(id) ?? []), ...all.filter((s) => !order.includes(s.id))]
}
/** Lines stay where they are and only their words change, so nothing moves while one reads. */
function showSpaces(host: SettingsHost): void {
  const all = host.spaces(), map = all.filter((s) => s.map), spaces = all.filter((s) => !s.map), many = spaces.length > MANY
  const [first, others] = $('yourSpaces').querySelectorAll('ul') as unknown as [HTMLElement, HTMLElement], lines = new Map(([...$('yourSpaces').querySelectorAll('li')]).map((l) => [l.dataset['id'], l]))
  const l = many ? inOrder(spaces) : spaces, top = [...map, ...(many ? l.slice(0, FIRST) : l)], rest = many ? l.slice(FIRST) : []
  for (const [list, these] of [[first, top], [others, rest]] as const) these.forEach((s, i) => {
    const line = lines.get(s.id) ?? newLine(s.id)
    lines.delete(s.id); fill(line, s)
    if (list.children[i] !== line) list.insertBefore(line, list.children[i] ?? null)
  })
  for (const line of lines.values()) line.remove()

  const room = all.reduce((sum, s) => sum + (sizes.get(s.id) ?? 0), 0), b = $('allSpaces'), [label, about] = b.children as unknown as [HTMLElement, HTMLElement]
  put($('spacesRoom'), room ? inWords(room) : '')
  b.hidden = !many; others.hidden = !many || !unfolded; b.setAttribute('aria-expanded', String(unfolded))
  put(label, unfolded ? words.showFewer : words.showAll(spaces.length))
  const waiting = rest.filter((s) => rank(s) === 0).length, closed = rest.filter((s) => rank(s) === 1).length
  put(about, unfolded ? '' : [waiting && words.someWaiting(waiting), closed && words.someClosed(closed)].filter(Boolean).join(' · '))
  if (about.textContent) about.dataset['state'] = 'waiting'; else delete about.dataset['state']
}
function newLine(id: string): HTMLLIElement {
  const l = document.createElement('li'); l.dataset['id'] = id
  l.append(...['i', 'b', 'span', 'small'].map((t) => document.createElement(t)))
  return l
}
function fill(l: HTMLElement, s: Mine): void {
  const [dot, name, size, about] = l.children as unknown as [HTMLElement, HTMLElement, HTMLElement, HTMLElement], n = sizes.get(s.id)
  dot.style.background = s.color; put(name, s.name); put(size, n === undefined ? '' : inWords(n))
  if (s.state) about.dataset['state'] = s.state; else delete about.dataset['state']
  put(about, s.about ?? [
    s.state && { done: words.spaceSynced, waiting: words.spaceWaiting, here: words.spaceOnlyHere }[s.state],
    s.others && (s.others.length ? words.sharedWith(new Intl.ListFormat(language.id).format(s.others)) : words.onlyYours),
    s.open && words.openToAll,
    n === undefined && asked.has(s.id) && s.state === 'done' && s.others?.length && words.takesNoRoom,
  ].filter(Boolean).join(' · '))
}

/** "now", "2 minutes ago", in the language in use. */
function ago(at: number): string {
  const m = Math.floor((Date.now() - at) / 60_000), say = new Intl.RelativeTimeFormat(language.id, { numeric: 'auto' })
  return m < 1 ? say.format(0, 'second') : m < 60 ? say.format(-m, 'minute') : say.format(-Math.floor(m / 60), 'hour')
}
/** Called again whenever something changes, and now and then because time passes. */
export function showSync(host: SettingsHost): void {
  showSpaces(host)
  const s = host.sync(), p = $('sync')
  p.hidden = !s
  if (!s) return
  p.dataset['state'] = s.state
  const text = s.state === 'done' ? words.synced(ago(s.at)) : s.state === 'failed' ? words.syncFailed(s.why) : s.state === 'offline' ? words.syncOffline : s.state === 'stopped' ? words.syncStopped(host.far()?.name ?? '') : words.syncing
  if (p.textContent !== text) p.textContent = text
}

export function avatar(host: SettingsHost): void {
  const b = $('me'), { name, color } = host.profile()
  b.style.background = color
  b.querySelector('span')!.textContent = [...name][0]?.toUpperCase() ?? ''
  b.querySelector('svg')!.toggleAttribute('hidden', !!name)
}
