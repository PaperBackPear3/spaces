import { TIE } from './document.ts'
import type { Store } from './store.ts'

/** Never connected: they will be of the first account that comes in. */
export const NOBODY = 'nobody'
/** Of somebody, and it is not written who: they were here before this was written down. */
const SOMEBODY = 'somebody'
/** Before the label, from when everything has gone from the documents until it has from the rest of the device too. */
const HALF = 'half '

/** Another account wants to come in, and it cannot. Who has asked for something has nothing to say about it: it is said once, where it is decided. */
export class NotYours extends Error {}

/**
 * Whose the things on this device are. An account is `<storage>:<its id over there>`, written with the documents (`Label` in ports/storage.ts).
 * Here it is only decided: emptying, and saying so, belongs to the app.
 */
export class Whose {
  readonly store: Store
  /** The personal map: nobody else can write there. */
  readonly map: string
  constructor(store: Store, map: string) { this.store = store; this.map = map }

  /**
   * The first time, for a device already in use. `signs`: something here says that a storage was connected.
   * Then the things are somebody's even when nobody knows whose, and must not become of the first who comes.
   */
  async start(signs: boolean): Promise<void> {
    const { near } = this.store
    if (await near.label?.read() === null) await near.label!.write((signs || this.#signs()) && this.store.ids().size > 0 ? SOMEBODY : NOBODY, null)
  }

  /** `no`: they are of another account, or may be. Whoever says yes has also written it down. */
  async lets(who: string): Promise<boolean> {
    const { near } = this.store
    // two tabs may be here at the same time: the second looks again at what the first has written
    for (;;) {
      const now = await near.label!.read()
      if (now === who) return true
      // of an account, or being emptied. Also when there is nothing: another tab may have something of theirs still to save
      if (now === null || now.includes(':') || unfinished(now) !== null) return false
      if (this.store.ids().size && (now === SOMEBODY || this.#signs()) && !this.#proof(who)) return false
      if (await near.label!.write(who, now) === who) return true
    }
  }

  /** Where the things here have to be, when it is known. */
  async where(): Promise<string | undefined> { const now = await this.store.near.label!.read(); return now?.includes(':') ? now.slice(0, now.indexOf(':')) : undefined }
  /** How that storage calls the person whose they are. */
  async account(): Promise<string | undefined> { const now = await this.store.near.label!.read(); return now?.includes(':') && unfinished(now) === null ? now.slice(now.indexOf(':') + 1) : undefined }
  /** It is written somewhere whose they are, so whoever it is can come back in. */
  async known(): Promise<boolean> { return await this.where() !== undefined || this.#owners().size === 1 }

  /** The app of before may be open in another tab, and connect without writing whose they are. */
  #signs(): boolean { return this.store.sent() || this.#owners().size > 0 }
  /** Who owned the file of my map over there, for the storages that write it on the map itself (`Ties`). Two people: they have been mixed already, and it proves nothing. */
  #owners(): Set<string> {
    const o = this.store.doc(this.map)?.objects ?? {}
    return new Set(Object.keys(o).filter((id) => id.startsWith(TIE) && o[id]!['doc']?.[0] === this.map).map((id) => String(o[id]!['by']?.[0])))
  }
  #proof(who: string): boolean { const l = [...this.#owners()]; return l.length === 1 && who.endsWith(`:${l[0]}`) }
}

/** The label while the rest of the device is still to be cleaned. */
export const half = (label: string): string => HALF + label
/** What was left halfway: the label to write once it is done. */
export const unfinished = (label: string | null): string | null => (label?.startsWith(HALF) ? label.slice(HALF.length) : null)
