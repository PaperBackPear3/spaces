import type { Sharing, Version } from '../ports/storage.ts'
import type { Doc } from './document.ts'
import type { Store } from './store.ts'

/** Written next to the place of a space on the personal map: the link it is seen through. */
const FIELD = 'watch'
/** How often to look at those one is not in. */
const OTHERS = 180_000

/**
 * Spaces of somebody else, seen through a link. Here there is a copy that follows theirs: nobody changes it,
 * and it never goes to the storage of who looks, or it would become a second space with the same name.
 */
export class Watch {
  #round = -Infinity
  #seen = new Map<string, Version>()
  /** The link does not work any more: the last copy stays. */
  readonly closed = new Set<string>()
  #running: Promise<void> | null = null
  readonly store: Store
  readonly map: string
  readonly sharing: () => Sharing | undefined

  constructor(store: Store, map: string, sharing: () => Sharing | undefined) {
    this.store = store; this.map = map; this.sharing = sharing
    store.sealed = (id) => this.link(id) !== undefined
    store.outside = async (id, ref) => await this.sharing()?.watchFile(this.link(id)!, ref) ?? null
  }

  /** Also for one just taken off the map: until it is forgotten it must not leave this device. */
  link(id: string): string | undefined { const v = this.store.doc(this.map)?.objects[id]?.[FIELD]?.[0]; return typeof v === 'string' && v ? v : undefined }

  /** The first look. `null` when the link is closed. */
  async first(link: string): Promise<Doc | null> { return (await this.sharing()!.watch(link))?.doc ?? null }
  /** What to write on the map. An empty link means it is not only looked at any more. */
  static fields(link: string | null): Record<string, string | null> { return { [FIELD]: link } }

  /** Those that would not come back: their link is closed, or nobody can tell. Then the copy here may be the last one. */
  async onlyHere(): Promise<ReadonlyMap<string, unknown>> {
    const left = new Map<string, unknown>(), sharing = this.sharing()
    for (const id of Object.keys(this.store.doc(this.map)?.objects ?? {})) {
      const link = this.link(id)
      if (!link || !this.store.object(this.map, id)) continue
      try { if (await sharing?.watch(link, this.#seen.get(id))) this.closed.delete(id); else { this.closed.add(id); left.set(id, null) } } catch (e) { left.set(id, e) }
    }
    return left
  }

  /** Brings the news of all of them. With `only`, of that one, and of the others now and then. */
  follow(only?: string): Promise<void> {
    return this.#running ??= (async () => {
      const sharing = this.sharing(), map = this.store.doc(this.map)
      if (!sharing || !map) return
      const now = this.store.clock.now(), all = only === undefined || now - this.#round >= OTHERS
      if (all) this.#round = now
      for (const id of Object.keys(map.objects)) {
        if (!all && id !== only) continue
        const link = this.link(id)
        if (!link || !this.store.object(this.map, id)) continue
        try {
          const r = await sharing.watch(link, this.#seen.get(id))
          if (!r) { this.closed.add(id); continue }
          this.closed.delete(id)
          if (r.doc?.id === id && this.link(id)) await this.store.receive(r.doc)
          this.#seen.set(id, r.version)
        } catch { /* no network, or the storage is busy: the copy stays, and the next round tries again */ }
      }
    })().finally(() => { this.#running = null })
  }
}
