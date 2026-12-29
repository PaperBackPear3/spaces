import type { StorageProvider } from '../../ports/storage.ts'
import { realBrowser, type Browser } from './browser.ts'
import { documents } from './documents.ts'
import { http } from './http.ts'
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

/** The person's own Google Drive. No server: only this page and Google. */
export function drive(config: Config, browser: Browser = realBrowser()): DriveProvider {
  const s = session(browser, config.clientId)
  const h = http(browser, s)
  const d = documents(h, s)
  const { list, read, write, remove, putFile, getFile, listFiles, board, account, sizes } = d
  return {
    id: 'drive',
    prepare: s.prepare, signIn: s.signIn, signedIn: s.signedIn,
    list, read, write, remove, putFile, getFile, listFiles, board, account, sizes, used: () => d.used(),
    ...sharing({ browser, session: s, http: h, documents: d, config }),
  }
}
