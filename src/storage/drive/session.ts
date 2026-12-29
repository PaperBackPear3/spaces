import type { Browser, Token } from './browser.ts'
import { signInAgain } from './errors.ts'

export const SCOPE = 'https://www.googleapis.com/auth/drive.file'
/** A token about to end would fail halfway through a save. */
const MARGIN = 60_000
const KEPT = 'spaces.drive.session'

export type Session = ReturnType<typeof session>

/**
 * The access token opens only the files made by this app, and Google lets it live about an hour. For that hour it stays on the device,
 * so that opening the app again does not ask to sign in again. It is never logged, and it goes away as soon as it ends or is refused.
 */
export function session(browser: Browser, clientId: string) {
  let token = '', until = 0, count = 0
  let ask: (() => Promise<Token>) | undefined
  let loading: Promise<void> | undefined
  const keep = (): void => { try { if (token) browser.kept?.setItem(KEPT, JSON.stringify([token, until])); else browser.kept?.removeItem(KEPT) } catch { /* it lasts until the page is closed */ } }
  try {
    const [t, u] = JSON.parse(browser.kept?.getItem(KEPT) ?? '[]') as [unknown?, unknown?]
    if (typeof t === 'string' && typeof u === 'number' && browser.now() < u - MARGIN) { token = t; until = u; count = 1 } else keep()
  } catch { keep() }
  const signedIn = () => token !== '' && browser.now() < until - MARGIN
  const prepare = (): Promise<void> => loading ??= browser.tokenClient(clientId, SCOPE).then((f) => { ask = f }, (e) => { loading = undefined; throw e })
  const accept = (t: Token) => { token = t.value; until = browser.now() + t.seconds * 1000; count++; keep() }

  return {
    signedIn, prepare, accept,
    /** Grows at every sign-in: the person may have picked another account. */
    count: () => count,
    /** Not `async` on purpose: Safari opens Google's window only if nothing waits between the tap and the request. */
    signIn(): Promise<void> {
      if (signedIn()) return Promise.resolve()
      // tapped before Google's script arrived: one tap must do. At worst a strict browser blocks the window, says so, and the next tap finds it ready
      return (ask ? ask() : prepare().then(() => ask!())).then(accept)
    },
    token(): string {
      if (!signedIn()) throw signInAgain()
      return token
    },
    /** Only the token that was refused: a newer one may have arrived in the meantime. */
    expire(refused: string): void { if (token === refused) { token = ''; keep() } },
  }
}
