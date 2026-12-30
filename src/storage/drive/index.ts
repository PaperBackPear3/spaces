import type { Pace, StorageProvider } from '../../ports/storage.ts'
import { realBrowser, type Browser } from './browser.ts'
import { documents } from './documents.ts'
import { http } from './http.ts'
import { large } from './large.ts'
import { keeper } from './keeper.ts'
import { session } from './session.ts'
import { sharing, type Config, type DriveSharing, type Returned } from './sharing.ts'

export type { Config, DriveSharing, Returned }

export interface DriveProvider extends StorageProvider {
  readonly sharing: DriveSharing
  /** Loads Google's script. Call it when the button to connect appears, before the tap. */
  prepare(): Promise<void>
  /** Call it once on load, before reading the address: ends an invite accepted in Google's page. `null` when there is none. */
  finishRedirect(): Promise<Returned | null>
  /** Ends when what was loose is in its folder, as far as it goes now. It starts by itself: this is for whoever has to wait for it. */
  tidy(): Promise<void>
}

/**
 * Google counts the requests of everybody who uses the app together, per minute: a list costs 100, a version 10, a save 60 or, when somebody else has written, 260.
 * Who else is in the space looks every 15 seconds, so sending more often than that would be for nobody: unless our server tells them at once, and then it leaves almost at once.
 */
const PACE: Pace = { rest: 5_000, longest: 15_000, together: { rest: 250, longest: 2_000, fresh: 1_000 }, look: 15_000, all: 180_000 }

/** The person's own Google Drive: only this page and Google. A server of ours, when there is one, is asked only to stay signed in. */
/** While Drive asks to slow down: as if nobody else were there. */
const { together: _, ...CALMER } = PACE

/** `sharedMoves`: only for the tests, `places.ts` says what it is. */
export function drive(config: Config, browser: Browser = realBrowser(), sharedMoves?: boolean): DriveProvider {
  const s = session(browser, config.clientId, config.server ? keeper(browser, config.server) : undefined)
  const h = http(browser, s)
  const d = documents(h, sharedMoves === undefined ? {} : { sharedMoves }), big = large(h, d)
  const { list, version, read, write, remove, putFile, getFile, listFiles, board, account, sizes } = d
  return {
    id: 'drive', get pace() { return h.tired() ? CALMER : PACE },
    prepare: s.prepare, signIn: s.signIn, signedIn: s.signedIn, signOut: s.signOut,
    // without a server there is nothing to come back with
    ...(config.server && { resume: s.resume }),
    list, version, read, write, remove, putFile, getFile, listFiles, board, account, sizes, used: () => d.used(),
    pass: async (id) => { const file = await d.fileOf(id); return { storage: 'drive', pass: { file, token: (await h.enter()).token } } },
    large: big, ties: d.ties, tidy: d.tidy, door: h.door,
    ...sharing({ browser, session: s, http: h, documents: d, large: big, config }),
  }
}
