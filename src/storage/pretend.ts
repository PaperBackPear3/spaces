import type { Person, StorageProvider } from '../ports/storage.ts'
import { words } from '../core/words.ts'
import { memory } from './memory.ts'

/** A far storage that is not there, for the example map: it is slow like a real one, talks to nobody and forgets everything. */
/** `near` tells who is already in the example's spaces. */
export function pretend(near: StorageProvider): StorageProvider {
  const { empty: _, label: __, ...m } = memory(), added = new Map<string, Person[]>()
  let inside = false
  return {
    ...m,
    id: 'pretend',
    // nobody to spare: whoever tries it sees at once that it works
    pace: { rest: 0, longest: 0, look: 15_000, all: 15_000 },
    signIn: async () => { inside = true },
    signedIn: () => inside,
    write: async (doc) => { await new Promise((ok) => setTimeout(ok, 250)); return m.write(doc) },
    async list() {
      const people = new Map((await near.list()).map((e) => [e.id, e.people ?? []]))
      return (await m.list()).map((e) => ({ ...e, people: [...people.get(e.id) ?? [], ...added.get(e.id) ?? []] }))
    },
    sharing: {
      invite: () => Promise.reject(new Error(words.practiceOnly)),
      open: () => Promise.reject(new Error(words.practiceOnly)),
      close: async () => {}, watch: async () => null, watchFile: async () => null,
      accept: () => Promise.reject(new Error(words.cannotOpenInvite)),
      async add(id, _name, email) { added.set(id, [...(added.get(id) ?? []).filter((p) => p.id !== email), { id: email, name: email.split('@')[0]! }]); return { link: '', mailed: false } },
    },
    account: async () => ({ email: 'nome@example.com' }),
    used: async () => [...(await m.sizes!()).values()].reduce((sum, n) => sum + n, 0),
  }
}
