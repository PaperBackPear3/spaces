import { language, words } from '../../core/words.ts'
import { DriveError, offline } from './errors.ts'
import type { Kept } from './keeper.ts'

export interface Token { readonly value: string; readonly seconds: number }
export interface Tab { go(url: string): void; close(): void }
/** Only these files; or, without `ids`, those of these types that others have shared, in one folder when it is known. */
export interface PickOptions { readonly ids?: readonly string[]; readonly types?: readonly string[]; readonly folder?: string; readonly token: string; readonly apiKey: string; readonly appId: string }
/** `folder` is where it is, for Google: the app may not see it. */
export interface Picked { readonly id: string; readonly folder?: string }

/** Everything that is not Drive's REST API, in one place so that tests can replace it. */
export interface Browser {
  fetch(url: string, init: RequestInit): Promise<Response>
  now(): number
  wait(ms: number): Promise<void>
  random(): number
  /** Resolves with a function that opens Google's window: it has to run inside a tap. */
  /** `choose` asks which account, also when there is only one. */
  tokenClient(clientId: string, scope: string, choose: () => boolean): Promise<() => Promise<Token>>
  /** The same window, but it gives a code that only a server can use. */
  codeClient(clientId: string, scope: string, choose: () => boolean): Promise<() => Promise<string>>
  /** `null` when the person closes the window without choosing. */
  pick(o: PickOptions): Promise<readonly Picked[] | null>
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
  /** Keys that cannot be copied need a place of their own. Where a browser forbids it, nothing is kept. */
  readonly box: { get(): Promise<Kept | null>; set(k: Kept | null): Promise<void> }
  /** Calls back later, unless what it returns is called first. */
  later(ms: number, f: () => void): () => void
  /** One tab at a time. */
  alone<T>(f: () => Promise<T>): Promise<T>
}

