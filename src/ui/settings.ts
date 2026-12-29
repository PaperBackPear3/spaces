import { language, words } from '../core/words.ts'
import type { Release } from '../releases.ts'
import { $, button, crayonButton } from './dom.ts'

export type Gesture = 'twice' | 'longPress'
export type Sync = { readonly state: 'busy' | 'offline' | 'stopped' } | { readonly state: 'done'; readonly at: number } | { readonly state: 'failed'; readonly why: string }
export interface About { readonly here?: number; readonly far?: number; readonly email?: string }
export interface SettingsHost {
  profile(): { name: string; color: string }
  setProfile(p: { name?: string; color?: string }): void
  readonly crayons: readonly string[]
  readonly demo: boolean
  /** Null when no far storage is configured. */
  far(): { name: string; connected: boolean; connect(): void } | null
  /** How it is going with the far storage. Null when none has ever been connected. */
  sync(): Sync | null
  /** Bytes used here and there, and the account that is connected, where they are known. */
  about(): Promise<About>
  readonly languages: readonly { readonly id: string; readonly name: string }[]
  setLanguage(id: string): void
  /** What a gesture on an empty spot can do, and which one it does. */
  gesture(g: Gesture): { readonly id: string; readonly name: string; readonly on: boolean }[]
  setGesture(g: Gesture, id: string): void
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
  showSync(host); void showAbout(host)
  const hint = $('connectHint'), missing = far && !far.connected && !host.sync()
  hint.hidden = !missing; hint.textContent = missing ? words.connectHint(far.name) : ''
  const pick = document.createElement('input')
  pick.type = 'file'; pick.accept = 'application/json,.json'
  pick.onchange = () => { const f = pick.files?.[0]; if (f) host.importAll(f) }
  $('dataButtons').replaceChildren(
    ...(far && !far.connected ? [button(words.connectTo(far.name), () => far.connect(), 'hot')] : []),
    button(words.downloadCopy, () => host.exportAll()), button(words.restoreCopy, () => pick.click()),
  )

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
  // read only by who opens this page, so the list of versions can grow without weighing on the map
  void import('../releases.ts').then(({ releases }) => $('news').replaceChildren(...newsIn(releases[0]!, language.id).map((n) => { const li = document.createElement('li'); li.textContent = n; return li })), () => {})
  page.hidden = false
}

const inWords = (bytes: number): string => {
  const [n, unit] = bytes < 1e6 ? [bytes / 1e3, 'kilobyte'] : bytes < 1e9 ? [bytes / 1e6, 'megabyte'] : [bytes / 1e9, 'gigabyte']
  return new Intl.NumberFormat(language.id, { style: 'unit', unit, maximumFractionDigits: n < 10 && unit !== 'kilobyte' ? 1 : 0 }).format(n)
}
/** The last known, so the page opens already whole: a line that arrives later would move the buttons from under the finger. */
let known: About = {}
function writeAbout(host: SettingsHost): void {
  const p = $('used'), a = $('account'), { here, far, email } = known, there = host.far()
  a.hidden = !there?.connected; a.textContent = email ? words.connectedAs(email) : '\u00a0'
  p.hidden = host.demo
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

/** "now", "2 minutes ago", in the language in use. */
function ago(at: number): string {
  const m = Math.floor((Date.now() - at) / 60_000), say = new Intl.RelativeTimeFormat(language.id, { numeric: 'auto' })
  return m < 1 ? say.format(0, 'second') : m < 60 ? say.format(-m, 'minute') : say.format(-Math.floor(m / 60), 'hour')
}
/** Called again whenever something changes, and now and then because time passes. */
export function showSync(host: SettingsHost): void {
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
