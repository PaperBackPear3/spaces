import { TIE as NOTE } from '../core/document.ts'
import type { Store } from '../core/store.ts'
import type { Tie, Ties } from '../ports/storage.ts'
import { MAP } from './scene.ts'

/** Which file of the far storage is which document, written on my own map: it follows me on every device, and nobody else can write there. */
export function ties(store: Store, link: (doc: string) => string | undefined, name: (doc: string) => string | undefined = () => undefined): Ties {
  let seen = -1, text = '', rev = 0, byDoc = new Map<string, Tie[]>()
  const read = (): void => {
    if (seen === store.rev(MAP)) return
    seen = store.rev(MAP); byDoc = new Map()
    const found: string[] = []
    for (const id of Object.keys(store.doc(MAP)?.objects ?? {})) {
      const t = id.startsWith(NOTE) ? get(id.slice(NOTE.length)) : undefined
      if (t) { found.push(`${id} ${t.doc}`); (byDoc.get(t.doc) ?? byDoc.set(t.doc, []).get(t.doc)!).push(t) } else if (id.startsWith('big_')) found.push(`${id} ${String(store.object(MAP, id)?.['doc'])}`)
    }
    const now = found.sort().join()
    if (now !== text) { text = now; rev++ }
  }
  const get = (file: string): Tie | undefined => { const o = store.object(MAP, NOTE + file); return typeof o?.['doc'] === 'string' ? { doc: o['doc'], kind: String(o['kind']), by: String(o['by']) } : undefined }
  return {
    rev() { read(); return rev }, get, of(doc) { read(); return byDoc.get(doc) ?? [] }, link, name,
    set(file, t) { if (!get(file)) store.change(MAP, NOTE + file, { type: 'at', ...t }) },
    big(way) { const d = store.object(MAP, `big_${way}`)?.['doc']; return typeof d === 'string' ? d : undefined },
  }
}