interface TokenAnswer { access_token?: string; expires_in?: number | string; scope?: string; error?: string; error_description?: string }
interface CodeAnswer { code?: string; scope?: string; error?: string; error_description?: string }
interface PickerView { setFileIds(ids: string): PickerView; setMode(m: string): PickerView; setMimeTypes(t: string): PickerView; setOwnedByMe(me: boolean): PickerView; setIncludeFolders(on: boolean): PickerView; setParent(folder: string): PickerView }
interface PickerBuilder {
  addView(v: PickerView): PickerBuilder; enableFeature(f: string): PickerBuilder; setOAuthToken(t: string): PickerBuilder
  setDeveloperKey(k: string): PickerBuilder; setAppId(a: string): PickerBuilder; setLocale(l: string): PickerBuilder; setTitle(t: string): PickerBuilder
  setMaxItems(n: number): PickerBuilder; setCallback(f: (r: { action: string; docs?: readonly { id: string; parentId?: string }[] }) => void): PickerBuilder; build(): { setVisible(v: boolean): void }
}
interface GoogleGlobals {
  google?: {
    accounts?: { oauth2: { initTokenClient(o: object): { requestAccessToken(o?: { prompt: string }): void }; initCodeClient(o: object): { requestCode(): void } } }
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

interface WindowError { type?: string; message?: string }
const closed = (e: WindowError): DriveError => new DriveError(
  e.type === 'popup_failed_to_open' ? words.windowBlocked : words.signInCancelled,
  { reason: e.type ?? '', cause: new Error(`${e.type ?? ''} ${e.message ?? ''}`.trim()) })

async function codeClient(clientId: string, scope: string, choose: () => boolean): Promise<() => Promise<string>> {
  await script('https://accounts.google.com/gsi/client')
  let no: (e: Error) => void = () => {}
  return () => {
    no(new DriveError(words.signInCancelled))
    return new Promise<string>((ok, refuse) => {
      no = refuse
      g().google!.accounts!.oauth2.initCodeClient({
        client_id: clientId, scope, ux_mode: 'popup', include_granted_scopes: false, select_account: choose(),
        callback: (a: CodeAnswer) => {
          if (a.error || !a.code) refuse(new DriveError(words.signInCancelled, { reason: a.error ?? '', cause: new Error(a.error ?? 'no code') }))
          else if (!(a.scope ?? '').split(' ').includes(scope)) refuse(new DriveError(words.needsPermission, { reason: 'scope' }))
          else ok(a.code)
        },
        error_callback: (e: WindowError) => refuse(closed(e)),
      }).requestCode()
    })
  }
}

async function tokenClient(clientId: string, scope: string, choose: () => boolean): Promise<() => Promise<Token>> {
  await script('https://accounts.google.com/gsi/client')
  let ok: (t: Token) => void = () => {}, no: (e: Error) => void = () => {}
  const client = g().google!.accounts!.oauth2.initTokenClient({
    client_id: clientId, scope, prompt: '', include_granted_scopes: false,
    callback: (a: TokenAnswer) => {
      const t = readToken(a, scope)
      if (t instanceof Error) no(t); else ok(t)
    },
    error_callback: (e: WindowError) => no(closed(e)),
  })
  return () => {
    // a window left open by an earlier tap must not decide the result of this one
    no(new DriveError(words.signInCancelled))
    const answer = new Promise<Token>((a, b) => { ok = a; no = b })
    client.requestAccessToken(choose() ? { prompt: 'select_account' } : undefined)
    return answer
  }
}

/** The answer has the same fields from the window and from the redirect. */
export function readToken(a: TokenAnswer, scope: string): Token | DriveError {
  if (a.error || !a.access_token) return new DriveError(words.signInCancelled, { reason: a.error ?? '', cause: new Error(`${a.error ?? 'no token'} ${a.error_description ?? ''}`.trim()) })
  if (!(a.scope ?? '').split(' ').includes(scope)) return new DriveError(words.needsPermission, { reason: 'scope' })
  return { value: a.access_token, seconds: Number(a.expires_in) || 0 }
}

async function pick(o: PickOptions): Promise<readonly Picked[] | null> {
  await script('https://apis.google.com/js/api.js')
  await new Promise<void>((ok, no) => g().gapi!.load('picker', { callback: ok, onerror: () => no(offline(new Error('picker not loaded'))) }))
  const p = g().google!.picker!
  const view = () => new p.DocsView(p.ViewId.DOCS).setMode(p.DocsViewMode.LIST), ofTypes = () => view().setMimeTypes(o.types!.join(','))
  // What is shared is the folder, and Google does not say whether what is inside is listed by itself: so there is a list of files, and one where folders open
  const views = o.ids ? [view().setFileIds(o.ids.join(','))] : o.folder ? [ofTypes().setParent(o.folder)] : [ofTypes().setOwnedByMe(false), ofTypes().setOwnedByMe(false).setIncludeFolders(true)]
  return new Promise((ok, no) => {
    views.reduce((b, v) => b.addView(v), new p.PickerBuilder())
      .enableFeature(p.Feature.MULTISELECT_ENABLED).setMaxItems(o.ids?.length ?? 2)
      .setOAuthToken(o.token).setDeveloperKey(o.apiKey).setAppId(o.appId)
      .setLocale(language.id).setTitle(o.ids?.length === 1 || o.folder ? words.chooseOther : o.ids ? words.chooseBoth : words.chooseShared)
      .setCallback((r) => {
        if (r.action === p.Action.PICKED) ok((r.docs ?? []).map((d) => ({ id: d.id, ...(d.parentId && { folder: d.parentId }) })))
        else if (r.action === p.Action.CANCEL) ok(null)
        else if (r.action === p.Action.ERROR) no(new DriveError(words.pickerFailed, { reason: 'picker' }))
      })
      .build().setVisible(true)
  })
}

/** IndexedDB, because it is the only place that takes a key without letting it be read. */
const DB = 'spaces-drive', PLACE = 'kept', ONE = 'one'
async function inBox<T>(mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await new Promise<IDBDatabase>((ok, no) => { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => r.result.createObjectStore(PLACE); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error as Error); r.onblocked = () => no(new Error('blocked')) })
  try { return await new Promise<T>((ok, no) => { const t = db.transaction(PLACE, mode), r = f(t.objectStore(PLACE)); t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => no(t.error as Error) }) } finally { db.close() }
}

export function realBrowser(): Browser {
  return {
    fetch: (url, init) => fetch(url, init),
    now: () => Date.now(),
    wait: (ms) => new Promise((ok) => setTimeout(ok, ms)),
    random: () => Math.random(),
    tokenClient, codeClient, pick,
    box: {
      get: () => inBox('readonly', (s) => s.get(ONE) as IDBRequest<Kept | undefined>).then((k) => k ?? null, () => null),
      set: (k) => inBox<unknown>('readwrite', (s) => (k ? s.put(k, ONE) : s.delete(ONE)) as IDBRequest<unknown>).then(() => {}, () => {}),
    },
    later: (ms, f) => { const t = setTimeout(f, ms); return () => clearTimeout(t) },
    alone: (f) => (navigator.locks ? navigator.locks.request('spaces.drive', f) as ReturnType<typeof f> : f()),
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
