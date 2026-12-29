import { isId, validate, type Doc } from '../../core/document.ts'
import { words } from '../../core/words.ts'
import type { Version } from '../../ports/storage.ts'
import { DriveError, isGone } from './errors.ts'
import type { Http } from './http.ts'
import * as pack from './pack.ts'

const FIRST_BYTES = 64 * 1024
const parse = (link: string): { doc: string; pack: string } | null => { const m = /^drive\.([\w-]{10,})\.([\w-]{10,})$/.exec(link); return m ? { doc: m[1]!, pack: m[2]! } : null }

/** Reads spaces open to whoever has the link. `http` carries the key of the site: nobody is signed in, and nothing can be written. */
export function viewer(http: Http) {
  const packs = new Map<string, { rev: string; index: pack.Index }>()
  const stat = async (id: string) => { const f = await http.get(id, 'id,headRevisionId,modifiedTime,trashed'); return f.trashed ? null : (f.headRevisionId ?? f.modifiedTime ?? '') }
  async function indexOf(id: string, rev: string): Promise<pack.Index> {
    const c = packs.get(id)
    if (c?.rev === rev) return c.index
    for (let size = FIRST_BYTES; ;) {
      const r = pack.readIndex(new Uint8Array(await (await http.download(id, 0, size - 1)).arrayBuffer()))
      if (typeof r !== 'number') { packs.set(id, { rev, index: r }); return r }
      if (r <= size) throw new DriveError(words.picturesDamaged, { reason: 'broken' })
      size = r
    }
  }
  const known = (link: string) => { const p = parse(link); if (!p) throw new DriveError(words.badInvite); return p }

  return {
    async watch(link: string, since?: Version): Promise<{ version: Version; doc?: Doc } | null> {
      const p = known(link)
      try {
        const [d, k] = await Promise.all([stat(p.doc), stat(p.pack)])
        if (d === null || k === null) return null
        const version = `${d}/${k}`
        if (version === since) return { version }
        const doc = validate(JSON.parse(await (await http.download(p.doc)).text()))
        // it becomes a name on my map: anything but a space could write over what is there
        if (!isId(doc.id) || (await indexOf(p.pack, k)).doc !== doc.id) throw new DriveError(words.badInvite)
        return { version, doc }
      } catch (e) { if (isGone(e)) return null; throw e }
    },
    async watchFile(link: string, ref: string): Promise<Blob | null> {
      const p = known(link), rev = await stat(p.pack)
      if (rev === null) return null
      const at = pack.place(await indexOf(p.pack, rev), ref)
      return at && pack.open(await http.download(p.pack, at.from, at.to), ref, at)
    },
  }
}
