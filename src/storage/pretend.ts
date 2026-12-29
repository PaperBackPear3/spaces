import type { StorageProvider } from '../ports/storage.ts'
import { memory } from './memory.ts'

/** A far storage that is not there, for the example map: it is slow like a real one, talks to nobody and forgets everything. */
export function pretend(): StorageProvider {
  const m = memory()
  let inside = false
  return {
    ...m,
    id: 'pretend',
    signIn: async () => { inside = true },
    signedIn: () => inside,
    write: async (doc) => { await new Promise((ok) => setTimeout(ok, 250)); return m.write(doc) },
    account: async () => ({ email: 'nome@example.com' }),
    used: async () => [...(await m.sizes!()).values()].reduce((sum, n) => sum + n, 0),
  }
}
