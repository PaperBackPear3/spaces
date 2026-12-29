import { validate, type Doc } from './document.ts'
import type { Store } from './store.ts'

interface Backup { app: 'spaces'; format: 1; docs: Doc[]; files: { doc: string; ref: string; type: string; data: string }[] }

const toBase64 = async (b: Blob): Promise<string> => { const a = new Uint8Array(await b.arrayBuffer()); let s = ''; for (let i = 0; i < a.length; i += 0x8000) s += String.fromCharCode(...a.subarray(i, i + 0x8000)); return btoa(s) }
const fromBase64 = (s: string, type: string): Blob => new Blob([Uint8Array.from(atob(s), (c) => c.charCodeAt(0))], { type })

/** Everything in one file, readable by any version of the app and by any storage. */
export async function exportAll(store: Store): Promise<Blob> {
  await store.flush()
  const docs = [...store.docs()], files: Backup['files'] = []
  for (const d of docs) for (const ref of await store.near.listFiles(d.id)) { const b = await store.near.getFile(d.id, ref); if (b) files.push({ doc: d.id, ref, type: b.type, data: await toBase64(b) }) }
  return new Blob([JSON.stringify({ app: 'spaces', format: 1, docs, files } satisfies Backup)], { type: 'application/json' })
}

/** Merges a copy with what is here: for each thing the most recent change wins, so nothing newer is lost. */
export async function importAll(store: Store, file: Blob): Promise<void> {
  let b: Backup
  try { b = JSON.parse(await file.text()) as Backup } catch { throw new Error('Questo file non è una copia di spaces') }
  if (b?.app !== 'spaces' || b.format !== 1 || !Array.isArray(b.docs) || !Array.isArray(b.files)) throw new Error('Questo file non è una copia di spaces')
  const docs = b.docs.map(validate)
  for (const f of b.files) await store.near.putFile(f.doc, f.ref, fromBase64(f.data, f.type))
  for (const d of docs) store.absorb(d)
  await store.flush()
}
