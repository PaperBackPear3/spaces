import type { Entry, Person, StorageProvider } from '../ports/storage.ts'
import type { Doc } from '../core/document.ts'

/** Forgets everything when closed: for tests and for the demo. */
export function memory(initial: readonly { doc: Doc; people?: readonly Person[] }[] = []): StorageProvider {
  const docs = new Map(initial.map((i) => [i.doc.id, { text: JSON.stringify(i.doc), v: 1, people: i.people }]))
  const files = new Map<string, Blob>()
  let label: string | null = null
  return {
    id: 'memory',
    signIn: async () => {},
    signedIn: () => true,
    list: async () => [...docs].map(([id, d]): Entry => ({ id, version: String(d.v), ...(d.people && { people: d.people }) })),
    version: async (id) => { const d = docs.get(id); return d ? String(d.v) : null },
    read: async (id) => { const d = docs.get(id); return d ? { doc: JSON.parse(d.text) as Doc, version: String(d.v) } : null },
    write: async (doc) => { const d = docs.get(doc.id), v = (d?.v ?? 0) + 1; docs.set(doc.id, { text: JSON.stringify(doc), v, people: d?.people }); return String(v) },
    remove: async (id) => { docs.delete(id); for (const k of files.keys()) if (k.startsWith(`${id}/`)) files.delete(k) },
    empty: async (now) => { docs.clear(); files.clear(); label = now ?? null },
    label: { read: async () => label, write: async (now, was) => (label === was ? (label = now) : label) },
    putFile: async (doc, ref, b) => { files.set(`${doc}/${ref}`, b) },
    getFile: async (doc, ref) => files.get(`${doc}/${ref}`) ?? null,
    sizes: async () => new Map([...docs].map(([id, d]) => [id, new Blob([d.text]).size + [...files].reduce((n, [k, b]) => n + (k.startsWith(`${id}/`) ? b.size : 0), 0)])),
    listFiles: async (doc) => [...files.keys()].filter((k) => k.startsWith(`${doc}/`)).map((k) => k.slice(doc.length + 1)),
  }
}
