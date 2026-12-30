import type { StorageProvider } from '../ports/storage.ts'
import { validate, type Doc } from '../core/document.ts'
import { words } from '../core/words.ts'

interface Saved { doc: Doc; v: number }
const ask = <T>(r: IDBRequest<T>): Promise<T> => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error) })
/**
 * Whose all this is. It is with the files and not in a place of its own because a new place needs a new version of the database, and the app of before,
 * which may still be open or come back, would not open it any more. No file is called like this: they all begin with their document.
 * `turn` grows every time everything goes: a tab that had been left behind neither writes nor reads what is of somebody else.
 */
const LABEL = '/label'
interface Labelled { readonly text: string | null; readonly turn: number }
const filesOf = (doc: string) => IDBKeyRange.bound(`${doc}/`, `${doc}/\uffff`)

/** On the device, in IndexedDB. Works offline and without an account. */
export function local(name = 'spaces'): StorageProvider {
  let db: IDBDatabase | undefined, turn = 0
  const start = (mode: IDBTransactionMode, ...stores: string[]): IDBTransaction => { if (!db) throw new Error(words.deviceUnreadable); return db.transaction(stores, mode) }
  const label = async (t: IDBTransaction): Promise<Labelled> => (await ask<Labelled | undefined>(t.objectStore('files').get(LABEL))) ?? { text: null, turn: 0 }
  /** Only as long as the things here are the ones this tab knows. The look at that and what is asked are one transaction: nothing can happen in between. */
  const within = async (mode: IDBTransactionMode, ...stores: string[]): Promise<[IDBTransaction, Labelled]> => {
    const t = start(mode, ...stores), l = await label(t)
    if (l.turn !== turn) throw new Error(words.deviceUnreadable)
    return [t, l]
  }
  const table = async (t: 'docs' | 'files', mode: IDBTransactionMode): Promise<IDBObjectStore> => (await within(mode, ...new Set([t, 'files'])))[0].objectStore(t)
  return {
    id: 'local',
    async signIn() {
      if (db) return
      const r = indexedDB.open(name, 1)
      r.onupgradeneeded = () => { r.result.createObjectStore('docs'); r.result.createObjectStore('files') }
      db = await ask(r)
      // a tab with a newer version must be able to upgrade: this one steps aside
      db.onversionchange = () => { db?.close(); db = undefined }
      turn = (await label(start('readonly', 'files'))).turn
    },
    signedIn: () => !!db,
    async list() { return (await ask<Saved[]>((await table('docs', 'readonly')).getAll())).map((s) => ({ id: s.doc.id, version: String(s.v) })) },
    async ids() { return (await ask((await table('docs', 'readonly')).getAllKeys())).map(String) },
    async read(id) { const s = await ask<Saved | undefined>((await table('docs', 'readonly')).get(id)); return s ? { doc: validate(s.doc), version: String(s.v) } : null },
    async write(doc) {
      const t = await table('docs', 'readwrite'), v = ((await ask<Saved | undefined>(t.get(doc.id)))?.v ?? 0) + 1
      await ask(t.put({ doc, v }, doc.id))
      return String(v)
    },
    async remove(id) { await ask((await table('docs', 'readwrite')).delete(id)); await ask((await table('files', 'readwrite')).delete(filesOf(id))) },
    async empty(text) {
      // one transaction for everything: if the page closes halfway, all is still there
      const [t] = await within('readwrite', 'docs', 'files')
      t.objectStore('docs').clear(); t.objectStore('files').clear()
      t.objectStore('files').put({ text: text ?? null, turn: turn + 1 } satisfies Labelled, LABEL)
      await new Promise<void>((ok, no) => { t.oncomplete = () => ok(); t.onerror = t.onabort = () => no(t.error ?? new Error(words.deviceUnreadable)) })
      turn++
    },
    label: {
      async read() { return (await within('readonly', 'files'))[1].text },
      async write(text, was) {
        const [t, now] = await within('readwrite', 'files')
        if (now.text !== was) return now.text
        await ask(t.objectStore('files').put({ text, turn } satisfies Labelled, LABEL))
        return text
      },
    },
    async putFile(doc, ref, file) { await ask((await table('files', 'readwrite')).put(file, `${doc}/${ref}`)) },
    async getFile(doc, ref) { return (await ask<Blob | undefined>((await table('files', 'readonly')).get(`${doc}/${ref}`))) ?? null },
    async sizes() {
      const all = new Map((await ask<Saved[]>((await table('docs', 'readonly')).getAll())).map((s) => [s.doc.id, new Blob([JSON.stringify(s.doc)]).size]))
      // one at a time: a file read from here is only a handle, but a list of all of them could be long
      const files = await table('files', 'readonly')
      await new Promise<void>((ok, no) => {
        const r = files.openCursor()
        r.onerror = () => no(r.error)
        r.onsuccess = () => { const c = r.result; if (!c) return ok(); const k = String(c.key), id = k.slice(0, k.lastIndexOf('/')); if (all.has(id)) all.set(id, all.get(id)! + (c.value as Blob).size); c.continue() }
      })
      return all
    },
    async listFiles(doc) { return (await ask((await table('files', 'readonly')).getAllKeys(filesOf(doc)))).map((k) => String(k).slice(doc.length + 1)) },
  }
}
