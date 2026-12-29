import type { Large } from '../../ports/storage.ts'
import { words } from '../../core/words.ts'
import { BINNED, type Documents, type Found } from './documents.ts'
import { DriveError, isGone } from './errors.ts'
import type { DriveFile, Http } from './http.ts'

/** From a document, so from anybody: only what can be an id of Drive becomes part of an address. */
const parse = (way: string): string | undefined => /^drive\.([\w-]{10,100})$/.exec(way)?.[1]

/**
 * Big files, each by itself in the folder of its space: whoever is in the folder can open it in Drive's page.
 * Not from the app: a person sees there only what they have added or picked, and picking one file at a time would be worse than a tap to Drive.
 */
export function large(http: Http, documents: Documents): Large {
  /** Where each one was last put in this visit: nothing to ask as long as it is the same. */
  const held = new Map<string, string>()

  /** The folder of a shared space. One not shared has none, and its files are wherever Drive puts them. */
  function folderOf(g: Found | undefined): string | undefined {
    if (!g?.doc) return undefined
    if (g.doc.ownedByMe) return g.folder?.id
    // a guest does not see the folder: who made the space wrote it on the file of the space
    const id = g.doc.appProperties?.['folder'] ?? g.doc.parents?.[0]
    if (!id) throw new DriveError(words.bigRefused)
    return id
  }
  const labels = (doc: string, folder: string | undefined) => ({ doc, kind: 'big', folder: folder ?? null, [BINNED]: null })
  /** The id may be that of any file the app can see, a space or its pictures too: those are never touched from here. */
  const isBig = (f: DriveFile): boolean => f.appProperties?.['kind'] === 'big'

  return {
    async send(doc, file, name, progress, stop) {
      const g = await documents.lookup(doc), folder = folderOf(g)
      try {
        const f = await http.sendInPieces({ name, mimeType: file.type || 'application/octet-stream', appProperties: { doc, kind: 'big', ...(folder && { folder }) }, ...(folder && { parents: [folder] }) }, file, progress, stop)
        if (!f) return null
        // stopped while the last piece was on its way
        if (stop?.()) { await http.change(f.id, { trashed: true }); return null }
        documents.remember(f, { doc, kind: 'big' }); held.set(f.id, `${doc}/${folder ?? ''}`)
        return `drive.${f.id}`
      } catch (e) {
        // the folder is somebody else's, and they let me look but not add
        if (g?.doc && !g.doc.ownedByMe && (isGone(e) || (e instanceof DriveError && e.status === 403 && e.reason !== 'storageQuotaExceeded'))) throw new DriveError(words.bigRefused, { status: 403, cause: e })
        throw e
      }
    },

    page(way) { const id = parse(way); return id ? `https://drive.google.com/file/d/${id}/view` : null },

    async mine(way) {
      const id = parse(way)
      if (!id) return false
      try { const f = await http.get(id); return isBig(f) && !!f.ownedByMe } catch (e) { if (isGone(e)) return false; throw e }
    },

    async hold(doc, ways) {
      await documents.mine()
      const g = documents.seen(doc) ?? await documents.lookup(doc)
      let folder: string | undefined
      try { folder = folderOf(g) } catch { return } // it is not known yet: next time
      const place = `${doc}/${folder ?? ''}`
      for (const id of new Set(ways.map(parse))) {
        if (!id || held.get(id) === place) continue
        try {
          const f = g?.all.find((x) => x.id === id) ?? await http.get(id), was = f.appProperties ?? {}, back = !!f.trashed && !!was[BINNED]
          if (isBig(f) && f.ownedByMe && (back || was['doc'] !== doc || (was['folder'] ?? '') !== (folder ?? ''))) {
            const from = f.parents ?? (was['folder'] ? [was['folder']] : []), moves = (was['folder'] ?? '') !== (folder ?? '')
            const now = await http.change(id, { ...(back && { trashed: false }), appProperties: labels(doc, folder) }, moves ? { addParents: folder ?? 'root', ...(from.length && { removeParents: from.join(',') }) } : {})
            documents.remember(now, { doc, kind: 'big' })
          }
        } catch (e) { if (!isGone(e)) throw e } // somebody else's, or deleted in Drive's own page: nothing to do here
        held.set(id, place)
      }
    },
  }
}
