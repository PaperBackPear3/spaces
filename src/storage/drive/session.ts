import { words } from '../../core/words.ts'
import type { Browser, Token } from './browser.ts'
import { DriveError, signInAgain } from './errors.ts'
import { NotNow, type Keeper } from './keeper.ts'

export const SCOPE = 'https://www.googleapis.com/auth/drive.file'
/** A token about to end would fail halfway through a save. */
const MARGIN = 60_000
/** It is renewed this long before the end, so that there is time to try again. */
const EARLY = 600_000
const KEPT = 'spaces.drive.session'
/** Left when somebody signs out, until somebody signs in: the page may be opened again in between. */
const CHOOSE = 'spaces.drive.choose'
/** How long before looking again whether the server is there, and before asking it again when it does not answer. */
const AGAIN = 60_000, FIRST = 15_000, LONGEST = 300_000

export type Session = ReturnType<typeof session>

/**
 * The access token opens only the files made by this app, and Google lets it live about an hour. For that hour it stays on the device,
 * so that opening the app again does not ask to sign in again. It is never logged, and it goes away as soon as it ends or is refused.
 * With a `keeper` it is renewed by itself. Without one, or when its server does not answer, that hour is all there is.
 */
export function session(browser: Browser, clientId: string, keeper?: Keeper) {
  let token = '', until = 0
  let ask: (() => Promise<Token>) | undefined
  let loading: Promise<void> | undefined
  /** Google's window gives a code for the server, instead of a token. */
  let codes = false, looked = -Infinity
  /** After signing out the next person may be somebody else: Google asks which account. */
  let choose = false
  const choosing = (): boolean => { try { return choose || browser.kept?.getItem(CHOOSE) === '1' } catch { return choose } }
  const mustChoose = (yes: boolean): void => { choose = yes; try { if (yes) browser.kept?.setItem(CHOOSE, '1'); else browser.kept?.removeItem(CHOOSE) } catch { /* it lasts until the page is closed */ } }
  let running: Promise<boolean> | undefined, notBefore = -Infinity, failures = 0, cancel = (): void => {}
  /** Ended while nobody was asking: said to the first who does. */
  let over: DriveError | undefined
  const keep = (): void => { try { if (token) browser.kept?.setItem(KEPT, JSON.stringify([token, until])); else browser.kept?.removeItem(KEPT) } catch { /* it lasts until the page is closed */ } }
  /** What is on the device: left by an earlier opening, or by another tab just now. */
  const saved = (): { t: string; u: number } | null => {
    try {
      const [t, u] = JSON.parse(browser.kept?.getItem(KEPT) ?? '[]') as [unknown?, unknown?]
      if (typeof t === 'string' && typeof u === 'number' && browser.now() < u - MARGIN) return { t, u }
    } catch { /* broken or not allowed: as if it were not there */ }
    return null
  }
  { const s = saved(); if (s) { token = s.t; until = s.u; plan() } else keep() }
  const signedIn = () => token !== '' && browser.now() < until - MARGIN

  function plan(): void {
    cancel()
    if (keeper) { const left = until - browser.now(); cancel = browser.later(Math.max((left - MARGIN) / 2, left - EARLY), () => { void renewed().catch((e: DriveError) => { over = e }) }) }
  }
  const take = (t: string, u: number): void => { token = t; until = u; over = undefined; failures = 0; notBefore = -Infinity; plan() }
  const got = (t: Token): void => { take(t.value, browser.now() + t.seconds * 1000); keep() }

  /** One tab at a time asks, and the others find what it got. */
  const renewed = (): Promise<boolean> => running ??= browser.alone(async () => {
    const s = saved()
    if (s && s.t !== token && s.u > until) { take(s.t, s.u); return true }
    try {
      const t = await keeper!.renew()
      if (t) { got(t); return true }
    } catch (e) {
      if (e instanceof NotNow && e.why === 'ended') { cancel(); token = ''; keep(); throw new DriveError(words.accessEnded, { reason: 'ended' }) }
      const wait = Math.min(LONGEST, FIRST * 2 ** failures++)
      notBefore = browser.now() + wait
      // while the hour lasts nobody else would try again
      if (signedIn()) { cancel(); cancel = browser.later(wait, () => { void renewed().catch((e: DriveError) => { over = e }) }) }
    }
    return signedIn()
  }).finally(() => { running = undefined })

  const load = async (): Promise<void> => {
    looked = browser.now()
    const on = !!keeper && await keeper.on()
    if (on) { const window = await browser.codeClient(clientId, SCOPE, choosing); ask = async () => { const c = await window(); try { return await browser.alone(() => keeper.start(c)) } catch (e) { throw refused(e) } } } else {
      const window = await browser.tokenClient(clientId, SCOPE, choosing)
      ask = keeper ? async () => { const t = await window(); await browser.alone(keeper.forget); return t } : window
    }
    codes = on
  }
  /** The person said yes and the server did not manage. The next tap goes without it. */
  function refused(e: unknown): DriveError {
    const why = e instanceof NotNow ? e.why : ''
    if (why === 'scope') return new DriveError(words.needsPermission, { reason: 'scope' })
    ask = undefined; codes = false
    loading = browser.tokenClient(clientId, SCOPE, choosing).then((f) => { ask = async () => { const t = await f(); await browser.alone(keeper!.forget); return t } }, () => { loading = undefined })
    looked = browser.now()
    return new DriveError(words.signInUnfinished, { reason: why })
  }
  const prepare = (): Promise<void> => {
    // the server may have come or gone since: what is ready stays ready while looking
    if (keeper && loading && browser.now() - looked > AGAIN) loading = undefined
    return loading ??= load().catch((e) => { loading = undefined; throw e })
  }

  return {
    signedIn, prepare,
    /** Signed in without the server, by an address that came back. */
    async accept(t: Token): Promise<void> { if (keeper) await browser.alone(keeper.forget); got(t); mustChoose(false) },
    /** The same with a code: only the server can use it. False when it could not. */
    async acceptCode(code: string): Promise<boolean> { if (!keeper) return false; try { got(await browser.alone(() => keeper.start(code, true))); mustChoose(false); return true } catch { return false } },
    /** Known since `prepare`. */
    codes: () => codes,
    choosing,
    /** Not `async` on purpose: Safari opens Google's window only if nothing waits between the tap and the request. */
    signIn(): Promise<void> {
      if (signedIn()) return Promise.resolve()
      // tapped before Google's script arrived: one tap must do. At worst a strict browser blocks the window, says so, and the next tap finds it ready
      return (ask ? ask() : prepare().then(() => ask!())).then((t) => { got(t); mustChoose(false) })
    },
    /** Back in by itself, with no window. False when it cannot now; it throws once when it never will, and says why. */
    async resume(): Promise<boolean> {
      if (over) { const e = over; over = undefined; throw e }
      if (signedIn()) return true
      if (!keeper || (!running && browser.now() < notBefore)) return false
      return renewed()
    },
    /**
     * Only here. Google can take the permission away too, but then it goes from every device of this person at once: who leaves somebody else's
     * computer would find the phone signed out. What is left without its token, or without the key of its box, opens nothing.
     */
    async signOut(): Promise<void> {
      const forget = (): void => { cancel(); token = ''; until = 0; over = undefined; keep(); mustChoose(true) }
      forget()
      // one that was being renewed meanwhile goes too
      if (keeper) await browser.alone(async () => { await keeper.forget(); forget() })
    },
    token(): string {
      if (!signedIn()) throw signInAgain()
      return token
    },
    /** Only the token that was refused: a newer one may have arrived in the meantime. */
    expire(refused: string): void { if (token === refused) { cancel(); token = ''; keep() } },
  }
}
