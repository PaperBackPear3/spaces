import { language, words } from '../../core/words.ts'
import { DriveError, offline } from './errors.ts'

export interface Token { readonly value: string; readonly seconds: number }
export interface Tab { go(url: string): void; close(): void }
export interface PickOptions { readonly ids: readonly string[]; readonly token: string; readonly apiKey: string; readonly appId: string }

/** Everything that is not Drive's REST API, in one place so that tests can replace it. */
export interface Browser {
  fetch(url: string, init: RequestInit): Promise<Response>
  now(): number
  wait(ms: number): Promise<void>
  random(): number
  /** Resolves with a function that opens Google's window: it has to run inside a tap. */
  tokenClient(clientId: string, scope: string): Promise<() => Promise<Token>>
  /** False when the person closes the window without choosing. */
  pick(o: PickOptions): Promise<boolean>
  openTab(): Tab
  location(): URL
  leave(url: string): void
  /** Takes the answer of a redirect out of the address bar and of the history. */
  cleanUrl(url: string): void
  /** Called when the person comes back to this page with the browser's back button. */
  onBack(f: () => void): void
  /** Survives a redirect, dies with the tab. */
  readonly notes: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
  /** Stays on this device. Where a browser forbids it, nothing is kept. */
  readonly kept: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null
  readonly apple: boolean
}

interface TokenAnswer { access_token?: string; expires_in?: number | string; scope?: string; error?: string; error_description?: string }
interface PickerView { setFileIds(ids: string): PickerView; setMode(m: string): PickerView }
interface PickerBuilder {
  addView(v: PickerView): PickerBuilder; enableFeature(f: string): PickerBuilder; setOAuthToken(t: string): PickerBuilder
  setDeveloperKey(k: string): PickerBuilder; setAppId(a: string): PickerBuilder; setLocale(l: string): PickerBuilder; setTitle(t: string): PickerBuilder
  setMaxItems(n: number): PickerBuilder; setCallback(f: (r: { action: string }) => void): PickerBuilder; build(): { setVisible(v: boolean): void }
}
interface GoogleGlobals {
  google?: {
    accounts?: { oauth2: { initTokenClient(o: object): { requestAccessToken(): void } } }
    picker?: {
      DocsView: new (v: string) => PickerView; PickerBuilder: new () => PickerBuilder
      ViewId: { DOCS: string }; DocsViewMode: { LIST: string }; Feature: { MULTISELECT_ENABLED: string }; Action: { PICKED: string; CANCEL: string; ERROR: string }
    }
  }
  gapi?: { load(name: string, o: { callback(): void; onerror(): void }): void }
}

const scripts = new Map<string, Promise<void>>()
function script(src: string): Promise<void> {
  let p = scripts.get(src)
  if (!p) {
    p = new Promise<void>((ok, no) => {
      const s = document.createElement('script')
      s.src = src
      s.async = true
      s.onload = () => ok()
      s.onerror = () => { s.remove(); no(offline(new Error('script not loaded'))) }
      document.head.append(s)
    })
    // a failed download must not block the next try
    p.catch(() => scripts.delete(src))
    scripts.set(src, p)
  }
  return p
}

const g = (): GoogleGlobals => globalThis as unknown as GoogleGlobals

async function tokenClient(clientId: string, scope: string): Promise<() => Promise<Token>> {
  await script('https://accounts.google.com/gsi/client')
  let ok: (t: Token) => void = () => {}, no: (e: Error) => void = () => {}
  const client = g().google!.accounts!.oauth2.initTokenClient({
    client_id: clientId, scope, prompt: '', include_granted_scopes: false,
    callback: (a: TokenAnswer) => {
      const t = readToken(a, scope)
      if (t instanceof Error) no(t); else ok(t)
    },
    error_callback: (e: { type?: string; message?: string }) => no(new DriveError(
      e.type === 'popup_failed_to_open' ? words.windowBlocked : words.signInCancelled,
      { reason: e.type ?? '', cause: new Error(`${e.type ?? ''} ${e.message ?? ''}`.trim()) })),
  })
  return () => {
    // a window left open by an earlier tap must not decide the result of this one
    no(new DriveError(words.signInCancelled))
    const answer = new Promise<Token>((a, b) => { ok = a; no = b })
    client.requestAccessToken()
    return answer
  }
}

/** The answer has the same fields from the window and from the redirect. */
export function readToken(a: TokenAnswer, scope: string): Token | DriveError {
  if (a.error || !a.access_token) return new DriveError(words.signInCancelled, { reason: a.error ?? '', cause: new Error(`${a.error ?? 'no token'} ${a.error_description ?? ''}`.trim()) })
  if (!(a.scope ?? '').split(' ').includes(scope)) return new DriveError(words.needsPermission, { reason: 'scope' })
  return { value: a.access_token, seconds: Number(a.expires_in) || 0 }
}

async function pick(o: PickOptions): Promise<boolean> {
  await script('https://apis.google.com/js/api.js')
  await new Promise<void>((ok, no) => g().gapi!.load('picker', { callback: ok, onerror: () => no(offline(new Error('picker not loaded'))) }))
  const p = g().google!.picker!
  return new Promise((ok, no) => {
    new p.PickerBuilder()
      .addView(new p.DocsView(p.ViewId.DOCS).setFileIds(o.ids.join(',')).setMode(p.DocsViewMode.LIST))
      .enableFeature(p.Feature.MULTISELECT_ENABLED).setMaxItems(o.ids.length)
      .setOAuthToken(o.token).setDeveloperKey(o.apiKey).setAppId(o.appId)
      .setLocale(language.id).setTitle(words.chooseBoth)
      .setCallback((r) => {
        if (r.action === p.Action.PICKED) ok(true)
        else if (r.action === p.Action.CANCEL) ok(false)
        else if (r.action === p.Action.ERROR) no(new DriveError(words.pickerFailed, { reason: 'picker' }))
      })
      .build().setVisible(true)
  })
}

export function realBrowser(): Browser {
  return {
    fetch: (url, init) => fetch(url, init),
    now: () => Date.now(),
    wait: (ms) => new Promise((ok) => setTimeout(ok, ms)),
    random: () => Math.random(),
    tokenClient, pick,
    openTab() {
      const w = window.open('', '_blank')
      if (w) w.opener = null
      return { go: (url) => { if (w) w.location.href = url }, close: () => w?.close() }
    },
    location: () => new URL(location.href),
    leave: (url) => location.assign(url),
    cleanUrl: (url) => history.replaceState(history.state, '', url),
    onBack: (f) => addEventListener('pageshow', (e) => { if (e.persisted) f() }, { once: true }),
    get notes() { return sessionStorage },
    get kept() { try { return localStorage } catch { return null } },
    // iPadOS says it is a Mac, but no Mac has a touch screen
    get apple() { return /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1) },
  }
}
