import { words } from '../../core/words.ts'
import type { Browser, Token } from './browser.ts'
import { DriveError, signInAgain } from './errors.ts'

export const SCOPE = 'https://www.googleapis.com/auth/drive.file'
/** A token about to end would fail halfway through a save. */
const MARGIN = 60_000

export type Session = ReturnType<typeof session>

/** The access token lives only in this closure: never stored, never logged. */
export function session(browser: Browser, clientId: string) {
  let token = '', until = 0, count = 0
  let ask: (() => Promise<Token>) | undefined
  let loading: Promise<void> | undefined
  const signedIn = () => token !== '' && browser.now() < until - MARGIN
  const prepare = (): Promise<void> => loading ??= browser.tokenClient(clientId, SCOPE).then((f) => { ask = f }, (e) => { loading = undefined; throw e })
  const accept = (t: Token) => { token = t.value; until = browser.now() + t.seconds * 1000; count++ }

  return {
    signedIn, prepare, accept,
    /** Grows at every sign-in: the person may have picked another account. */
    count: () => count,
    /** Not `async` on purpose: Safari opens Google's window only if nothing waits between the tap and the request. */
    signIn(): Promise<void> {
      if (signedIn()) return Promise.resolve()
      if (!ask) {
        prepare().catch(() => {})
        return Promise.reject(new DriveError(words.preparingSignIn, { reason: 'notReady' }))
      }
      return ask().then(accept)
    },
    token(): string {
      if (!signedIn()) throw signInAgain()
      return token
    },
    /** Only the token that was refused: a newer one may have arrived in the meantime. */
    expire(refused: string): void { if (token === refused) token = '' },
  }
}
