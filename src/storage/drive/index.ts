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
}

/**
 * Google counts the requests of everybody who uses the app together, per minute: a list costs 100, a version 10, a save 60 or, when somebody else has written, 260.
 * Who else is in the space looks every 15 seconds, so sending more often than that would be for nobody.
 */
const PACE: Pace = { rest: 5_000, longest: 15_000, look: 15_000, all: 180_000 }

/** The person's own Google Drive: only this page and Google. A server of ours, when there is one, is asked only to stay signed in. */
export function drive(config: Config, browser: Browser = realBrowser()): DriveProvider {
  const s = session(browser, config.clientId, config.server ? keeper(browser, config.server) : undefined)
  const h = http(browser, s)
  const d = documents(h, s), big = large(h, d)
  const { list, version, read, write, remove, putFile, getFile, listFiles, board, account, sizes } = d
  return {
    id: 'drive', pace: PACE,
    prepare: s.prepare, signIn: s.signIn, signedIn: s.signedIn,
    // without a server there is nothing to come back with, and everything stays as it was
    ...(config.server && { resume: s.resume, signOut: s.signOut }),
    list, version, read, write, remove, putFile, getFile, listFiles, board, account, sizes, used: () => d.used(),
    pass: async (id) => { const file = await d.fileOf(id); return { storage: 'drive', pass: { file, token: s.token() } } },
    large: big, ties: d.ties,
    ...sharing({ browser, session: s, http: h, documents: d, large: big, config }),
  }
}
