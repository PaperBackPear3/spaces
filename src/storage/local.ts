import type { StorageProvider } from '../ports/storage.ts'
import { validate, type Doc } from '../core/document.ts'
import { words } from '../core/words.ts'

interface Saved { doc: Doc; v: number }
const ask = <T>(r: IDBRequest<T>): Promise<T> => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error) })
const filesOf = (doc: string) => IDBKeyRange.bound(`${doc}/`, `${doc}/\uffff`)

/** On the device, in IndexedDB. Works offline and without an account. */
export function local(name = 'spaces'): StorageProvider {
  let db: IDBDatabase | undefined
  const table = (t: 'docs' | 'files', mode: IDBTransactionMode) => {
    if (!db) throw new Error(words.deviceUnreadable)
    return db.transaction(t, mode).objectStore(t)
  }
  return {
    id: 'local',
    async signIn() {
      if (db) return
      const r = indexedDB.open(name, 1)
      r.onupgradeneeded = () => { r.result.createObjectStore('docs'); r.result.createObjectStore('files') }
      db = await ask(r)
      // a tab with a newer version must be able to upgrade: this one steps aside
      db.onversionchange = () => { db?.close(); db = undefined }
    },
    signedIn: () => !!db,
    async list() { return (await ask<Saved[]>(table('docs', 'readonly').getAll())).map((s) => ({ id: s.doc.id, version: String(s.v) })) },
    async ids() { return (await ask(table('docs', 'readonly').getAllKeys())).map(String) },
    async read(id) { const s = await ask<Saved | undefined>(table('docs', 'readonly').get(id)); return s ? { doc: validate(s.doc), version: String(s.v) } : null },
    async write(doc) {
      const t = table('docs', 'readwrite'), v = ((await ask<Saved | undefined>(t.get(doc.id)))?.v ?? 0) + 1
      await ask(t.put({ doc, v }, doc.id))
      return String(v)
    },
    async remove(id) { await ask(table('docs', 'readwrite').delete(id)); await ask(table('files', 'readwrite').delete(filesOf(id))) },
    async putFile(doc, ref, file) { await ask(table('files', 'readwrite').put(file, `${doc}/${ref}`)) },
    async getFile(doc, ref) { return (await ask<Blob | undefined>(table('files', 'readonly').get(`${doc}/${ref}`))) ?? null },
    async sizes() {
      const all = new Map((await ask<Saved[]>(table('docs', 'readonly').getAll())).map((s) => [s.doc.id, new Blob([JSON.stringify(s.doc)]).size]))
      // one at a time: a file read from here is only a handle, but a list of all of them could be long
      await new Promise<void>((ok, no) => {
        const r = table('files', 'readonly').openCursor()
        r.onerror = () => no(r.error)
        r.onsuccess = () => { const c = r.result; if (!c) return ok(); const k = String(c.key), id = k.slice(0, k.lastIndexOf('/')); if (all.has(id)) all.set(id, all.get(id)! + (c.value as Blob).size); c.continue() }
      })
      return all
    },
    async listFiles(doc) { return (await ask(table('files', 'readonly').getAllKeys(filesOf(doc)))).map((k) => String(k).slice(doc.length + 1)) },
  }
}
