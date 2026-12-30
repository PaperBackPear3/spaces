import { LOCK, validate, type Doc } from './document.ts'
import type { Store } from './store.ts'
import { words } from './words.ts'

/** How the notes of `src/map/ties.ts` begin. */
export const TIE = 'at_'

interface Backup { app: 'spaces'; format: 1; docs: Doc[]; files: { doc: string; ref: string; type: string; data: string }[] }

const toBase64 = async (b: Blob): Promise<string> => { const a = new Uint8Array(await b.arrayBuffer()); let s = ''; for (let i = 0; i < a.length; i += 0x8000) s += String.fromCharCode(...a.subarray(i, i + 0x8000)); return btoa(s) }
const fromBase64 = (s: string, type: string): Blob => new Blob([Uint8Array.from(atob(s), (c) => c.charCodeAt(0))], { type })

/** Everything in one file, readable by any version of the app and by any storage. */
export async function exportAll(store: Store): Promise<Blob> {
  await store.flush()
  // the keys with which people talk in a shared space stay where the space is
  const docs = (await store.loadAll()).map((d) => ({ ...d, objects: Object.fromEntries(Object.entries(d.objects).filter(([id]) => id !== LOCK)) })), files: Backup['files'] = []
  for (const d of docs) for (const ref of await store.near.listFiles(d.id)) { const b = await store.near.getFile(d.id, ref); if (b) files.push({ doc: d.id, ref, type: b.type, data: await toBase64(b) }) }
  return new Blob([JSON.stringify({ app: 'spaces', format: 1, docs, files } satisfies Backup)], { type: 'application/json' })
}

/** Merges a copy with what is here: for each thing the most recent change wins, so nothing newer is lost. */
export async function importAll(store: Store, file: Blob): Promise<void> {
  let b: Backup
  try { b = JSON.parse(await file.text()) as Backup } catch { throw new Error(words.notACopy) }
  if (b?.app !== 'spaces' || b.format !== 1 || !Array.isArray(b.docs) || !Array.isArray(b.files)) throw new Error(words.notACopy)
  const docs = b.docs.map(validate)
  // which far file is which space is learnt from the storage: a copy may come from somebody else, and could say that theirs is mine
  for (const d of docs) for (const [id, o] of Object.entries(d.objects)) if (id.startsWith(TIE) || id === LOCK || o['type']?.[0] === 'at') delete d.objects[id]
  for (const f of b.files) await store.near.putFile(f.doc, f.ref, fromBase64(f.data, f.type))
  for (const d of docs) store.absorb(d)
  await store.flush()
}
