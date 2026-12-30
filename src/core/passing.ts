import { LOCK, newDoc, validate, type Doc } from './document.ts'
import { close, makeKey, open } from './lock.ts'
import { STAMP, type Store } from './store.ts'

/** What is done in a row leaves together: about six times a second. */
const EVERY = 150
/** More than this is not a word but a document, and goes only through the storage. In letters, before it is closed. */
export const LONGEST = 40_000
/** More objects than anybody changes in one go. */
const MOST = 500

export interface Passing { /** These fields have just been written here. */ wrote(id: string, fields: readonly string[]): void; came(sealed: string, person: string): Promise<void>; /** Somebody is there who hears it. */ start(): void; stop(): void }

/**
 * What is done in a shared space goes to the others at once, closed, besides being saved on the storage as always.
 * It is only a shortcut: it is kept nowhere, and may be lost, arrive twice or late without any harm, because it merges like everything else and the storage has it all.
 * Nothing here knows which storage it is, nor who carries it.
 */
export function passing({ store, space, me, say, after = (ms, f) => { const t = setTimeout(f, ms); return () => clearTimeout(t) } }: {
  store: Store; space: string; me: string; say: (sealed: string) => void; after?: (ms: number, f: () => void) => () => void
}): Passing {
  const news = new Map<string, Set<string>>()
  let on = false, last = -Infinity, cancel: (() => void) | null = null
  const key = (): string | undefined => { const k = store.object(space, LOCK)?.['k']; return typeof k === 'string' ? k : undefined }

  /** The first to need it makes it. When somebody is not among the people any more another one is made: the old one, which they may have, opens nothing of what comes after. */
  function fit(): void {
    const people = store.people(space).map((p) => p.id).sort(), lock = store.object(space, LOCK), had = typeof lock?.['with'] === 'string' ? lock['with'].split(' ').filter(Boolean) : []
    if (!people.length || !store.loaded(space)) return
    const gone = had.some((p) => !people.includes(p)), come = people.some((p) => !had.includes(p))
    if (!key() || gone) store.change(space, LOCK, { type: LOCK, k: makeKey(), with: people.join(' ') })
    else if (come) store.change(space, LOCK, { with: people.join(' ') })
  }

  async function tell(): Promise<void> {
    cancel = null; last = store.clock.now()
    const d = store.doc(space), k = key(), out: Doc = newDoc(space)
    for (const [id, fields] of news) { const all = d?.objects[id]; if (all && store.whole(space, id)) out.objects[id] = Object.fromEntries([...fields].flatMap((f) => all[f] ? [[f, all[f]!]] : [])) }
    news.clear()
    if (!on || !k || !Object.keys(out.objects).length) return
    const text = JSON.stringify(out)
    if (text.length > LONGEST) return
    const sealed = await close(k, space, me, text)
    if (on) say(sealed)
  }

  return {
    wrote(id, fields) {
      // the key is only on the storage: that is what decides who has it
      if (!on || id === LOCK) return
      // in the same save as this: a save of its own, just when two people meet, would fall on what the other one is doing
      fit()
      const f = news.get(id) ?? new Set<string>(); news.set(id, f); for (const k of fields) f.add(k)
      cancel ??= after(Math.max(0, last + EVERY - store.clock.now()), () => void tell())
    },
    async came(sealed, person) {
      // somebody just taken out may still be in the room for a few minutes: what they say would be saved by the others, who still may
      if (!store.people(space).some((p) => p.id === person)) return
      const k = key(), text = k && await open(k, space, person, sealed)
      if (!text) return
      let d: Doc
      try { d = validate(JSON.parse(text)) } catch { return }
      const all = Object.entries(d.objects)
      if (d.id !== space || Object.hasOwn(d.objects, LOCK) || all.length > MOST || !all.every(([id, f]) => id.length <= 100 && Object.values(f).every((v) => v.length === 2 && STAMP.test(v[1]) && v[1].length <= 100))) return
      if (on) store.take(d)
    },
    start() { on = true },
    stop() { on = false; news.clear(); cancel?.(); cancel = null },
  }
}
